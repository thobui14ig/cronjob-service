import {
  changeCookiesFb,
  delay,
  formatCookies,
  getHttpAgent,
} from '@common/utils/helper';
import { LinkStatus, LinkType } from '@domain/entities/links.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { Injectable, Logger } from '@nestjs/common';
import fetch from 'node-fetch';
import { DataSource } from 'typeorm';
import { writeFile } from 'fs/promises';

@Injectable()
export class SyncPostFromPageUseCase {
  pageIdsRunning: string[] = [];
  private readonly logger = new Logger(SyncPostFromPageUseCase.name);
  constructor(
    private readonly linkRepository: LinkRepository,
    private readonly proxyRepository: ProxyRepository,
    private readonly tokenRepository: TokenRepository,
    private connection: DataSource,
  ) {}

  async execute() {
    const res = await this.connection.query(`
        SELECT
          id,
          user_id as "userId",
          page_id as "pageId"
        FROM page
        where is_active = true
      `);
    // const res = [
    //   {
    //     id: 1,
    //     pageId: '${"100064451599873"}',
    //     userId: 1,
    //   },
    // ];
    const allPageStart = res.map((item) => item.pageId);

    const pageIdsRunning = new Set(this.pageIdsRunning);
    const groupIdsShouldStart = allPageStart.filter(
      (item) => !pageIdsRunning.has(item),
    );
    this.pageIdsRunning = allPageStart;
    const postHandle = groupIdsShouldStart.map((pageId) => {
      const page = res.find((item) => item.pageId == pageId);

      return this.crawl(pageId, page.userId);
    });
    return Promise.all([...postHandle]);
  }

