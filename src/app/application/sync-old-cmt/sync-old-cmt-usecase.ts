import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import {
  delay,
  getHttpAgent,
  getHttpAgentV1,
  handleDataComment,
} from '@common/utils/helper';
import { CommentEntity } from '@domain/entities/comment.entity';
import { LinkEntity } from '@domain/entities/links.entity';
import { ProxyEntity, ProxyType } from '@domain/entities/proxy.entity';
import { KEY_QUEUE } from '@infrastructure/queue/queue.i';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bull';
import fetch from 'node-fetch';
import { DataSource, Repository } from 'typeorm';
import { KEY_HANDLE_QUEUE } from '@infrastructure/queue/queue.i';

@Injectable()
export class SyncOldCmtUseCase {
  isRunning = false;
  private readonly fbUrl = 'https://www.facebook.com';
  private readonly fbGraphql = 'https://www.facebook.com/api/graphql';
  constructor(
    public proxyRepository: ProxyRepository,
    public linkRepository: LinkRepository,
    @InjectRepository(CommentEntity)
    private commentRepo: Repository<CommentEntity>,
    private connection: DataSource,
    @InjectQueue(KEY_QUEUE.SYNC_OLD_CMT) private queue: Queue,
  ) {}

  async execute() {
    if (this.isRunning) return;

    const waiting = await this.queue.getWaiting();
    const active = await this.queue.getActive();
    const delayed = await this.queue.getDelayed();

    const hasJobs =
      waiting.length > 0 || active.length > 0 || delayed.length > 0;
    if (hasJobs) return;

    this.isRunning = true;

    try {
      const links = await this.linkRepository.getAllLinkGetOldCmt();
      console.log('Chờ cũ xử lý', links.length);
      for (const link of links) {
        await this.queue.add(KEY_HANDLE_QUEUE.SYNC_OLD_CMT, link, {
          jobId: `sync-old-cmt:${link.id}`,
          removeOnComplete: true,
          removeOnFail: true,
          attempts: 3,
        });
      }
    } catch (error) {
    } finally {
      this.isRunning = false;
    }
  }

  async handleQueue(link: LinkEntity) {
    try {
      console.log('handle', link.id);
      const res = await this.executeMany(link);

      (res as any)?.comments &&
        (await this.insertComment((res as any).comments, link));
      if ((res as any)?.cursor?.has_next_page) {
        await this.run(link, (res as any)?.cursor?.end_cursor);
      } else {
        await this.linkRepository.update(link.id, {
          isGetOldComment: true,
        });
      }
    } catch (error) {
    } finally {
      console.log('xonggggggg', link.id);
      await delay(5000);
    }
  }

  async run(link: LinkEntity, cursor: string) {
    try {
      const res = await this.executeMany(link, cursor);
      await this.insertComment((res as any).comments, link);
      if ((res as any)?.cursor?.has_next_page) {
        await delay(4000);

        await this.run(link, (res as any)?.cursor?.end_cursor);
      } else {
        await this.linkRepository.update(link.id, {
          isGetOldComment: true,
        });
      }
    } catch (error) {}
  }

  async executeMany(link: LinkEntity, cursor: string | null = null) {
    const postId = link.postIdV1 ?? link.postId;
    return await this.getManyComments(link.userId, postId, cursor);
  }

  async getManyComments(userId: number, postId: string, cursor: string | null) {
    const raws = await this.fetchRawEdges(userId, postId, cursor);
    if (!raws || raws.edges.length === 0) return null;
    return {
      comments: raws?.edges.map((e) => handleDataComment(e)).filter(Boolean),
      cursor: raws.pageInfo,
    };
  }

  private async fetchRawEdges(
    userId: number,
    postId: string,
    cursor: string | null,
  ) {
    const encodedPostId = this.encodePostId(postId);
    const httpsAgent = getHttpAgentV1();

    const MAX_RETRIES = 5;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await this.postRequest(
          this.fbGraphql,
          encodedPostId,
          httpsAgent,
          cursor,
        );

        const result = this.parseEdges(res);
        return result;
      } catch (err) {
        const message = err?.message || '';

        console.error(
          `[FacebookPublicService] fetch error (attempt ${attempt}/${MAX_RETRIES}):`,
          message,
        );

        // Chỉ retry khi lỗi do proxy
        if (!message.includes('Proxy connection ended before receiving')) {
          return null;
        }

        // Đã retry đủ 5 lần
        if (attempt === MAX_RETRIES) {
          console.error(
            `[FacebookPublicService] Proxy error after ${MAX_RETRIES} attempts`,
          );
          return null;
        }

        // Delay trước khi retry
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    return null;
  }

