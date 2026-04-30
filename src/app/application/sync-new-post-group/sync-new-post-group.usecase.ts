/* eslint-disable @typescript-eslint/no-unused-vars */
import { delay, getHttpAgentCrawlPost } from '@common/utils/helper';
import { GroupEntity } from '@domain/entities/group.entity';
import { LinkStatus, LinkType } from '@domain/entities/links.entity';
import { GroupRepository } from '@infrastructure/repositories/group-repository/group.repository';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as dayjs from 'dayjs';
import * as utc from 'dayjs/plugin/utc';
import fetch from 'node-fetch';
import { DataSource } from 'typeorm';

dayjs.extend(utc);

@Injectable()
export class SyncNewPostGroupUseCase {
  groupIdsRunning: string[] = [];
  fbGraphql = `https://www.facebook.com/api/graphql`;

  constructor(
    private readonly groupRepository: GroupRepository,
    private readonly proxyRepository: ProxyRepository,
    private readonly linkRepository: LinkRepository,
    private readonly connection: DataSource,
  ) {}

  private readonly logger = new Logger(SyncNewPostGroupUseCase.name);

  @Cron(CronExpression.EVERY_10_SECONDS)
  async execute() {
    const allGroups = await this.groupRepository.find();
    const allGroupStart = allGroups.map((item) => item.groupId);
    const groupIdsRunning = new Set(this.groupIdsRunning);
    const groupIdsShouldStart = allGroupStart.filter(
      (item) => !groupIdsRunning.has(item),
    );
    this.groupIdsRunning = allGroupStart;
    const postHandle = groupIdsShouldStart.map((groupId) => {
      const group = allGroups.find((item) => item.groupId === groupId);
      return this.crawlPublic(group);
    });
    return Promise.all([...postHandle]);
  }

