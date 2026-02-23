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
import { Cron, CronExpression } from '@nestjs/schedule';
import fetch from 'node-fetch';
import { DataSource } from 'typeorm';

@Injectable()
export class SyncPostFromPageUseCase {
  isRunning = false;
  pageIdsRunning: string[] = [];
  private readonly logger = new Logger(SyncPostFromPageUseCase.name);
  constructor(
    private readonly linkRepository: LinkRepository,
    private readonly proxyRepository: ProxyRepository,
    private readonly tokenRepository: TokenRepository,
    private connection: DataSource,
  ) {}

  @Cron(CronExpression.EVERY_30_SECONDS)
  async execute() {
    const res = await this.connection.query(`
        SELECT
          id,
          user_id as "userId",
          page_id as "pageId"
        FROM page
        where is_active = true
      `);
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
        const token = await this.tokenRepository.getTokenGetInfoActiveFromDb();
        const cookies = changeCookiesFb(token.cookie);
        const httpsAgent = getHttpAgent(proxy);

        const result = await fetch(`https://www.facebook.com/${pageId}`, {
          agent: httpsAgent,
          headers: {
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9',
            'cache-control': 'max-age=0',
            dpr: '2',
            priority: 'u=0, i',
            'sec-ch-prefers-color-scheme': 'light',
            'sec-ch-ua':
              '"Not(A:Brand";v="8", "Chromium";v="144", "Google Chrome";v="144"',
            'sec-ch-ua-full-version-list':
              '"Not(A:Brand";v="8.0.0.0", "Chromium";v="144.0.7559.97", "Google Chrome";v="144.0.7559.97"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-model': '""',
            'sec-ch-ua-platform': '"macOS"',
            'sec-ch-ua-platform-version': '"26.0.1"',
            'sec-fetch-dest': 'document',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-site': 'same-origin',
            'sec-fetch-user': '?1',
            'upgrade-insecure-requests': '1',
            'viewport-width': '532',
            cookie: formatCookies(cookies),

            Referer: 'https://m.facebook.com/',
          },
          body: null,
          method: 'GET',
        });
        const text = await result.text();
        const match = text.match(
          /"live_video_for_comet_live_ring"\s*:\s*{[^}]*"id"\s*:\s*"(\d+)"/,
        );
        // fs.writeFileSync('a.json', text, 'utf8');
        const liveId = match ? match[1] : null;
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
          delayTime: 2,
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