  async checkActiveProxy(postId: string, proxy: ProxyEntity) {
    const encodedPostId = this.encodePostId(postId);
    const httpsAgent = getHttpAgent(proxy);

    try {
      const res = await this.postRequest(
        this.fbGraphql,
        encodedPostId,
        httpsAgent,
      );

      const result = this.parseEdges(res);
      return result;
    } catch (err) {
      const message = err?.message || '';

      // Chỉ retry khi lỗi do proxy
      if (!message.includes('Proxy connection ended before receiving')) {
        return null;
      }

      // Delay trước khi retry
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    return null;
  }

  private parseEdges(raw: any) {
    if (!raw) return null;

    const getEdges = (data: any) =>
      data?.node?.comment_rendering_instance_for_feed_location?.comments?.edges;

    // Khi FB trả về dạng JSON object
    let edges = getEdges(raw.data);
    let pageInfo =
      raw.data?.node?.comment_rendering_instance_for_feed_location?.comments
        ?.page_info;
    if (Array.isArray(edges))
      return {
        edges,
        pageInfo,
      };

    // Khi trả về text/plain → parse thủ công
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw.trim().split('\n')[0]);
        edges = getEdges(parsed?.data);
        pageInfo =
          parsed?.data?.node?.comment_rendering_instance_for_feed_location
            ?.comments?.page_info;
        return Array.isArray(edges)
          ? {
              edges,
              pageInfo,
            }
          : null;
      } catch {
        return null;
      }
    }

    return null;
  }

  protected async postRequest(
    url: string,
    encodedPostId,
    httpsAgent,
    cursor: string | null = null,
  ) {
    const isPagination = !!cursor;
    const formData = new URLSearchParams({
      av: '0',
      __aaid: '0',
      __user: '0',
      __a: '1',
      __req: isPagination ? 'r' : 'j',
      __hs: '20762.HYP:comet_loggedout_pkg.2.1...0',
      dpr: '2',
      __ccg: 'GOOD',
      __rev: '1053212622',
      __s: isPagination ? 'clqu3j:122k71:ix323j' : 'xn0cz0:122k71:ix323j',
      __hsi: '7704586599697456381',
      __dyn:
        '7xe6E5q5U5O8G6EjBAg5S1Dxu13wsongS3q2ibwNw9G2Saw8i2S1DwUx609vCwjE1EEc87m0yE462mcwfG12wOx62G3i1ywOwv89k2C1FwnE6a0AEC1lwlE-U2exi4UaEW0Lobrwh8lwUwlu5o4q0Gpo8o1o8bUGdwtU5G3e0Lo4q58jwTwKG2-2B0bK1hxG1FwgWzU6PhA6bwIxu5QA2K7E5y2-1mwto464o1oE0wy6EdoGE2vQ9BG',
      __csr:
        'g_t2aTOlfekL5MBn3tcviQgx6D2cjihaO8AXQlJlGRhqn-CzGZkkLW_AGuriVqRlXF4jyQoMR4FpAQjhAy5mynmVkqehbBzpprzEWUKGzEmCBK9AwEBh8OuE-UhjAVEy9x2VF8-WyUNq-4FEsGuQfxKu4qz8CJ5GiFu5E9FEa8R2bK8iwwF0ea0Lo6W5k1cxyimt0h81l8a8nwyo7m1_geUy582nxSmiA0Uo5G1eK0y85i0c5AxRw9-0D80AW0dLw1jW0H80ER04lw3ZS2a0z83Yg7N0b17hQ06LU0gjw850Ew2hS0gq3K0C8N09h7g9F61uw4iw4OwdW0V1-2y04B83qyE0kMg030vw0mt40lK0bew6tw4Ra0qK0byz8S0sm05kUvwaIw1sER12980lC0Fo1C8Kbw6vw_wu80NC1gwIe0GS0Li05tU3cwe24h2xR04nyU1cE5K0k20bLw3to511C360G40YU0f3j01bG0SkaIw0rkxK0_E0oFwzwbam04240u60qN0vV81N40me01aOw25p2wywmk2614xG5p83Ow5Bo',
      __hsdp:
        'gebE7t12L12wsh422wN12FF4y48N4F4bwAa2Ozd2EC8uEc9ayUa44qaUlyBhgi2m2Bjw5WwLwxF7g7e0g22e3S9w8wFS3XwA7w8h3E984S0G1obEra2y0olw6ow9i0lS3-3K0rG1gw3NEC0my0Orw1by1rwl85q6o5W0G8hwbi3e1dDw4rxG1kw55wMwfC0vG1gw7RwEw4Ew',
      __hblp:
        '0dG3pyo2jDwygCu1lxu3m1ixO5UcUN0i818o4a0QE39wSwzxC2e9wvElwCxK2i0EE984S0Gob8G6UlwQxq2ady84C0P8ow61w9i1qwtEbE5O1XwfK13wuE520Bo1pU3awai1owcy1QwQwcS1_g1p82lw8i2N0oUtxi0OE9U5K6U1MU7yi2e9y8y2G3m5VU2UzU5ai5o1CE660O81-E5278C14gqAx50mE4q1awq8a815UNVVo',
      __sjsp: 'gebE9jNdJ0xHMgE6pGKxa1GwNElC6aqh9BhjIx430Eb98iw8y780Cl02tA',
      __comet_req: '15',
      lsd: 'AdQkJCLwokrvRXHCMxWgRpRUxaM',
      jazoest: '22490',
      __spin_r: '1053212622',
      __spin_b: 'trunk',
      __spin_t: '1793863857',
      __crn: 'comet.fbweb.CometSinglePostDialogRoute',
      fb_api_caller_class: 'RelayModern',
      fb_api_req_friendly_name: isPagination
        ? 'CommentsListComponentsPaginationQuery'
        : 'CommentListComponentsRootQuery',
      server_timestamps: 'true',
      variables: JSON.stringify(
        isPagination
          ? {
              commentsAfterCount: -1,
              commentsAfterCursor: cursor,
              commentsBeforeCount: null,
              commentsBeforeCursor: null,
              commentsIntentToken:
                'RANKED_UNFILTERED_CHRONOLOGICAL_REPLIES_INTENT_V1',
              feedLocation: 'POST_PERMALINK_DIALOG',
              focusCommentID: null,
              scale: 2,
              targetDialect: null,
              useDefaultActor: false,
              id: encodedPostId,
              __relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider:
                'AUTO_TRANSLATE',
              __relay_internal__pv__IsWorkUserrelayprovider: false,
              __relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider:
                false,
              __relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider:
                false,
            }
          : {
              commentsIntentToken:
                'RANKED_UNFILTERED_CHRONOLOGICAL_REPLIES_INTENT_V1',
              feedLocation: 'POST_PERMALINK_DIALOG',
              feedbackSource: 2,
              focusCommentID: null,
              scale: 2,
              useDefaultActor: false,
              id: encodedPostId,
              __relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider:
                'AUTO_TRANSLATE',
              __relay_internal__pv__IsWorkUserrelayprovider: false,
              __relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider:
                false,
              __relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider:
                false,
            },
      ),
      doc_id: isPagination ? '29013552121638010' : '28607664095599849',
    });

    const headers = {
      accept: '*/*',
      'accept-language': 'en-US,en;q=0.9',
      'content-type': 'application/x-www-form-urlencoded',
      priority: 'u=1, i',
      'x-asbd-id': '359341',
      'x-fb-entry-nonce': '29VxCNU1',
      'x-fb-friendly-name': isPagination
        ? 'CommentsListComponentsPaginationQuery'
        : 'CommentListComponentsRootQuery',
      'x-fb-lsd': 'AdQkJCLwokrvRXHCMxWgRpRUxaM',
      'x-fb-navigation-chain':
        'CometSinglePostDialogRoot.react,comet.post.single_dialog,via_cold_start,1793863858826,491837,,,',
      cookie:
        'datr=sTDsalVXObfs6hf1qDWwCc9O; sb=sTDsat3Jhygeee9njckGdFia; wd=760x812',
      Referer:
        'https://www.facebook.com/permalink.php?story_fbid=pfbid021NBEpPTydRbJDjjtVZGXpT2TiYA86eJ6SjKLTe69cYRCFyuoJ3PNhGzzF8pQzH7Rl&id=61557146655869',
    };

    const res = await fetch(url, {
      agent: httpsAgent,
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
    });

    const result = await res.text();

    return result;
  }

  private encodePostId(postId: string): string {
    return Buffer.from(`feedback:${postId}`, 'utf8').toString('base64');
  }

  protected async getProxyAgent(userId: number) {
    let proxy = null;
    if (userId == 102) {
      proxy = this.createProxy();
    } else {
      proxy = await this.proxyRepository.getRandomProxy(
        ProxyType.GET_OLD_CMT,
        LoadResource.PROXY_OLD_CMT,
      );
    }
    if (!proxy) return null;
    const httpsAgent = getHttpAgent(proxy);
    return { proxy, httpsAgent };
  }

  createProxy() {
    const proxies = [
      'fb4951.proxyfb.com:11922:gts9z:tnh8m',
      'fb8246.proxyfb.com:11921:32qdb:fqum1',
      'fb7841.proxyfb.com:11920:9rfpc:t8a5n',
      'fb3836.proxyfb.com:11919:0xweq:dtgo4',
      'fb2431.proxyfb.com:11918:ahydz:hife1',
    ];

    const randomProxy = proxies[Math.floor(Math.random() * proxies.length)];

    return {
      id: proxies.indexOf(randomProxy),
      proxyAddress: randomProxy,
    };
  }

  async insertComment(dataComments, link) {
    const comments = dataComments.map((item) => {
      const {
        userIdComment,
        userNameComment,
        commentCreatedAt,
        commentId,
        commentMessage,
        phoneNumber,
      } = item;
      const entity: Partial<CommentEntity> = {
        message: commentMessage,
        userUid: userIdComment,
        linkId: link.id,
        username: userNameComment,
        cmtId: commentId,
        createdAt: commentCreatedAt as any,
        postId: link.postId,
        phoneNumber,
      };

      return entity;
    });
    return await this.commentRepo
      .createQueryBuilder()
      .insert()
      .into('comments')
      .values(comments)
      .onConflict(`("link_id", "cmt_id") DO NOTHING`)
      .execute();
  }
}
