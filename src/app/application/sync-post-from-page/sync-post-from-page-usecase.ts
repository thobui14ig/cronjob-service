import { delay } from '@common/utils/helper';
import { LinkStatus, LinkType } from '@domain/entities/links.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import puppeteer from 'puppeteer';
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
    let args = ['--no-sandbox', '--disable-setuid-sandbox'];
    const proxy = { proxyAddress: 'ip.mproxy.vn:12484:thobui:X6UNaVW1WHH3aqW' };
    if (proxy) {
      const [host, port] = proxy.proxyAddress.split(':');
      args = [
        `--proxy-server=http://${host}:${port}`,
        '--no-sandbox',
        '--disable-setuid-sandbox',
      ];
    }
    const browser = await puppeteer.launch({
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
      headless: true,
      args,
    });

    try {
      console.log('Dang tao page');

      const page = await browser.newPage();
      if (proxy) {
        const [host, port, username, password] = proxy.proxyAddress.split(':');
        await page.authenticate({
          username,
          password,
        });
      }

      // 👉 Vào facebook trước
      await page.goto('https://www.facebook.com', {
        waitUntil: 'domcontentloaded',
      });

      const cookies = [
        {
          name: 'datr',
          value: 'p99QaS3UUJvgupGMg5-GDA44',
          domain: '.facebook.com',
        },
        {
          name: 'sb',
          value: 's99Qab9MKEYpU6mACBnWxl25',
          domain: '.facebook.com',
        },
        { name: 'ps_l', value: '1', domain: '.facebook.com' },
        { name: 'ps_n', value: '1', domain: '.facebook.com' },
        { name: 'c_user', value: '61586861332974', domain: '.facebook.com' },
        { name: 'wd', value: '532x812', domain: '.facebook.com' },
        {
          name: 'presence',
          value: 'C{"t3":[],"utc3":1769613303643,"v":1}',
          domain: '.facebook.com',
        },
        {
          name: 'fr',
          value:
            '1h5hc7GsIg2ieMUgH.AWfpg6ssnBhCi_qUUN3U_zECt7OLPb6hR7luzxQlTV6W9mn0wyg.Bpeilc..AAA.0.0.Bpeilc.AWf9nvCG5kFGoDsGLFOSOcFIZNU',
          domain: '.facebook.com',
        },
        {
          name: 'xs',
          value:
            '10:jAyuMP6GTs2EFw:2:1769612376:-1:-1::AcxpCTGEwnM2cN_lZiNyrYg8fvD6whvfbfdeWFs4IA',
          domain: '.facebook.com',
        },
      ];

      await page.setCookie(...cookies);

      // 🔄 Reload để FB nhận cookie
      await page.reload({ waitUntil: 'networkidle2' });

      // ✅ Check login
      const isLoggedIn = await page.evaluate(() =>
        document.cookie.includes('c_user'),
      );
      console.log('Logged in:', isLoggedIn);
      console.log(proxy);

      // 🚀 VÀO GRAPH API
      await page.goto(
        `https://graph.facebook.com/${pageId}/posts?access_token=EAAGNO4a7r2wBQlzjN0iqpalPlR24SnrdfWZA9aLXmFLoU6B88DNQorrxtvSCxrIkITXhDJIKGpOhoSn89JLKsj9EBQr0cGqUF63hZB0uhaWKAh8CXQiv4BZCrxziptO3ZCbD8QIArKrRGYFyqAnkiSzNcaP4jRnWw8o4XSRfZBcG0DYCmLsZBE5ZBQRjjaLTQZDZD`,
        { waitUntil: 'networkidle2' },
      );

      const result = await page.evaluate(() => document.body.innerText);

      const item = JSON.parse(result)?.data[0];
      const link = {
        postId: item.object_id,
        content: item?.description || item?.message,
        url: item.link,
        pageName: item?.from?.name,
      };
      console.log(link);

      await this.insertLinks([link], userId, groupId);
    } catch (error) {
      this.logger.error(JSON.stringify(error));
    } finally {
      await browser.close();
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
