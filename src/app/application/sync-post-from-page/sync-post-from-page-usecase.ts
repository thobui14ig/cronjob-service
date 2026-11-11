import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { ExtractPublicStoryTokensUseCase } from '@application/extract-public-story-tokens/extract-public-story-tokens-usecase';
import { delay, getHttpAgent, getRandomDelay } from '@common/utils/helper';
import { LinkStatus, LinkType } from '@domain/entities/links.entity';
import { ProxyType } from '@domain/entities/proxy.entity';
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
export class SyncPostFromPageUseCase {
  pageIdsRunning: string[] = [];
  private readonly logger = new Logger(SyncPostFromPageUseCase.name);
  constructor(
    private readonly linkRepository: LinkRepository,
    private readonly proxyRepository: ProxyRepository,
    private readonly extractPublicStoryTokensUseCase: ExtractPublicStoryTokensUseCase,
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
    const allPageStart = res.map((item) => `${item.pageId}:${item.userId}`);
    if ((allPageStart as any[]).length === 0) {
      return (this.pageIdsRunning = []);
    }

    const pageIdsRunning = new Set(this.pageIdsRunning);
    const groupIdsShouldStart = allPageStart.filter(
      (item) => !pageIdsRunning.has(item),
    );
    this.pageIdsRunning = allPageStart;

    const postHandle = res
      .filter((page) => {
        const key = `${page.pageId}:${page.userId}`;
        return groupIdsShouldStart.includes(key);
      })
      .map((page) => this.crawl(page.username, page.pageId, page.userId));

    return Promise.all(postHandle);
  }

  async crawl(pageUsername: string, pageId: string, userId: number) {
    const key = `${pageId}:${userId}`;
    while (this.pageIdsRunning.includes(key)) {
      let timer: NodeJS.Timeout;
      try {
        const proxy = await this.proxyRepository.getRandomProxy(
          ProxyType.GET_CMT,
          LoadResource.PROXY_CMT,
        );
        const httpsAgent = getHttpAgent(proxy);
        const isAllDigits = /^\d+$/.test(pageUsername);
        const url = isAllDigits
          ? `https://www.facebook.com/profile.php?id=${pageUsername}#`
          : `https://www.facebook.com/${pageUsername}`;

        const controller = new AbortController();
        timer = setTimeout(() => controller.abort(), 30_000);
        const res = await fetch(url, {
          agent: httpsAgent,
          signal: controller.signal,
          headers: {
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9',
            'cache-control': 'max-age=0',
            dpr: '2',
            priority: 'u=0, i',
            'sec-ch-prefers-color-scheme': 'light',
            'sec-ch-ua':
              '"Not:A-Brand";v="99", "Google Chrome";v="145", "Chromium";v="145"',
            'sec-ch-ua-full-version-list':
              '"Not:A-Brand";v="99.0.0.0", "Google Chrome";v="145.0.7632.160", "Chromium";v="145.0.7632.160"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-model': '""',
            'sec-ch-ua-platform': '"macOS"',
            'sec-ch-ua-platform-version': '"26.0.1"',
            'sec-fetch-dest': 'document',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-site': 'same-origin',
            'sec-fetch-user': '?1',
            'upgrade-insecure-requests': '1',
            'viewport-width': '806',
          },
          body: null,
          method: 'GET',
          // timeout: 4000,
          // signal: controller.signal,
        });
        const result = await res.text();
        // const lines = result.trim().split('\n');
        // const dataJson = JSON.parse(lines[0]);
        // await writeFile('a.json', JSON.stringify(result, null, 2), 'utf8');
        const liveId = this.extractAssociatedVideoId(result);
        console.log('page', pageUsername, 'userId', userId, 'liveId', liveId);

        if (liveId) {
          const link = {
            postId:
              await this.extractPublicStoryTokensUseCase.extractStoryTokens(
                `https://www.facebook.com/${liveId}`,
              ),
            content: '',
            url: `https://www.facebook.com/${liveId}`,
            pageName: '',
            pageId,
          };
          await this.insertLinks([link], userId, pageId);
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
      postId: string;
      url: string;
      content: string;
      pageName: string;
      pageId: string;
    }[],
    userId: number,
    pageId: string,
  ) {
    try {
      const links = posts.map((item) => {
        return {
          linkUrl: item.url,
          linkName: item.pageName,
          content: item.content,
          // postId: item.postId,
          // type: LinkType.PUBLIC,
          // status: LinkStatus.Started,
          delayTime: 1,
          userId,
          isLinkGroup: false,
          // process: true,
          pageId: item.pageId,
        };
      });
      const now = dayjs().utc().format('YYYY-MM-DD HH:mm:ss');

      await this.updateLastRunTimePage(pageId, now);
      return await this.linkRepository.save(links);
    } catch (error) {}
  }

  updateLastRunTimePage(pageId: string, lastUpdateTime: string) {
    return this.connection.query(`
      update page set last_update_time = '${lastUpdateTime}' where page_id='${pageId}'  
    `);
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async resetProxy() {
    const url =
      'https://mproxy.vn/capi/i5F0BO6PLGSh-IfhvLE20p1mLLU9qJLoMGo0hlWIW6I/key/kdatvWmCw358Y/resetIp';
    const res = await fetch(url);
    const result = await res.json();
    console.log(result);
  }
}
