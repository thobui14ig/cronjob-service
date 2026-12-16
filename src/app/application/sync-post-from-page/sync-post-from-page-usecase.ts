import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { delay, getHttpAgent, getRandomDelay } from '@common/utils/helper';
import { LinkStatus } from '@domain/entities/links.entity';
import { ProxyType } from '@domain/entities/proxy.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { Injectable, Logger } from '@nestjs/common';
import * as dayjs from 'dayjs';
import * as utc from 'dayjs/plugin/utc';
import fetch from 'node-fetch';
import { DataSource } from 'typeorm';

dayjs.extend(utc);

@Injectable()
export class SyncPostFromPageUseCase {
  pageIdsRunning: string[] = [];
  private pageUserIds = new Map<string, number[]>();
  private readonly logger = new Logger(SyncPostFromPageUseCase.name);
  constructor(
    private readonly linkRepository: LinkRepository,
    private readonly proxyRepository: ProxyRepository,
    private connection: DataSource,
  ) {}

  async execute() {
    const users = await this.connection.query(`
        select u.id, u.plan_id as "planId", count(l.id) as "totalLink", u.total_link as "maxLink" from users u
        left join links l  on u.id = l.user_id 
        where u.is_active = true and (u."level" = 0 or u."level" = 3) and u.plan_id is not null and  u.plan_id != 0 
        group by u.id
    `);

    const usersValid = [];
    for (const user of users) {
      if (Number(user.totalLink) >= Number(user.maxLink)) {
        continue;
      }
      usersValid.push(user.id);
    }

    const res = await this.connection.query(
      `
        SELECT
          p.id as id,
          user_id as "userId",
          page_id as "pageId",
          p.username 
        FROM page p
        join users u on u.id = p.user_id and u.is_active = true
        where p.is_active = true and u.id = ANY($1) and p.username is not null 
      `,
      [usersValid],
    );
    // const res = [
    //   {
    //     id: 1,
    //     pageId: '100063482233256',
    //     userId: 1,
    //     username: '100063482233256',
    //   },
    // ];
    const pages = new Map<string, { username: string; userIds: number[] }>();
    for (const item of res) {
      const page = pages.get(item.pageId);
      if (page) {
        page.userIds.push(item.userId);
      } else {
        pages.set(item.pageId, {
          username: item.username,
          userIds: [item.userId],
        });
      }
    }

    const allPageStart = [...pages.keys()];
    if (allPageStart.length === 0) {
      this.pageUserIds.clear();
      return (this.pageIdsRunning = []);
    }

    this.pageUserIds = new Map(
      [...pages].map(([pageId, page]) => [pageId, page.userIds]),
    );
    const pageIdsRunning = new Set(this.pageIdsRunning);
    const pageIdsShouldStart = allPageStart.filter(
      (item) => !pageIdsRunning.has(item),
    );
    this.pageIdsRunning = allPageStart;

    const postHandle = pageIdsShouldStart.map((pageId) => {
      const page = pages.get(pageId);
      return this.crawl(page.username, pageId);
    });

    return Promise.all(postHandle);
  }

  async crawl(pageUsername: string, pageId: string) {
    while (this.pageIdsRunning.includes(pageId)) {
      let timer: NodeJS.Timeout;
      try {
        const proxy = await this.proxyRepository.getRandomProxy(
          ProxyType.GET_PAGE,
          LoadResource.PROXY_PAGE,
        );
        const httpsAgent = getHttpAgent(proxy);
        const isAllDigits = /^\d+$/.test(pageUsername);
        const url = isAllDigits
          ? `https://www.facebook.com/profile.php?id=${pageUsername}#`
          : `https://www.facebook.com/${pageUsername}`;

        const controller = new AbortController();
        timer = setTimeout(() => controller.abort(), 30_000);
        const res = await fetch(url, {
          signal: controller.signal,
          agent: httpsAgent,

          headers: {
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9',
            'cache-control': 'max-age=0',
            dpr: '2',
            priority: 'u=0, i',
            'upgrade-insecure-requests': '1',
            'viewport-width': '727',
            cookie:
              'sb=umHDam_NG98nh1sCHnclqEb0; ps_l=1; ps_n=1; oo=v1; m_pixel_ratio=3; locale=en_US; pas=100012345991862%3AnweBKhAnbX%2C61594037636242%3ApqXLofeuXX; wl_cbv=v2%3Bclient_version%3A3389%3Btimestamp%3A1796978296; vpd=v1%3B852x393x3; dpr=2; datr=IJsea5uEcq5zuh6fn3NDbRgh; fr=1HNOoLjpXuUWPWj7d.AWcWk-BwtT4F3moAyO71IIfAamG-kuiYnJiaqoqxU0TSmGOxNy8.BrH0ST..AAA.0.0.BrIN2y.AWe4Qo9MsyOScifTUlSIlHBjo4I; wd=727x778',
          },
          body: null,
          method: 'GET',
        });
        const result = await res.text();
        // const lines = result.trim().split('\n');
        // const dataJson = JSON.parse(lines[0]);
        const liveId = this.extractAssociatedVideoId(result);
        const userIds = this.pageUserIds.get(pageId) ?? [];
        console.log('page', pageUsername, 'userIds', userIds, 'liveId', liveId);

        if (liveId && userIds.length > 0) {
          const link = {
            content: '',
            url: `https://www.facebook.com/${pageUsername}/videos/${liveId}`,
            pageName: '',
            pageId,
          };
          await this.insertLinks([link], userIds);
        }
      } catch (error) {
      } finally {
        if (timer) {
          clearTimeout(timer);
        }
        const seconds = getRandomDelay(30, 40);
        await delay(seconds * 1000);
      }
    }
  }

  extractAssociatedVideoId(text: string) {
    // Ưu tiên live_video_for_comet_live_ring.id
    const match = text.match(
      /"live_video_for_comet_live_ring"\s*:\s*\{[^}]*"id"\s*:\s*"(\d+)"/,
    );
    // if (match) {

    //   return match[1];
    // }

    // Fallback sang videoId
    // match = text.match(/"videoId"\s*:\s*"(\d+)"/);
    // console.log(2222, match[1]);

    return match ? match[1] : null;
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
      url: string;
      content: string;
      pageName: string;
      pageId: string;
    }[],
    userIds: number[],
  ) {
    try {
      const links = posts.flatMap((item) =>
        [...new Set(userIds)].map((userId) => ({
          linkUrl: item.url,
          linkName: item.pageName,
          content: item.content,
          // postId: item.postId,
          // type: LinkType.PUBLIC,
          status: LinkStatus.Started,
          delayTime: 1,
          userId,
          isLinkGroup: false,
          // process: true,
          pageId: item.pageId,
        })),
      );

      return await this.linkRepository.save(links);
    } catch (error) {}
  }

  updateLastRunTimePage(pageId: string, lastUpdateTime: string) {
    return this.connection.query(`
      update page set last_update_time = '${lastUpdateTime}' where page_id='${pageId}'  
    `);
  }
}