  async crawl(pageId: string, userId: number) {
    console.log(pageId);
    while (true) {
      try {
        const isExist = this.pageIdsRunning.includes(pageId);
        if (!isExist) break;
        const proxy = await this.proxyRepository.getRandomProxy();
        // const token = await this.tokenRepository.getTokenGetInfoActiveFromDb();
        // if (!token) {
        //   continue;
        // }
        // const cookies = changeCookiesFb(token.cookie);
        const httpsAgent = getHttpAgent(proxy);

        // const result = await fetch(`https://www.facebook.com/${pageId}`, {
        //   // agent: httpsAgent,
        //   headers: {
        //     accept:
        //       'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        //     'accept-language': 'en-US,en;q=0.9',
        //     'cache-control': 'max-age=0',
        //     dpr: '2',
        //     priority: 'u=0, i',
        //     'sec-ch-prefers-color-scheme': 'light',
        //     'sec-ch-ua':
        //       '"Not(A:Brand";v="8", "Chromium";v="144", "Google Chrome";v="144"',
        //     'sec-ch-ua-full-version-list':
        //       '"Not(A:Brand";v="8.0.0.0", "Chromium";v="144.0.7559.97", "Google Chrome";v="144.0.7559.97"',
        //     'sec-ch-ua-mobile': '?0',
        //     'sec-ch-ua-model': '""',
        //     'sec-ch-ua-platform': '"macOS"',
        //     'sec-ch-ua-platform-version': '"26.0.1"',
        //     'sec-fetch-dest': 'document',
        //     'sec-fetch-mode': 'navigate',
        //     'sec-fetch-site': 'same-origin',
        //     'sec-fetch-user': '?1',
        //     'upgrade-insecure-requests': '1',
        //     'viewport-width': '532',
        //     cookie: formatCookies(cookies),

        //     Referer: 'https://m.facebook.com/',
        //   },
        //   body: null,
        //   method: 'GET',
        // });
        // const text = await result.text();
        // const match = text.match(
        //   /"live_video_for_comet_live_ring"\s*:\s*{[^}]*"id"\s*:\s*"(\d+)"/,
        // );
        // // fs.writeFileSync('a.json', text, 'utf8');
        // const liveId = match ? match[1] : null;
        // console.log('liveId', liveId);

        // if (liveId) {
        //   const link = {
        //     postId: liveId,
        //     content: '',
        //     url: `https://www.facebook.com/${liveId}`,
        //     pageName: '',
        //     pageId,
        //   };
        //   // await this.insertLinks([link], userId);
        // }
        const res = await fetch('https://www.facebook.com/api/graphql/', {
          agents: httpsAgent,
          headers: {
            accept: '*/*',
            'accept-language': 'en-US,en;q=0.9',
            'content-type': 'application/x-www-form-urlencoded',
            priority: 'u=1, i',
            'sec-ch-prefers-color-scheme': 'light',
            'sec-ch-ua':
              '"Not:A-Brand";v="99", "Google Chrome";v="145", "Chromium";v="145"',
            'sec-ch-ua-full-version-list':
              '"Not:A-Brand";v="99.0.0.0", "Google Chrome";v="145.0.7632.110", "Chromium";v="145.0.7632.110"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-model': '""',
            'sec-ch-ua-platform': '"macOS"',
            'sec-ch-ua-platform-version': '"26.0.1"',
            'sec-fetch-dest': 'empty',
            'sec-fetch-mode': 'cors',
            'sec-fetch-site': 'same-origin',
            'x-asbd-id': '359341',
            'x-fb-friendly-name': 'ProfileCometTimelineFeedRefetchQuery',
            'x-fb-lsd': 'AdSv3CtLV4j8GqieecVS_LU9NMs',
          },
          body: `av=0&__aaid=0&__user=0&__a=1&__req=k&__hs=20510.HYP%3Acomet_loggedout_pkg.2.1...0&dpr=2&__ccg=EXCELLENT&__rev=1034116380&__s=023ped%3Artuwjg%3Aq4if0p&__hsi=7611197634197219732&__dyn=7xeUjG1mxu1syaxG4Vp41twWwIxu13wsongS3q32361twYwJyE24wJwpUe8hwaG1sw5nCwjE1EEbbwto2awgo9oO0-E4a3a4oaEd82lwv89k2C1FwnE6a0AEC1lwlE-U2exi4UaEW2a0CEbrwmEe8cE8K5pUfEdE8U4Wm7-0gq1pwLyES1TwmEcA0Lo4q58jwTwKG2-2B0bK1IwjUpwgWx21JzUlwIDzUiBG2OUqwjUy2-1mwbufwk83KwHwOwgo&__csr=gihQTJXjuQEJuuQzTmyuhQp8qwL8yl4OQjkyimzjtiFGAEDGzbHFqFnlrezi9VbVklaiiClddA-fGrGGXAG-ECQUXSqvnDQbAF2aF7XyqG4pUSuQu9UiyEgyQECaWVrWBiGi8gKEyFLyHiAFefXCAAhay98B28nyGD-Gmh7ADgScJuEYwmyrpVUynzdabhoWdXDxmFt2kh0Zz9pAQ6UqAg-hxe8CykSi7Uy4Ai78G1jWg4oVTIiyEQAIg1Hyixa5Uswxh2ixm3kUnghzYKmjpaQ1ByorwGwc22YU4twtUrw8O4pJ0s415wJwQKpxjwKwKxG4oy0Ho4qmUmwQ84U6ijgOq0hd02xZ0Pxm3m0we0oG0Solwj86ae_wuo6G5vBGLw1N7w5sxK0h20cjg1i8S0iJ0EwbO3p08a0jW1UyU23wiWyy0uUmglwcy1xU4i0xk5u2O1QAwnOwMwf-4L_J2Am2d1q8w51F0g89U6IwycgWgg0gG223m0um3fwmA6C1AgcLCz8gyE29gC6Eix97g22wQh44krH-K0oO1xBw8O0oG3u0fjwmU2OwhU1ku2Hw1Sy4bw08Uch9g4i0TQ0UEe8wAm0nnambw1Eu3y5C0bP81dwHyWw8Gy0yw8u0KEhzba74784C1lzU4F0Aw9oE6S1Bwj8eU3EwioBQ3504Mwb-m1pwq81yK0iq0EUb84zx-6UrxS328Cz-h0dx0Nwa-15Ae4aAUrg2og7K14wfuuU4K3b5y82Ywooao12o981iUsQbG6o561_yU2FyQeyEWcy84a0XcgibkcG68tge8Yk0xU2NxSCaxnG3-EG1Tz82BKmNh9Fa8m3u8KErwywFw_wv85x5wFzEhUkxB0Zw8217wrzByQeA43o9kjx68xmawUxAEcA718c61FwWgG484aexG9i83-0Hm9yat4BajWeougpTOeCFkhzpOcRjEJP4Wki1M1N72MW08SDb4wiE27pjzo2zwk81sooDxx044wAw48U3Vzo31wda0xE7y2N4ynyFpoc82AzF20k6iczUG1OUy3cEW682RwpE8U6G2t08-16xdx-0xQ3-aw4iwAwBAoC6o945U7e1Awrk0LQ0jBw2oEaO0bu5o0rYy86GawgU7e1Rw4sm3y0KEpwqo1hE2OxaU880kpw5hU6m1hyk1co0De5o16ofEuws8AFUJoO9U760_oKewy80xAp1Twfy3t7y8G0BEvxPgrwmk5y0Ry88983Cwle0FogUdmu3G228UbE6S0-Vo2vBU7xwho0psAK&__hsdp=gcqcAMX82VjOEdT5gkR5MEMCm11ygsi8G96QGaSSzpC4k_K5S5uogkx2BDgZ48kLJau8ExAg9UyVUgUGbbl26O3Q9PIwxAh8JecSbaA8hCDHd3XxipzVqgmGJ6e4XxB2UtOAGeByo-a4111e7K7oEwAwlGA250_F3PJ4ghwiOcjsBMBdf5v4kO0_g88-1OyEjElke0ho663K9wzgboE80yAYZhv2dl41m4cywPwICiCxd0SpEtDogg4a3Ik3i445UUES59poWEO5o31wiE22x-bwqm15g4S3G6o-2K4Ec8469G3G2W3qi7UOcwnUaEd812iqxOh4u5qxii2mp1p2EaAGVaLKipOrO2Dg-1hwrUe8hwQwrE2dg8E88KcyUCm264eu1iwPwrU28yV9E8VE10uubwHwci1BwvEjwOwSwr84S9wnEqwoUy1Hxa1SzUb8OK6XCwDxy2KbDypGwiWykLKiJidrCADzGIymiQ1XwaCi0K8kxi784a5o6G48nwgU4-uu2ibwso6u5EK6o4idw&__hblp=0dW3No2locoa8mxO5Q8wGxm2u1PwnU9o6y12wdy2u1cxC0qW0wE1bE5O0AUtxi6ob8G9wie2O1mwh87-6FoW0wE5u1RwnU98KawmHwio4O3G0SUCE6i10x-cwr8aEao5ibwiE72cwyxi0XU7C2G1kw8mjwEwf618xu7E5C3u3q0Bojwyw925oO2afxG4UG3C0Ho6m1-w52xyEdEKcy-2K2i4Ey3q3i0CogCw8W2KcyEO0yo2OwaSi0KU3mxF220p8K8xO68oBUK687S1OyUK6pKcgWagvw&__sjsp=gcqcAMxdbobRfawTsiwkR5Sfj2g58qg4YyayhviGASSz244A_K5S5Vx1ChDxx48kLKUj8p42oG78Ob8Abr8fgCzcwxAglzedaA4kAnwo82Iw9Iw2Gh40b_g1gA0rK&__comet_req=15&lsd=AdSv3CtLV4j8GqieecVS_LU9NMs&jazoest=22318&__spin_r=1034116380&__spin_b=trunk&__spin_t=1772120044&__crn=comet.fbweb.CometProfilePlusLoggedOutRoute&fb_api_caller_class=RelayModern&fb_api_req_friendly_name=ProfileCometTimelineFeedRefetchQuery&server_timestamps=true&variables=%7B%22afterTime%22%3Anull%2C%22beforeTime%22%3Anull%2C%22count%22%3A3%2C%22cursor%22%3A%22Cg8Ob3JnYW5pY19jdXJzb3IJAAAB2kFRSFNPWUd2WW9WR3lmT09oaEhCVl9ZNDN6UzBTNFc0SVNRcGVySlRkYWR6TkxpRlNoalh2elRyRTZaZmpoLTlBbER0VXZGLWdGTnZFTjJSLXp4NGNqT0M3cVVmbVpBS3JPLTFQM2NhbHZnbi1BdHdVQm5oZmItMndndVM5ZW1Ib0xaczBxV1RZSTFqUGNlSUlIaHpWQURnNmpWQ3J6dl9SOWw1Snl0YTBHUm8wVk5PYzdvTndTS1dCU0lNT0RDZUVYZWFnZ0VValRyYlVkdmEwSTFCQVdEaDk2RzBXeV8wdGowZEM1cENqcC1FVjRjWHBIRno4NWdMYzVtcUFQUE9CVjNYWkd5bzBGQk93Sjh4R1RwanV4cUZRX3JtQS05NG5tWHlXUy1UbkFubU82YXhST1hCaDYwbDYwWUdjdGc3VE1yWS04Wms0Rk5zcnpuZEFibXVxcklOckctQVBUUVFCYmYwanczS29JRUVfMm15TVZvQnlETmhyWGFHamt1SVo3TzFVU2cydmFFN25LZGhfS2RZUmp4eEtQWERCVkZNaEVvLWYteW0ydXFtNGFrcWxycktqRWVrT0ZFR012WTVQUmJtN2pUQ0lMd1NYNWNONzlINkgyc2FrZw8JYWRfY3Vyc29yDg8PZ2xvYmFsX3Bvc2l0aW9uAgAPBm9mZnNldAIADxBsYXN0X2FkX3Bvc2l0aW9uAv8B%22%2C%22feedLocation%22%3A%22TIMELINE%22%2C%22feedbackSource%22%3A0%2C%22focusCommentID%22%3Anull%2C%22memorializedSplitTimeFilter%22%3Anull%2C%22omitPinnedPost%22%3Atrue%2C%22postedBy%22%3Anull%2C%22privacy%22%3Anull%2C%22privacySelectorRenderLocation%22%3A%22COMET_STREAM%22%2C%22referringStoryRenderLocation%22%3Anull%2C%22renderLocation%22%3A%22timeline%22%2C%22scale%22%3A2%2C%22stream_count%22%3A1%2C%22taggedInOnly%22%3Anull%2C%22trackingCode%22%3Anull%2C%22useDefaultActor%22%3Afalse%2C%22id%22%3A%22${pageId}%22%2C%22__relay_internal__pv__GHLShouldChangeAdIdFieldNamerelayprovider%22%3Afalse%2C%22__relay_internal__pv__GHLShouldChangeSponsoredDataFieldNamerelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider%22%3Afalse%2C%22__relay_internal__pv__IsWorkUserrelayprovider%22%3Afalse%2C%22__relay_internal__pv__TestPilotShouldIncludeDemoAdUseCaserelayprovider%22%3Afalse%2C%22__relay_internal__pv__FBReels_deprecate_short_form_video_context_gkrelayprovider%22%3Afalse%2C%22__relay_internal__pv__FBReels_enable_view_dubbed_audio_type_gkrelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometImmersivePhotoCanUserDisable3DMotionrelayprovider%22%3Afalse%2C%22__relay_internal__pv__WorkCometIsEmployeeGKProviderrelayprovider%22%3Afalse%2C%22__relay_internal__pv__IsMergQAPollsrelayprovider%22%3Afalse%2C%22__relay_internal__pv__FBReels_enable_meta_ai_label_gkrelayprovider%22%3Atrue%2C%22__relay_internal__pv__FBReelsMediaFooter_comet_enable_reels_ads_gkrelayprovider%22%3Atrue%2C%22__relay_internal__pv__CometUFIReactionsEnableShortNamerelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFIShareActionMigrationrelayprovider%22%3Atrue%2C%22__relay_internal__pv__CometUFISingleLineUFIrelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFI_dedicated_comment_routable_dialog_gkrelayprovider%22%3Afalse%2C%22__relay_internal__pv__StoriesArmadilloReplyEnabledrelayprovider%22%3Afalse%2C%22__relay_internal__pv__FBReelsIFUTileContent_reelsIFUPlayOnHoverrelayprovider%22%3Afalse%2C%22__relay_internal__pv__GroupsCometGYSJFeedItemHeightrelayprovider%22%3A150%2C%22__relay_internal__pv__ShouldEnableBakedInTextStoriesrelayprovider%22%3Afalse%2C%22__relay_internal__pv__StoriesShouldIncludeFbNotesrelayprovider%22%3Afalse%7D&doc_id=25871236699197355`,
          method: 'POST',
        });
        const result = await res.text();
        const lines = result.trim().split('\n');
        const dataJson = JSON.parse(lines[0]);
        // await writeFile('a.json', JSON.stringify(dataJson, null, 2), 'utf8');
        const liveId = this.findAssociatedVideoId(dataJson);
        console.log('liveId', liveId);

        if (liveId) {
          const link = {
            postId: liveId,
            content: '',
            url: `https://www.facebook.com/${liveId}`,
            pageName: '',
            pageId,
          };
          await this.insertLinks([link], userId);
        }
      } catch (error) {
        this.logger.error(JSON.stringify(error));
      } finally {
        await delay(30000);
      }
    }
  }

  findAssociatedVideoId(obj) {
    if (!obj || typeof obj !== 'object') return null;

    // nếu tìm thấy trực tiếp
    if (obj.associated_video && obj.associated_video.id) {
      return obj.associated_video.id;
    }

    // duyệt sâu tất cả key
    for (const key in obj) {
      const value = obj[key];

      if (typeof value === 'object') {
        const result = this.findAssociatedVideoId(value);
        if (result) return result;
      }
    }

    return null;
  }

  async insertLinks(
    posts: {
      postId: string;
      url: string;
      content: string;
      pageName: string;
      pageId: string;
    }[],
    userId: number,
  ) {
    try {
      const links = posts.map((item) => {
        return {
          linkUrl: item.url,
          linkName: item.pageName,
          content: item.content,
          postId: item.postId,
          type: LinkType.PUBLIC,
          status: LinkStatus.Started,
          delayTime: 1,
          userId,
          isLinkGroup: false,
          process: true,
          pageId: item.pageId,
        };
      });

      return await this.linkRepository.save(links);
    } catch (_) {}
  }
}
