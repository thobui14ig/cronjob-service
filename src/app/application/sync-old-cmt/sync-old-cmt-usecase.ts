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

@Injectable()
export class SyncOldCmtUseCase {
  isRunning = false;
  private readonly fbUrl = 'https://www.facebook.com';
  private readonly fbGraphql = 'https://www.facebook.com/api/graphql/';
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

    // const waiting = await this.queue.getWaiting();
    // const active = await this.queue.getActive();
    // const delayed = await this.queue.getDelayed();

    // const hasJobs =
    //   waiting.length > 0 || active.length > 0 || delayed.length > 0;
    // if (hasJobs) return;

    this.isRunning = true;

    try {
      const links = await this.linkRepository.getAllLinkGetOldCmt();
      console.log('Chờ cũ xử lý', links.length);
      for (const link of links) {
        // await this.queue.add(KEY_HANDLE_QUEUE.SYNC_OLD_CMT, link, {
        //   jobId: `sync-old-cmt:${link.id}`,
        //   removeOnComplete: true,
        //   removeOnFail: true,
        //   attempts: 3,
        // });
        await this.handleQueue(link);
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
      console.log(res);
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
    console.log(postId);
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

  protected async postRequestV1(id: string, httpsAgent: any) {
    const controller = new AbortController();

    const timer = setTimeout(() => {
      // console.log('ABORT REQUEST');
      controller.abort();
    }, 10000);

    try {
      const variables = {
        commentsIntentToken: 'RECENT_ACTIVITY_INTENT_V1',
        commentsAfterCount: -1,
        commentsAfterCursor: null,
        commentsBeforeCount: null,
        commentsBeforeCursor: null,
        feedLocation: 'GROUP_PERMALINK',
        focusCommentID: null,
        scale: 2,
        targetDialect: null,
        useDefaultActor: false,
        id: id,
        __relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider:
          'AUTO_TRANSLATE',
        __relay_internal__pv__IsWorkUserrelayprovider: false,
        __relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider:
          false,
        __relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider:
          false,
        __relay_internal__pv__CometUFICommentActionLinkStableIDsrelayprovider:
          false,
        __relay_internal__pv__ShowWorkplaceAgentAttributionrelayprovider: false,
      };

      const body: Record<string, string> = {
        av: '0',
        __aaid: '0',
        __user: '0',
        __a: '1',
        __req: 'y',
        __hs: '20798.HYP:comet_loggedout_pkg.2.1...0',
        dpr: '2',
        __ccg: 'EXCELLENT',
        __rev: '1058544755',
        __s: 'ctx62g:9nidj4:x23k4z',
        __hsi: '7718017229056154066',
        __dyn:
          '7xe6E5q5U5O8G6EjBAg5S1Dxu13wsongS3q2ibwNw9G2Saw8i2S1DwUx60gu0luq1ew6ywMwto2awgo9oO0-E4a3a4oaEd86a3a1YwBgao6C1uwoE2iyo5m1mzXw8W58jwGzE2ZwJK14xm3y1lUlDw-waCm260lmawLyES1TwmEcU2ZwhEkxe3u2WEbUak0KU566E6C13Gfwrd6hEhK2O5UnigaUuwm8bU3cwgohw5yw228qwRyGw9_gCmE5m',
        __csr:
          'gLVAPNZgOG5C489ikwaQT9nlNRZkbG8iiEDq9l9i9ltyGVbaFdqW9jWGiuqEyCRJ5ny397Jeq8OVuxjn5boOVfLlbA-cK9Djxq68y59EhVp8PJ7CACCGAVrCG9Bx6kCqA8KamEjyF8LBAGHyXBAii-UWEjy8Wu6ppVp9Bz8S9CypEhwEAUgFUjxe2um5o2cAQ1xw8ZwhU0Ni0ZUao2qwnA5FE1o8e8eU9o5S1gDg4WEC066E0Fy03bx0m80Sh0YwyQi0wo17Xw3TE13US1Gw1ta0sW089w5gwxx-K0m-0k6i0tC0Ho39w6Jw2gS7Fokg9A5Ubom4w4jw09Ul0095G7o19A0m6dOw20o21w0zPo0nAg7a0YEcO0qo7O4Eow4Twfm095wee0A82jwyw6BwkU2hy30C80b3g13o168AIE2FwvUC1VwYo2DwXyU1Wo0p9wca6U1XES4o4Fw1d60k2cm05m87K17x60d2wa105iw6bc0sGE14E17EW04ZE08RFo-0gB0GwOw42g5ufVF48g6u0bmw2181Ep81ubAc1txR04yAAAw14Wdwv2w5B80HV8988vwpo7h00CBg4qqS04r81nE',
        __hsdp:
          'geR41bni3kd935s4i3sv9E7zMhiOZ4oy52Fum9oj41akB2ODhHip24hmhiDgj8q7WbkHC8RpREMzcm7ukO12kwb8og2owokt08a2V0rZ0Xwcem0wE468GpxegMUgdg2KwBwP5wzgb81940z82PxK0iO1gwmEiwiE9oeE0Ai1jw3gU6q1YxG5E0mkw2587i0IE4-1owaq3S2u6ocU983fAwdC0rEwcUswj8uwq80B92o8E7y0JU6y0BE1iU',
        __hblp:
          '0di1mx1o6CbxuaDg88cFk1pxau2a6Esyobod8bEfU1gEaoix10aW0MVo4K3q2a58C8G8woo2fwBwXwCwIw5iwj8iz889u1ZUpx20D8GU721fwmEiwiEkx23G2S0YU5q11wdS0hm5U1iE3awpE7O6Emw5cw6KzU0Ce0DE6K3e1axm21190wwBxO1Qyotzo8o529w6RwYx22iew9q2W0z8iz98S4FEbU1po5K786iq1EwlEdE1PU8E7rwbu1Ewb20AUaF7g6yqi',
        __sjsp:
          'geR42QhbHii8bOMI55s4i3sv8g7zMhi8Lh68xgGgjoj41akwqhHgAwikEy4S2EJi2Shmt4c3V0IwIwba1xhQ0m6',
        __comet_req: '15',
        lsd: 'AdQz0Kty2RDziFxqIQ3qxmYVMBg',
        jazoest: '22426',
        __spin_r: '1058544755',
        __spin_b: 'trunk',
        __spin_t: '1796990919',
        __crn: 'comet.fbweb.CometGroupLoggedOutPermalinkRoute',
        fb_api_caller_class: 'RelayModern',
        fb_api_req_friendly_name: 'CommentsListComponentsPaginationQuery',
        server_timestamps: 'true',
        variables: JSON.stringify(variables),
        doc_id: '28308743072135464',
      };

      const response = await fetch('https://www.facebook.com/api/graphql/', {
        agent: httpsAgent,
        headers: {
          accept: '*/*',
          'accept-language': 'en-US,en;q=0.9',
          'content-type': 'application/x-www-form-urlencoded',
          priority: 'u=1, i',
          'x-asbd-id': '359341',
          'x-fb-entry-nonce': 'EXntdlJR',
          'x-fb-friendly-name': 'CommentsListComponentsPaginationQuery',
          'x-fb-lsd': 'AdQz0Kty2RDziFxqIQ3qxmYVMBg',
          'x-fb-navigation-chain':
            'GroupsCometLoggedOutPermalinkRoot.react,comet.group.permalink,via_cold_start,1796990919890,50609,,,',
        },
        body: new URLSearchParams(body),
        method: 'POST',
      });
      const a = (await response.json()) as any;
      return a as any;
    } catch (error) {
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async checkActiveProxy(postId: string, proxy: ProxyEntity) {
    const encodedPostId = this.encodePostId(postId);
    const httpsAgent = getHttpAgent(proxy);

    try {
      const res = await this.postRequestV1(encodedPostId, httpsAgent);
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
    if (!cursor) {
      const res = await fetch('https://www.facebook.com/api/graphql/', {
        agent: httpsAgent,
        headers: {
          accept: '*/*',
          'accept-language': 'en-US,en;q=0.9',
          'content-type': 'application/x-www-form-urlencoded',
          priority: 'u=1, i',
          'x-asbd-id': '359341',
          'x-fb-entry-nonce': 'FjVIr8zR',
          'x-fb-friendly-name': 'CommentListComponentsRootQuery',
          'x-fb-lsd': 'AdSPcOgu5nAGeZSrPce9PG3dAvY',
          'x-fb-navigation-chain':
            'CometSinglePostDialogRoot.react,comet.post.single_dialog,via_cold_start,1794401763126,731470,,,',
        },
        body: `av=0&__aaid=0&__user=0&__a=1&__req=v&__hs=20768.HYP%3Acomet_loggedout_pkg.2.1...0&dpr=2&__ccg=GOOD&__rev=1054085650&__s=j3vpug%3Au5uygr%3Anrtcsr&__hsi=7706896885581394997&__dyn=7xe6E5q5U5O8G6EjBAg5S1Dxu13wsongS3q2ibwNw9G2Saw8i2S1DwUx609vCwjE1EEc87m0yE462mcwfG12wOx62G3i1ywOwv89k2C1FwnE6a0AEC1lwlE-U2exi4UaEW0Lobrwh8lwUwlu5o4q0Gpo8o1o8bUGdwtU5G3e0Lo4q58jwTwKG2-2B0bK1hxG1FwgWzU6PhA6bwIxu5QA2K7E5y2-1mwto464o1oE0wy6EdoGE2vQ9BG&__csr=gR8lKr2z6RhMz1beXJ5qeYtqT26TuQRivlb9EOFaqTFaCJJblr8WiibQpaibAWh4GCiSt4Hhf42aBVntqCmKysyh8R5p_zFebxyqESqiVoJ5BwVAKu8DUKWG8AAz9UPJrAyaRyU9EDyoGlu45DJ5AGfVEjg-7Xx2qazXhUmxq7pUhKdzoWm1nx24UO6Efe4VbwNwr87a0Rofp2oR-2NcC0L9Fo0Iu5k3eu0EpE2ewLx10HWl0tawGK3iVU2WVBADodE0oCwbu0si06i40mK7o1Sk17hQt07zwdvwioqo880HS073U0OSeG8Agx0Qo9E1u80-p0eW5U0Gu08Jw967Q6Vo6Caw35A08nw4jAwiE3eA5O0fO081w0bSy01efa04Q80E-1GQ481BU0X60b9w9e04yC0dxCe0Ak0gyUkwuU17o560D20aO0wo0MC262IU1pO06_g6W3i0U9h62mm0g-ews81483pwro0Ttw8O01l2c04LE0s9g0Cp2o0Ga0Y81V8dUsw1aV0pU0xe2G0zZ06Lw0XVgaE8y03Z818F4EsgvUdk1xAAwKAw4gwd10&__hsdp=gdWH1YQfiv1j3Il0PMH2a8bIXF6gwEtUjg9ChQA5kq4VoaotAm8avL8whx91swWh7e0l610guyqg8Q5E1d88E6G2l1hDwVxe2udlxos27g2CDwG5w4ryy07jwmo22w24U6S2-0h-0ZU1ko3owmEgwUw25U1e8Sq0ou0jC1cwlUO2W1GwnE3GwpE1rU2bwk82JwdG8wgocU0CS0mK&__hblp=0ea35Aw9y9wwh89o6e7UaU8E8o8U9Usgjw5byE2vwdy7UeU8E6uE9k58C3C4U6K582zBDwIw9O1awXwaS5EbU2jwm84Waxu1Gwro1kE5a1JwLw4vwf6m1cw44w47wYx10CwuEtwLxG0je0T8dU8USq16w49Uuxm0jC0AUgw45wFxqbwGwkUK8yo1RE667P4wi9U2JwdG3e5EowhU4ump0Fg5e2C2y4Ugwn9U2ew5yy8&__sjsp=gdWH2YhfKagoiv1j3Il6B4GR321j4Ek859ogat6gwEtU661KwxwUgpg1Jk1ggmw&__comet_req=15&lsd=AdSPcOgu5nAGeZSrPce9PG3dAvY&jazoest=22324&__spin_r=1054085650&__spin_b=trunk&__spin_t=1794401762&__crn=comet.fbweb.CometSinglePostDialogRoute&fb_api_caller_class=RelayModern&fb_api_req_friendly_name=CommentListComponentsRootQuery&server_timestamps=true&variables=%7B%22commentsIntentToken%22%3A%22RANKED_UNFILTERED_CHRONOLOGICAL_REPLIES_INTENT_V1%22%2C%22feedLocation%22%3A%22POST_PERMALINK_DIALOG%22%2C%22feedbackSource%22%3A2%2C%22focusCommentID%22%3Anull%2C%22scale%22%3A2%2C%22useDefaultActor%22%3Afalse%2C%22id%22%3A%22${encodedPostId}%22%2C%22__relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider%22%3A%22AUTO_TRANSLATE%22%2C%22__relay_internal__pv__IsWorkUserrelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider%22%3Afalse%7D&doc_id=29076705068652496`,
        method: 'POST',
      });
      const result = await res.text();

      return result;
    }

    const res = await fetch('https://www.facebook.com/api/graphql/', {
      agent: httpsAgent,
      headers: {
        accept: '*/*',
        'accept-language': 'en-US,en;q=0.9',
        'content-type': 'application/x-www-form-urlencoded',
        priority: 'u=1, i',
        'x-asbd-id': '359341',
        'x-fb-entry-nonce': 'FjVIr8zR',
        'x-fb-friendly-name': 'CommentsListComponentsPaginationQuery',
        'x-fb-lsd': 'AdSPcOgu5nAGeZSrPce9PG3dAvY',
        'x-fb-navigation-chain':
          'CometSinglePostDialogRoot.react,comet.post.single_dialog,via_cold_start,1794401763126,731470,,,',
        cookie:
          'datr=-2P0amebbh0KGj4jk218sm1M; sb=-2P0auew3Riy27PSVb4zE0jp; ps_l=1; ps_n=1; fr=0JhPPYkF82uoYwYd5..Bq9GQA..AAA.0.0.Bq9GQL.AWf6KUw0_93iu2_66hdBhuR5faE; wd=760x812',
        Referer:
          'https://www.facebook.com/permalink.php?story_fbid=pfbid02xT1kJMEphyQbfuyJnZg8duwnhb9YrC7HdZAF1aqnpNocb1uvtuNLUqE1R75gnTCul&id=61557146655869&rdid=qTiBoHteEVueQSWK',
      },
      body: `av=0&__aaid=0&__user=0&__a=1&__req=10&__hs=20768.HYP%3Acomet_loggedout_pkg.2.1...0&dpr=2&__ccg=GOOD&__rev=1054085650&__s=0tni82%3Au5uygr%3Anrtcsr&__hsi=7706896885581394997&__dyn=7xe6E5q5U5O8G6EjBAg5S1Dxu13wsongS3q2ibwNw9G2Saw8i2S1DwUx609vCwjE1EEc87m0yE462mcwfG12wOx62G3i1ywOwv89k2C1FwnE6a0AEC1lwlE-U2exi4UaEW0Lobrwh8lwUwlu5o4q0Gpo8o1o8bUGdwtU5G3e0Lo4q58jwTwKG2-2B0bK1hxG1FwgWzU6PhA6bwIxu5QA2K7E5y2-1mwto464o1oE0wy6EdoGE2vQ9BG&__csr=gR8lKr2z6RhMz1beXJ5qeYtqT26TuQRivlb9EOFaqTFaCJJblr8WiibQpaibAWh4GCiSt4Hhf42aBVntqCmKysyh8R5p_zFebxyqESqiVoJ5BwVAKu8DUKWG8AAz9UPJrAyaRyU9EDyoGlu45DJ5AGfVEjg-7Xx2qazXhUmxq7pUhKdzoWm1nx24UO6Efe4VbwNwr87a0Rofp2oR-2NcC0L9Fo0Iu5k3eu0EpE2ewLx10HWl0tawGK3iVU2WVBADodE0oCwbu0si06i40mK7o1Sk17hQt07zwdvwioqo880HS073U0OSeG8Agx0Qo9E1u80-p0eW5U0Gu08Jw967Q6Vo6Caw35A08nw4jAwiE3eA5O0fO081w0bSy01efa04Q80E-1GQ481BU0X60b9w9e04yC0dxCe0Ak0gyUkwuU17o560D20aO0wo0MC262IU1pO06_g6W3i0U9h62mm0g-ews81483pwro0Ttw8O01l2c04LE0s9g0Cp2o0Ga0Y81V8dUsw1aV0pU0xe2G0zZ06Lw0XVgaE8y03Z818F4EsgvUdk1xAAwKAw4gwd10&__hsdp=gdWH1YQfiv1j3Il0PMH2a8bIXF6gwEtUjg9ChQA5kq4VoaotAm8avL8whx91swWh7e0l610guyqg8Q5E1d88E6G2l1hDwVxe2udlxos27g2CDwG5w4ryy07jwmo22w24U6S2-0h-0ZU1ko3owmEgwUw25U1e8Sq0ou0jC1cwlUO2W1GwnE3GwpE1rU2bwk82JwdG8wgocU0CS0mK&__hblp=0ea35Aw9y9wwh89o6e7UaU8E8o8U9Usgjw5byE2vwdy7UeU8E6uE9k58C3C4U6K582zBDwIw9O1awXwaS5EbU2jwm84Waxu1Gwro1kE5a1JwLw4vwf6m1cw44w47wYx10CwuEtwLxG0je0T8dU8USq16w49Uuxm0jC0AUgw45wFxqbwGwkUK8yo1RE667P4wi9U2JwdG3e5EowhU4ump0Fg5e2C2y4Ugwn9U2ew5yy8&__sjsp=gdWH2YhfKagoiv1j3Il6B4GR321j4Ek859ogat6gwEtU661KwxwUgpg1Jk1ggmw&__comet_req=15&lsd=AdSPcOgu5nAGeZSrPce9PG3dAvY&jazoest=22324&__spin_r=1054085650&__spin_b=trunk&__spin_t=1794401762&__crn=comet.fbweb.CometSinglePostDialogRoute&fb_api_caller_class=RelayModern&fb_api_req_friendly_name=CommentsListComponentsPaginationQuery&server_timestamps=true&variables=%7B%22commentsAfterCount%22%3A-1%2C%22commentsAfterCursor%22%3A%22${cursor}%22%2C%22commentsBeforeCount%22%3Anull%2C%22commentsBeforeCursor%22%3Anull%2C%22commentsIntentToken%22%3A%22RANKED_UNFILTERED_CHRONOLOGICAL_REPLIES_INTENT_V1%22%2C%22feedLocation%22%3A%22POST_PERMALINK_DIALOG%22%2C%22focusCommentID%22%3Anull%2C%22scale%22%3A2%2C%22targetDialect%22%3Anull%2C%22useDefaultActor%22%3Afalse%2C%22id%22%3A%22${encodedPostId}%22%2C%22__relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider%22%3A%22AUTO_TRANSLATE%22%2C%22__relay_internal__pv__IsWorkUserrelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider%22%3Afalse%7D&doc_id=29013552121638010`,
      method: 'POST',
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
