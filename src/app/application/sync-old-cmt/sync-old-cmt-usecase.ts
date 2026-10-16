import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import {
  delay,
  getHttpAgent,
  getHttpAgentCrawlPost,
  handleDataComment
} from '@common/utils/helper';
import { CommentEntity } from '@domain/entities/comment.entity';
import { LinkEntity } from '@domain/entities/links.entity';
import { ProxyEntity, ProxyType } from '@domain/entities/proxy.entity';
import { KEY_HANDLE_QUEUE, KEY_QUEUE } from '@infrastructure/queue/queue.i';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bull';
import fetch from 'node-fetch';
import { DataSource, Repository } from 'typeorm';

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
    const httpsAgent = getHttpAgentCrawlPost();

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
    let res = null;
    if (!cursor) {
      const formData = new URLSearchParams({
        av: '0',
        __aaid: '0',
        __user: '0',
        __a: '1',
        __req: 'x',
        __hs: '20537.HYP:comet_loggedout_pkg.2.1...0',
        dpr: '2',
        __ccg: 'EXCELLENT',
        __rev: '1035929135',
        __s: 'qhmhi6:k3msa5:c9zcnq',
        __hsi: '7621234488287236020',
        __dyn:
          '7xeUmwlEnwn8yEqxemh0no6u5U4e1Nxt3odEc88EW0CEboG0x820xi3y4o11U1lVE4W0qafwwwto2awgo9oO0-E4a3a4oaEd82lwv89k2C1FwIwNwoE2swlo5qfK0zEkxe2GewbS2SU5G3y1lUlwhE2FBwxw4BwWwLyES1TwmEcU2ZwhEkxe3u362-2B0bK1hxG1FwgWx21JwBwIwGBG2O7E4-8wLwlE2Two8',
        __csr:
          'gMBJ5k9qNaaj42V9Ug69EajjjNA-yKqRlBCYJGBnysgWKSQybaWvGKVdDGqBydUCiqqJbjAvjKgwLghVFoWOpAh4DCa9Dzo-9CxC8Bg99p8Sfy7K48yfLCBDVUPCxC-489oKEx1m5-VKKlacDHwwCCyUsxWaBG788U8p46E0Oq9EwfE3nw7MgOaBg2uDypE2ox60jO9wm817Q2u02kW09lJ00w6g1xE0K609uxi0gW0yU0HW09Rwww5XCVo1lo0kwg8Uty4t01-G1Qw0eGC09_w4FxNw3Bo2iw4fwko0ye0lEE3Zg1ho0Dd04Wg5Si1_yJwAwNw18C0ZEy0pV0be0j-U3hwto1ho0G-mbw8y1HwnU0K2UyEKkM15o0Nqaw76w1421bgfUdoBU08b96t0rU0gBwbe09ko2ma05TE1RE38w4rwKwGwaW0bLw2fUHxVy80Da06Ep20bh4wIw6Gwfm08Iw6PwbGm',
        __hsdp:
          'gcj8jp0hU9vsYdn204YeNksa9i4gUc68Ggyyhktd5AxSgIW2MHgsix9mewN41h4ExpOUOiwjGYwB34i5UC9jxq4N1O2m0MWgdu0Q828wdO0BC1gg621CyU1pEfP0QwjU5a2S1RzU1zWwqohwo87u4E2_U1L80gIwgU3qwPw5Iwa63O0D8fUswEwro2Gw5Vw7iw4Gw',
        __hblp:
          '0dG0UEcQdK4EdEgixmu1vwMxii7oqwYx29g4-0-K0Q828wOw9WuGw9i22310o8dUbEK0mqE4aq6UgzE42m1cwAy8uwhogzUfE1kawqohwdy4E31w6Yw4cw40wxwq82Fway10wgU2xyEbocU2Yw9K4U3uw9O5UG4EC15wro2Gwcy2G0xo6e0CE52q9wsoy3i1hw-U5C',
        __sjsp:
          'gcj8jp0wwy2vTpgRub81f3h1ksa9i4p0Kc9cOK8EBjNaq8kgi7p2PEb0GgllzEch0kha8eAxS10g9EB0',
        __comet_req: '15',
        lsd: 'AdQEHlYvRukoP04CmkJWDDgQENI',
        jazoest: '22283',
        __spin_r: '1035929135',
        __spin_b: 'trunk',
        __spin_t: '1774456931',
        __crn: 'comet.fbweb.CometVideoHomeLOEVideoPermalinkRoute',
        fb_api_caller_class: 'RelayModern',
        fb_api_req_friendly_name: 'CommentListComponentsRootQuery',
        server_timestamps: 'true',
        variables: JSON.stringify({
          commentsIntentToken:
            'RANKED_UNFILTERED_CHRONOLOGICAL_REPLIES_INTENT_V1',
          feedLocation: 'TAHOE',
          feedbackSource: 41,
          focusCommentID: null,
          scale: 2,
          useDefaultActor: false,
          id: encodedPostId,
          __relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider:
            'ORIGINAL',
          __relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider:
            false,
          __relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider:
            false,
          __relay_internal__pv__IsWorkUserrelayprovider: false,
        }),
        doc_id: '26157119873979655',
      });

      res = await fetch(url, {
        agent: httpsAgent,
        headers: {
          accept: '*/*',
          'accept-language': 'en-US,en;q=0.9',
          'content-type': 'application/x-www-form-urlencoded',
          priority: 'u=1, i',
          'sec-ch-prefers-color-scheme': 'light',
          'sec-ch-ua':
            '"Chromium";v="146", "Not-A.Brand";v="24", "Google Chrome";v="146"',
          'sec-ch-ua-full-version-list':
            '"Chromium";v="146.0.7680.153", "Not-A.Brand";v="24.0.0.0", "Google Chrome";v="146.0.7680.153"',
          'sec-ch-ua-mobile': '?0',
          'sec-ch-ua-model': '""',
          'sec-ch-ua-platform': '"macOS"',
          'sec-ch-ua-platform-version': '"26.0.1"',
          'sec-fetch-dest': 'empty',
          'sec-fetch-mode': 'cors',
          'sec-fetch-site': 'same-origin',
          'x-asbd-id': '359341',
          'x-fb-friendly-name': 'CommentListComponentsRootQuery',
          'x-fb-lsd': 'AdQEHlYvRukoP04CmkJWDDgQENI',
        },
        body: formData,
        method: 'POST',
      });
    } else {
      const formData = new URLSearchParams({
        av: '0',
        __aaid: '0',
        __user: '0',
        __a: '1',
        __req: 'p',
        __hs: '20537.HYP:comet_loggedout_pkg.2.1...0',
        dpr: '2',
        __ccg: 'EXCELLENT',
        __rev: '1035929135',
        __s: '7gxifu:k3msa5:pkkfe7',
        __hsi: '7621237978716060198',
        __dyn:
          '7xeUmwlEnwn8yEqxemh0no6u5U4e1Nxt3odEc88EW0CEboG0x820xi3y4o11U1lVE4W0qafwwwto2awgo9oO0-E4a3a4oaEd82lwv89k2C1FwIwNwoE2swlo5qfK0zEkxe2GewbS2SU5G3y1lUlwhE2FBwxw4BwWwLyES1TwmEcU2ZwhEkxe3u362-2B0bK1hxG1FwgWx21JwBwIwGBG2O7E4-8wLwlE2Two8',
        __csr:
          'gMBJ5k9qNaaj42V9Ug69EajjjNA-yKqRlBCYJGBnVYgWKyd8Bi-DWHKjpWCFozu9ACCHiQV7QXA8VZ17CBzH9Ch4iuoECudzVGCxC8Bg99p8SfVDKbAy8--rKvDzeq6rUgBx-bG8gK9xvKrHBiz9WU89FEK78pAABBG78gxa26h1G08GwfK9Exoe82jwgU1Y4cgCl09Wu9Cw9y4o1f8C1ow4vg9U08J8y0A85TU1YXg081A0oq0kt06ow2nEkw4eF08u0HU0wW08NwgU881uxJw5lw4Vw3VA2e7ox7g0vGwt81nE3Jw0e5O09_w4FxNw3Bo2iw4fwko0ye0lEE3Zg1ho0Dd04Wg5Si1_yJwAwNw18C0ZEy0x816kU2Lw4_K0Qo7m0km0aLByU28wqU5-0bwK8GbBc0hm088w4dyE2jw4Ow1421bgfUrxC9u04x80WuhDg6-7U3rw3ao2Pw2l60Byw1q5oeo1RE2awZw4om2W2G0HE0K-08_yK7C8w2sE0qxA81Rgfki2O0qG0Zo2Lw5Yw6zgW0KFo',
        __hsdp:
          'gcj8jp0hU9vsYdn204YeNksa9i4gUc68Ggyyhktd5AxSgIW2MHgqQEilzEchgiha8msKcAE4WL89gN4xu9ykUmxcgswBwceA3nwd20y83sw9pwk41wwpEK0mq3YMd84-1iwJwpo-fw6fG1Fx61wwtUiwb_wZw5-w12O13wbq2e3e0mO0Eof82sw_xO2y1JwaG0QE2CwqE1pU1aE4q',
        __hblp:
          '0dG0zC1hwPgSUiwSx1a5pU-1fwMxii7oqwYypEB0jU3WU3gw8y3a0DFWG1owXwwwMg623u2Wbw5CG12CxKu8zE42m1cwAy8jyE4l3U-3W0l2E6C4o3oz4i0Mofo1vE3kx62m0PocE8o6y0Go8o26wg84e0EoG9wzwPwbO0CUjwdW3y1zxuazWyo4m1JwaG15wVyEF3oC6oC220xo6eq0AU52qii9g6q8wQxK3mawPUaEK2a3Kaw',
        __sjsp:
          'gcj8jp0wwy2vTpgRub81f3h1ksa9i4p0Kc9cOK8EBjNaq8kgi7p2PEb0EQ5loW34k4Aiy3F8twg42q9g',
        __comet_req: '15',
        lsd: 'AdQEHlYvRukoP04CmkJWDDgQMSA',
        jazoest: '22288',
        __spin_r: '1035929135',
        __spin_b: 'trunk',
        __spin_t: '1774457744',
        __crn: 'comet.fbweb.CometVideoHomeLOEVideoPermalinkRoute',
        fb_api_caller_class: 'RelayModern',
        fb_api_req_friendly_name: 'CommentsListComponentsPaginationQuery',
        server_timestamps: 'true',
        variables: JSON.stringify({
          commentsAfterCount: -1,
          commentsAfterCursor: cursor,
          commentsBeforeCount: null,
          commentsBeforeCursor: null,
          commentsIntentToken:
            'RANKED_UNFILTERED_CHRONOLOGICAL_REPLIES_INTENT_V1',
          feedLocation: 'TAHOE',
          focusCommentID: null,
          scale: 2,
          useDefaultActor: false,
          id: encodedPostId,
          __relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider:
            'ORIGINAL',
          __relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider:
            false,
          __relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider:
            false,
          __relay_internal__pv__IsWorkUserrelayprovider: false,
        }),
        doc_id: '26453147327643148',
      });

      res = await fetch('https://www.facebook.com/api/graphql/', {
        agent: httpsAgent,
        method: 'POST',
        headers: {
          accept: '*/*',
          'accept-language': 'en-US,en;q=0.9',
          'content-type': 'application/x-www-form-urlencoded',
          priority: 'u=1, i',
          'sec-ch-prefers-color-scheme': 'light',
          'sec-ch-ua':
            '"Chromium";v="146", "Not-A.Brand";v="24", "Google Chrome";v="146"',
          'sec-ch-ua-full-version-list':
            '"Chromium";v="146.0.7680.153", "Not-A.Brand";v="24.0.0.0", "Google Chrome";v="146.0.7680.153"',
          'sec-ch-ua-mobile': '?0',
          'sec-ch-ua-model': '""',
          'sec-ch-ua-platform': '"macOS"',
          'sec-ch-ua-platform-version': '"26.0.1"',
          'sec-fetch-dest': 'empty',
          'sec-fetch-mode': 'cors',
          'sec-fetch-site': 'same-origin',
          'x-asbd-id': '359341',
          'x-fb-friendly-name': 'CommentsListComponentsPaginationQuery',
          'x-fb-lsd': 'AdQEHlYvRukoP04CmkJWDDgQMSA',
        },
        body: formData,
        credentials: 'include',
      });
    }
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