  async crawlPublic(group: GroupEntity) {
    console.log(group.groupId);
    while (true) {
      try {
        const isExist = this.groupIdsRunning.includes(group.groupId);

        if (!isExist) break;
        const httpsAgent = getHttpAgentCrawlPost();
        const variables = {
          count: 3, // số bài mỗi lần load tiếp
          stream_initial_count: 3, // ❗ đừng để 1
          cursor:
            'AQHRwHRLBbaDPVSMI6fxTXmpcctYmDTfuLdcBb0YWv7HLmVO5jRPdu9A1iOg9tDpWbhP-gQt4KdHUFrotJZ01Ypg1wwZXl_OvvXhwM6mzBhDpZhcyHv-QOKzcT6F6w44EteR6-5uY01FvL3UBGjAyifK4qeOhFuaaNhaqBcmE9GSI50:eyIwIjoxNzUxMDk3MTUxLCIxIjo3NjgyLCIzIjowLCI0IjoxLCI1IjoyLCI2IjotMX0==', // null lần đầu, sau lấy end_cursor
          feedLocation: 'GROUP',
          feedType: 'DISCUSSION',
          feedbackSource: 0,
          focusCommentID: null,
          privacySelectorRenderLocation: 'COMET_STREAM',
          renderLocation: 'group',
          scale: 1,
          sortingSetting: 'CHRONOLOGICAL',
          useDefaultActor: false,
          id: group.groupId,

          // các flag internal (giữ nguyên cho giống browser)
          __relay_internal__pv__GHLShouldChangeAdIdFieldNamerelayprovider:
            false,
          __relay_internal__pv__GHLShouldChangeSponsoredDataFieldNamerelayprovider:
            false,
          __relay_internal__pv__IsWorkUserrelayprovider: false,
          __relay_internal__pv__FBReels_deprecate_short_form_video_context_gkrelayprovider:
            false,
          __relay_internal__pv__FeedDeepDiveTopicPillThreadViewEnabledrelayprovider:
            false,
          __relay_internal__pv__CometImmersivePhotoCanUserDisable3DMotionrelayprovider:
            false,
          __relay_internal__pv__WorkCometIsEmployeeGKProviderrelayprovider:
            false,
          __relay_internal__pv__IsMergQAPollsrelayprovider: false,
          __relay_internal__pv__FBReelsMediaFooter_comet_enable_reels_ads_gkrelayprovider:
            false,
          __relay_internal__pv__CometUFIReactionsEnableShortNamerelayprovider:
            false,
          __relay_internal__pv__CometUFIShareActionMigrationrelayprovider: true,
          __relay_internal__pv__CometUFI_dedicated_comment_routable_dialog_gkrelayprovider:
            false,
          __relay_internal__pv__StoriesArmadilloReplyEnabledrelayprovider:
            false,
          __relay_internal__pv__FBReelsIFUTileContent_reelsIFUPlayOnHoverrelayprovider:
            false,
        };

        // 2️⃣ Body dạng application/x-www-form-urlencoded
        const body = new URLSearchParams({
          av: '0',
          __user: '0',
          __a: '1',
          fb_api_caller_class: 'RelayModern',
          fb_api_req_friendly_name:
            'GroupsCometFeedRegularStoriesPaginationQuery',
          variables: JSON.stringify(variables),
          server_timestamps: 'true',
          doc_id: '24452415454343849',
        }).toString();

        await fetch(this.fbGraphql, {
          agent: httpsAgent,
          headers: {
            accept: '*/*',
            'accept-language': 'en-US,en;q=0.9,vi;q=0.8',
            'content-type': 'application/x-www-form-urlencoded',
            priority: 'u=1, i',
            'sec-ch-prefers-color-scheme': 'light',
            'sec-ch-ua':
              '"Not)A;Brand";v="8", "Chromium";v="138", "Google Chrome";v="138"',
            'sec-ch-ua-full-version-list':
              '"Not)A;Brand";v="8.0.0.0", "Chromium";v="138.0.7204.49", "Google Chrome";v="138.0.7204.49"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-model': '""',
            'sec-ch-ua-platform': '"Windows"',
            'sec-ch-ua-platform-version': '"10.0.0"',
            'sec-fetch-dest': 'empty',
            'sec-fetch-mode': 'cors',
            'sec-fetch-site': 'same-origin',
            'x-asbd-id': '359341',
            'x-fb-friendly-name':
              'GroupsCometFeedRegularStoriesPaginationQuery',
            'x-fb-lsd': 'iNntNFIzuOMNQPY0iO68Cq',
          },
          body,
          method: 'POST',
        })
          .then(async (response) => {
            const text = await response.text();
            if (typeof text === 'string') {
              const lines = text.trim().split('\n');
              const dataJson = JSON.parse(lines[0]);
              if (dataJson?.errors?.[0]?.code === 1675004) {
                console.log(222, dataJson);
                return null;
              }
              const posts = this.extractPosts(dataJson);
              console.log(3333, posts);
              await this.insertLinks(posts, group);
            }
          })
          .catch((_) => {});
      } catch (error) {
        this.logger.error(JSON.stringify(error));
      } finally {
        const seconds = this.getRandomDelay(30, 40);

        await delay(seconds * 1000);
      }
    }
  }

  getRandomDelay(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  extractPosts(
    dataJson: any,
  ): { postId: string; content: string; createdAt: string }[] {
    return dataJson?.data?.node?.group_feed?.edges.map((item) => {
      const node = item?.node;
      const postId = node?.['post_id'];
      const content =
        node?.['comet_sections']?.['content']?.['story']?.['comet_sections']?.[
          'message'
        ]?.['story']?.['message']?.['text'];

      const createdAt = dayjs
        .unix(
          node?.['comet_sections']?.['timestamp']?.['story']?.['creation_time'],
        )
        .utc()
        .format('YYYY-MM-DD HH:mm:ss');

      return {
        postId,
        content,
        createdAt,
      };
    });
  }

  async insertLinks(
    posts: {
      postId: string;
      content: string;
      createdAt: string;
    }[],
    group: GroupEntity,
  ) {
    try {
      const links = posts.map((item) => {
        return {
          linkUrl: `https://www.facebook.com/${item.postId}`,
          // linkName: '',
          // content: '',
          postId: item.postId,
          type: LinkType.PUBLIC,
          status: LinkStatus.Started,
          delayTime: 4,
          userId: group.userId,
          isLinkGroup: false,
          process: true,
          groupAutoId: group.id,
          createdAt: item.createdAt,
        };
      });
      return await this.linkRepository.save(links);
    } catch (_) {}
  }
}
