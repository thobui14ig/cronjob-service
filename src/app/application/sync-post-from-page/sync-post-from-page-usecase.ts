import { delay, getHttpAgent } from '@common/utils/helper';
import { LinkStatus, LinkType } from '@domain/entities/links.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import fetch from 'node-fetch';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class SyncPostFromPageUseCase {
  isRunning = false;
  pageIdsRunning: string[] = [];
  private readonly logger = new Logger(SyncPostFromPageUseCase.name);
  constructor(
    private readonly linkRepository: LinkRepository,
    private readonly proxyRepository: ProxyRepository,
    private connection: DataSource,
  ) {}

  @Cron(CronExpression.EVERY_10_SECONDS)
  async execute() {
    const res = await this.connection.query(`
      SELECT
        id,
        group_id as "groupId",
        user_id as "userId",
        page_id as "pageId"
      FROM page;
      
      `);
    const allPageStart = res.map((item) => item.pageId);

    const pageIdsRunning = new Set(this.pageIdsRunning);
    const groupIdsShouldStart = allPageStart.filter(
      (item) => !pageIdsRunning.has(item),
    );
    this.pageIdsRunning = allPageStart;
    const postHandle = groupIdsShouldStart.map((pageId) => {
      const page = res.find((item) => item.pageId == pageId);

      return this.crawl(pageId, page.userId, page.groupId);
    });
    return Promise.all([...postHandle]);
  }

  async crawl(pageId: string, userId: number, groupId: number) {
    console.log(pageId)
    while (true) {
      try {
        const isExist = this.pageIdsRunning.includes(pageId);
        console.log(111111)
        if (!isExist) break;
        const proxy = await this.proxyRepository.getRandomProxy();
        const httpsAgent = getHttpAgent(proxy);
        console.log(2222)
        const response = await fetch('https://www.facebook.com/api/graphql/', {
          agent: httpsAgent,
          headers: {
            accept: '*/*',
            'accept-language': 'en-US,en;q=0.9',
            'content-type': 'application/x-www-form-urlencoded',
            priority: 'u=1, i',
            'sec-ch-prefers-color-scheme': 'light',
            'sec-ch-ua':
              '"Not(A:Brand";v="8", "Chromium";v="144", "Google Chrome";v="144"',
            'sec-ch-ua-full-version-list':
              '"Not(A:Brand";v="8.0.0.0", "Chromium";v="144.0.7559.97", "Google Chrome";v="144.0.7559.97"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-model': '""',
            'sec-ch-ua-platform': '"macOS"',
            'sec-ch-ua-platform-version': '"26.0.1"',
            'sec-fetch-dest': 'empty',
            'sec-fetch-mode': 'cors',
            'sec-fetch-site': 'same-origin',
            'x-asbd-id': '359341',
            'x-fb-friendly-name': 'ProfileCometTimelineFeedRefetchQuery',
            'x-fb-lsd': 'AdRpkk8CJgK7_yVjSeVHmAozQgQ',
          },
          body: `av=0&__aaid=0&__user=0&__a=1&__req=m&__hs=20480.HYP%3Acomet_loggedout_pkg.2.1...0&dpr=2&__ccg=EXCELLENT&__rev=1032516163&__s=eaqt4g%3Ajf7umh%3A58civ3&__hsi=7600058013225258311&__dyn=7xeUjG1mxu1syaxG4Vp41twWwIxu13wIwh8ngS3q32361twYwJyE24wJwpUe8hwaG1sw5nCwjE1EEbbwto2awgo9oO0-E4a3a4oaEd82lwv89k2C1FwnE6a0AEC1lwlE-U2exi4UaEW2a0CEbrwmEe8cE8K5pUfEdE8U4Wm7-0gq1pwLyES1TwmEcA0Lo4q58jwTwKG2-2B0bK1IwjUpwgWx21JzUlwIDzUiBG2OUqwjUy2-2K0UE620XEaUcE46&__csr=g9Qbj-yNAn5gxiKykgQzO5qGBJqEKKAFHmFaAhknRRrKTAAnHjmZuH8FWytfBLl4HBmLDKBAGLRKWiB-a_XAy9FFpaG8CRgOm4427hWj_Wx2i5aBhJkbKZkq9xDVbiD-UCZ3-ijBXyAQmt4Xx2jxK22iVaUB12BGUDhFkagXzoR3oiGmGzUKHxN3qypGwGx-6Z36eyoKfKJQ7V6EyUghQDBFiCB5cpN0iO-8K464EPzUMyx3kQXBuhQdz8xqeGy10bVU-im8yWaX9cUWfoS4opxhQEpxS2u22E2mAzerwPxy1jwmovanxK1ezocE8U6i10g3XxvG7ouxa0g-0MykGJ0dG1awsEj82e0EpU0ODHG0vDwbFxX_U0y60TvZ01op0aB03Q83_w4dwXg2YwYw5vyUrwRK3m0QV8xm7U14oG1DwcWuqu0EZwRK1Jwbi2Z0Qw8K1TwwwsA2C1bxUm0SF8t_UZ1vUaoeo2ZUvwuUuo4y26p0P-5opVAl5gnyUbU23mLAUCUG2-0tmZaVE6-3S2C0o60_o0OW8w2lUsw0GjCc08XVbw0okE0uQa0fH8EpgWc2Qw0rXzQ2q59XO0810i8FougaU3Jg7K0Qo2VwDwj45o3Pw_wkoEw56cm68rw9y1ic1Ewspo9o2jwWwvU2Gw7DwdeewbKq3e2m6E8hbySLCwTw8e2S0y8qxPwqE6-qU5m0h62e4UO6W8t2Aey63C0C8G4O0mU2fwOG1IwHguwPwUg2xwWwU3hFW4G1HgbA3W71guz8bo2Hw5QAkwf8yhsUhgnWw5EwJwgUyWzU4G3G0HE89Q2248ug5iu2K1yG1nwCxG6NR1ybwgokyk3q4ogwgUf89k1ihVoW1SgG48fojwzswO1WwmOEDF5mhiNoSSZ58hBpe3V5PWyB8Xgs6NqwQ7NAGt8gMs08UiE4q0hhy8J3FywvUah3yUja2C0-EJ4yEG3G3mu1Ox50r-3-1Owxw2ck9wbO17wpE24wBwhECi3e68BUkw966QQ0hEi0jCaa5Ujw8y3uq0zpQ0CU6S0QU1KE3UxN0tUixu9gmg3Zwyxemi1Ow668bw9S2e09n80QS0438KE3wK2y6Wy80yy0ybxi1rwsA1Ih6bzFU2Rg1D83Owl810619o1481Dob8Ku580HO0CU5q5uK5oC0L8fEFo3Pg6J0lE15X81NDobXBwBwKw8K1AgjwAyKEgBF1P84E2LUaFU-2a2-3q5E1aU6qiU0KZw92jw&__hsdp=gcGABlgvI8u3C5zRh4zYa84k7A8ji4boq76vJ8x3NqyA78QxZLAyUmQqUklcbWdBqhcV1ExBh9gj4zUrgKh5hx0R8F4y348BDp8N7ah6AgAz-db57gO4QegcolCDzj5yrUGfZl44zEDmco9Q6EjyUXgjF2bgSh243y1yArxalFivd5uxIv7khxYwbE4eRONNx85G4K2a7EC3Su4EtxWMwjAPgPspglg7pa9xa3B2C4yodDwyhK54XU-8hrwDwPwkoZPBgG688UpDz84y9wCwp88U2dZx-2y0V88rwRU5vBwRwoE13E98Tw9W4EfU88cU6e2K0Xo3Kx22i3O14xK7-6UgAAuLjR4boSal7Izo6u0xEW5U8ojwgE5G27wRwhE3AwEwnU523O1kwiUyaU7e9wRw8a2e1vxGdwMyEaoe88pUKF827wzxfXZ3EGWgOmq8XAVUcpHUcUKVWyagx4z8-m4Ft38ymdAy9GRBxq789UszVEaE4m1xx-9w825EGu1dwloox23yu6o&__hblp=0aK0OS1ZxC44nwWyobFem16yo6i1bxi13wg84W1zw8212xy7olw2uU2bDxa3O0EEbE7y1gUaEWt2o-9BwnU566pE8U8UbFE1l85m2qq0y85K1rU2lwoE3Mxjho98-awro9onxa2u223e1zw8-6o6-0P8dU2Bxu3S1dwjUe82Kz8a8mwOwlEuzk1Iz82nzEcUa85-0jucxrxyfxy68C3m222O3i0DE2exaawzDGq0zU3hw8efK0WUboK10oiVEJ0IxWdUhx21yxKaCg4S4E5K3Xai3Wdw&__sjsp=gcGABlgxf1c1Dfl4ifMEwhgg62D24Qx2Us626Xi8gYmEF1Od89omxq9K5QMLEwBF6eky9ykl4wGAwHgKh5hx0RcwwwN0GhRh4qh3bwEgO0MRg37gaA0epg3hg5-1Cw&__comet_req=15&lsd=AdRpkk8CJgK7_yVjSeVHmAozQgQ&jazoest=22425&__spin_r=1032516163&__spin_b=trunk&__spin_t=1769526399&__crn=comet.fbweb.CometProfilePlusLoggedOutRoute&fb_api_caller_class=RelayModern&fb_api_req_friendly_name=ProfileCometTimelineFeedRefetchQuery&server_timestamps=true&variables=%7B%22afterTime%22%3Anull%2C%22beforeTime%22%3Anull%2C%22count%22%3A3%2C%22cursor%22%3A%22Cg8Ob3JnYW5pY19jdXJzb3IJAAAB2kFRSFM4bVJoYk10ZXVPQzFiUnRaaXM4SVRxN0RQamlKTnJPZkZFWjF0dU9UUmRrSUd5SWNOblhvSHprQXJmOGU0QmVVNWxUa1JrQVllLXhfbmZScG81eVNPZFB5RmlUWTU4SEdtSFY0MUtMcXhMVWtJR2tOd3NQenhac0tSTmdnWkhQUGJkQ3NSZFp5WUVaQUFMN3NfN0xiblY1MEpfa3ZZMGNWalB5eGVxN1FBZTdxN3A4dVdaQW5iNlF4ak93bnY3bGs2eEhBcGN2NnZwOTV6QXFSZ1lBaDV5RW4zb1FBZk5qQzFKV2JMaTdaMmZBX094am5saVJ1V2JYSFd5UzJoRS1FUUEwcmhqTlg3djdWODUzSEFGVEludFlkZElmTy0waG1OMmRQZXlNRFhZWVhQaG10MlNRWmlBZXJLOHoxaHRzQy1RZHc2ZzE1WkMwd01iVm5ZYWJDQzFvR1VyRlRSanUzdlJnV1A1cUw2UU9KbXBXODBHYU12RjJGTUpndlhEZWVtZ1d0RVI5VVpvYm9HTlhVT3VDbEdHWWdEVU11VFAycExLMTNYbHNIMzM1bmtqMHNXVDFSM0NPZDhHNUo3M2ZaaFJGQ0dNWXdKWE1vWnV0S2w2anYyUQ8JYWRfY3Vyc29yDg8PZ2xvYmFsX3Bvc2l0aW9uAgAPBm9mZnNldAIADxBsYXN0X2FkX3Bvc2l0aW9uAv8B%22%2C%22feedLocation%22%3A%22TIMELINE%22%2C%22feedbackSource%22%3A0%2C%22focusCommentID%22%3Anull%2C%22memorializedSplitTimeFilter%22%3Anull%2C%22omitPinnedPost%22%3Atrue%2C%22postedBy%22%3Anull%2C%22privacy%22%3Anull%2C%22privacySelectorRenderLocation%22%3A%22COMET_STREAM%22%2C%22renderLocation%22%3A%22timeline%22%2C%22scale%22%3A2%2C%22stream_count%22%3A1%2C%22taggedInOnly%22%3Anull%2C%22trackingCode%22%3Anull%2C%22useDefaultActor%22%3Afalse%2C%22id%22%3A%22${pageId}%22%2C%22__relay_internal__pv__GHLShouldChangeAdIdFieldNamerelayprovider%22%3Afalse%2C%22__relay_internal__pv__GHLShouldChangeSponsoredDataFieldNamerelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider%22%3Afalse%2C%22__relay_internal__pv__IsWorkUserrelayprovider%22%3Afalse%2C%22__relay_internal__pv__TestPilotShouldIncludeDemoAdUseCaserelayprovider%22%3Afalse%2C%22__relay_internal__pv__FBReels_deprecate_short_form_video_context_gkrelayprovider%22%3Afalse%2C%22__relay_internal__pv__FeedDeepDiveTopicPillThreadViewEnabledrelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometFeedStoryViewportMaxHeightMediaLayout_wearable_attribution_on_comet_feed_qerelayprovider%22%3Afalse%2C%22__relay_internal__pv__FBReels_enable_view_dubbed_audio_type_gkrelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometImmersivePhotoCanUserDisable3DMotionrelayprovider%22%3Afalse%2C%22__relay_internal__pv__WorkCometIsEmployeeGKProviderrelayprovider%22%3Afalse%2C%22__relay_internal__pv__IsMergQAPollsrelayprovider%22%3Afalse%2C%22__relay_internal__pv__FBReels_enable_meta_ai_label_gkrelayprovider%22%3Atrue%2C%22__relay_internal__pv__FBReelsMediaFooter_comet_enable_reels_ads_gkrelayprovider%22%3Atrue%2C%22__relay_internal__pv__FBUnifiedLightweightVideoAttachmentWrapper_wearable_attribution_on_comet_reels_qerelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFIReactionsEnableShortNamerelayprovider%22%3Afalse%2C%22__relay_internal__pv__CometUFIShareActionMigrationrelayprovider%22%3Atrue%2C%22__relay_internal__pv__CometUFI_dedicated_comment_routable_dialog_gkrelayprovider%22%3Afalse%2C%22__relay_internal__pv__StoriesArmadilloReplyEnabledrelayprovider%22%3Afalse%2C%22__relay_internal__pv__FBReelsIFUTileContent_reelsIFUPlayOnHoverrelayprovider%22%3Afalse%2C%22__relay_internal__pv__GroupsCometGYSJFeedItemHeightrelayprovider%22%3A150%2C%22__relay_internal__pv__ShouldEnableBakedInTextStoriesrelayprovider%22%3Afalse%2C%22__relay_internal__pv__StoriesShouldIncludeFbNotesrelayprovider%22%3Afalse%7D&doc_id=25659981243692248`,
          method: 'POST',
        });

        const text = await response.text();
        if (typeof text === 'string') {
          const lines = text.trim().split('\n');
          const dataJson = JSON.parse(lines[0]);
          if (dataJson?.errors?.[0]?.code === 1675004) {
            return [];
          }
          const link = this.extractPosts(dataJson);
          console.log(link)
          await this.insertLinks([link], userId, groupId);
        }
      } catch (error) {
        this.logger.error(JSON.stringify(error));
      } finally {
        await delay(5000);
      }
    }
  }

  extractPosts(dataJson: any) {
    const node =
      dataJson?.data?.node?.timeline_list_feed_units?.edges?.[0]?.node;

    // 1. permalink_url
    const rawUrl = node?.attached_story?.permalink_url;

    const url = rawUrl ? rawUrl.replace(/\\/g, '') : null;

    // 2. postId từ url
    const postIdMatch = url?.match(/\/videos\/(\d+)/);
    const postId = postIdMatch ? postIdMatch[1] : null;
    const pageName = node.feedback.owning_profile.name;

    // 3. link_title từ message.text
    const content =
      node?.comet_sections?.content?.story?.comet_sections?.message_container
        ?.story?.message?.text ?? null;

    return {
      url,
      postId,
      content,
      pageName,
    };
  }

  async insertLinks(
    posts: { postId: string; url: string; content: string; pageName: string }[],
    groupId: number,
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
          delayTime: 3,
          userId,
          isLinkGroup: false,
          process: true,
          groupId,
        };
      });
      console.log(links)

      return await this.linkRepository.save(links);
    } catch (_) {
      console.log(_)
    }
  }
}
