import { delay } from '@common/utils/helper';
import { LinkStatus, LinkType } from '@domain/entities/links.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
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
    private connection: DataSource,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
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
    console.log(pageId);
    while (true) {
      try {
        const isExist = this.pageIdsRunning.includes(pageId);
        if (!isExist) break;
        const proxy = await this.proxyRepository.getRandomProxy();
        // const httpsAgent = getHttpAgent(proxy);
        const result = await fetch(`https://www.facebook.com/${pageId}`, {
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
            cookie:
              'datr=p99QaS3UUJvgupGMg5-GDA44; sb=s99Qab9MKEYpU6mACBnWxl25; ps_l=1; ps_n=1; ar_debug=1; vpd=v1%3B844x390x3; m_pixel_ratio=3; c_user=61586861332974; fr=18Bhu1u7UujDQbfPW.AWcr9pzvDsbEuLjsDoP1Fv_LXIPpLlkof8OAAXUrhp9KsAQ76CA.BpfBCb..AAA.0.0.BpfBIc.AWc4H5JAyTmQREkXmhDAEwXrvjg; xs=43%3A7b7Yg0Zs-DIupA%3A2%3A1769738780%3A-1%3A-1; presence=C%7B%22t3%22%3A%5B%5D%2C%22utc3%22%3A1769738790506%2C%22v%22%3A1%7D; dpr=3; locale=vi_VN; pas=61586861332974%3AjqfZIaUUhP; wd=1440x812; fbl_st=101438544%3BT%3A29495647; wl_cbv=v2%3Bclient_version%3A3069%3Btimestamp%3A1769738836',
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
          await this.insertLinks([link], userId, groupId);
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
    groupId: number,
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
          groupId,
        };
      });

      return await this.linkRepository.save(links);
    } catch (_) {}
  }
}
