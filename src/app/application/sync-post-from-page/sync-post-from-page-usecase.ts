import { delay } from '@common/utils/helper';
import { LinkStatus, LinkType } from '@domain/entities/links.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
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
    // const allPageStart = res.map((item) => item.pageId);

    // const pageIdsRunning = new Set(this.pageIdsRunning);
    // const groupIdsShouldStart = allPageStart.filter(
    //   (item) => !pageIdsRunning.has(item),
    // );
    // this.pageIdsRunning = allPageStart;
    // const postHandle = groupIdsShouldStart.map((pageId) => {
    //   const page = res.find((item) => item.pageId == pageId);

    //   return this.crawl(pageId, page.userId, page.groupId);
    // });
    // return Promise.all([...postHandle]);
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      for (const item of res) {
        await this.crawl(item.pageId, item.userId, item.groupId);
      }
    } catch (_) {
      console.log(_);
    } finally {
      this.isRunning = false;
    }
  }

  async crawl(pageId: string, userId: number, groupId: number) {
    console.log(1111, pageId);
    // let args = ['--no-sandbox', '--disable-setuid-sandbox'];
    // const proxy = { proxyAddress: 'ip.mproxy.vn:12484:thobui:X6UNaVW1WHH3aqW' };
    // if (proxy) {
    //   const [host, port] = proxy.proxyAddress.split(':');
    //   args = [
    //     `--proxy-server=http://${host}:${port}`,
    //     '--no-sandbox',
    //     '--disable-setuid-sandbox',
    //   ];
    // }
    // const browser = await puppeteer.launch({
    //   executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
    //   headless: true,
    //   args,
    // });

    try {
      console.log('Dang tao page');
      const result = await fetch(
        `https://graph.facebook.com/${pageId}/posts?access_token=EAAGNO4a7r2wBQgtSjgfBZAFg0OONCsgVF9kO8xAQYXFoqzNpQFHuVNmiWHZBqyIUQ1UE62ihnJKVXvlRqt8E0ViSgwhj4KprNbNuC8pTL5VYkXlcSrHAb8cZByKpUZAiOzZBNFfYfSJLRSuxf45wdyRywrfv4DHJkuIahUTNkqupkwQeD0VCE4jZCJ8kZBeZCAZDZD`,
        {
          headers: {
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9',
            'cache-control': 'max-age=0',
            priority: 'u=0, i',
            'sec-ch-ua':
              '"Not(A:Brand";v="8", "Chromium";v="144", "Google Chrome";v="144"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-platform': '"macOS"',
            'sec-fetch-dest': 'document',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-site': 'none',
            'sec-fetch-user': '?1',
            'upgrade-insecure-requests': '1',
            cookie:
              'datr=p99QaS3UUJvgupGMg5-GDA44;sb=s99Qab9MKEYpU6mACBnWxl25;ps_l=1;ps_n=1;wd=1440x812;c_user=61586861332974;fr=1mk1lVPCwZwEwN8Xp.AWcMZBAcFNkdQDD-HyNniGfgxDZJpaqYCmnTCQcMb5sbq6wHsGg.Bpe2PJ..AAA.0.0.Bpe2PJ.AWeGq8gvFmbhMZZAQIRRH7_yKw4;xs=30%3ABwmdjoW3k9owcA%3A2%3A1769694149%3A-1%3A-1%3A%3AAcxfexs5PWuZu-Zcc3Tdys8TeQlrCPuU8we3T6xANA;presence=C%7B%22t3%22%3A%5B%5D%2C%22utc3%22%3A1769694152795%2C%22v%22%3A1%7D;',
          },
          body: null,
          method: 'GET',
        },
      );
      const item = (await result.json())?.data?.[0];
      const link = {
        postId: item.object_id,
        content: item?.description || item?.message,
        url: item.link,
        pageName: item?.from?.name,
      };
      console.log(link);
      if (item) {
        await this.insertLinks([link], userId, groupId);
      }
    } catch (error) {
      this.logger.error(JSON.stringify(error));
    } finally {
      // await browser.close();
      await delay(10000);
    }
  }

  async insertLinks(
    posts: { postId: string; url: string; content: string; pageName: string }[],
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
          delayTime: 3,
          userId,
          isLinkGroup: false,
          process: true,
          groupId,
        };
      });

      return await this.linkRepository.save(links);
    } catch (_) {}
  }
}
