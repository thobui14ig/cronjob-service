import { delay } from '@common/utils/helper';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import puppeteer from 'puppeteer';
import { DataSource } from 'typeorm';

@Injectable()
export class AutoCrawlMemberGroupUseCase {
  accountInfoCache = null;
  isRuning = false;
  constructor(
    private proxyRepository: ProxyRepository,
    private connection: DataSource,
    private httpService: HttpService,
  ) {}

  // @Cron(CronExpression.EVERY_10_SECONDS)
  async execute() {
    if (this.isRuning) return;
    this.isRuning = true;

    try {
      const pagesExecute = this.getRecordsExecute();

      for (const page of pagesExecute) {
        try {
          await this.run(page);
        } catch (error) {
          console.log(error);
          await this.updateError(page.id, error.message);
        } finally {
          console.log('xonggggggggggggg');
          await delay(10000);
        }
      }
    } catch (error) {
    } finally {
      this.isRuning = false;
    }
  }

  async run(pageFb) {
    const browser = await puppeteer.launch({
      headless: true,
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-zygote',
        '--single-process',
      ],
    });

    const page = await browser.newPage();

    await page.setCookie(
      {
        name: 'sb',
        value: 's99Qab9MKEYpU6mACBnWxl25',
        domain: '.facebook.com',
        path: '/',
      },
      {
        name: 'ps_l',
        value: '1',
        domain: '.facebook.com',
        path: '/',
      },
      {
        name: 'ps_n',
        value: '1',
        domain: '.facebook.com',
        path: '/',
      },
      {
        name: 'pas',
        value: '61586861332974%3AjqfZIaUUhP%2C100051999244276%3AdM7aobL2qW',
        domain: '.facebook.com',
        path: '/',
      },
      {
        name: 'datr',
        value: '_V-taTCryfUNiimq-bvEfjlN',
        domain: '.facebook.com',
        path: '/',
      },
      {
        name: 'c_user',
        value: '100012345991862',
        domain: '.facebook.com',
        path: '/',
      },
      {
        name: 'fr',
        value:
          '1GTjoHzATE7UpuFB1.AWcMhlIiu9BIJiD6Y-1rRLuh_fGO5tKzGzRGhd7fWVbbfcMDgS4.Bp8Oqg..AAA.0.0.Bp8Oqg.AWdUGua4Iw_hpvd9XMyRC9qpy9k',
        domain: '.facebook.com',
        path: '/',
      },
      {
        name: 'xs',
        value:
          '39:JZoZtzG-f4PPoQ:2:1777396380:-1:-1::AcxcWri_5CWb_hRXinysspzmsyvVZT8OfeHaLK5iMg',
        domain: '.facebook.com',
        path: '/',
      },
      {
        name: 'presence',
        value:
          'C%7B%22t3%22%3A%5B%5D%2C%22utc3%22%3A1777396386054%2C%22v%22%3A1%7D',
        domain: '.facebook.com',
        path: '/',
      },
      {
        name: 'wd',
        value: '1440x900',
        domain: '.facebook.com',
        path: '/',
      },
    );

    await page.goto('https://www.facebook.com/', {
      waitUntil: 'domcontentloaded',
    });

    // 👉 trạng thái
    let lastApiTime = Date.now();
    let noApiCount = 0;

    // 👉 listen response
    page.on('response', async (response) => {
      try {
        const url = response.url();

        if (!url.includes('/api/graphql/')) return;

        // ✅ có API → reset
        lastApiTime = Date.now();

        const res = await response.json();

        const users = res?.data?.node?.new_members?.edges;

        if (users?.length) {
          const members = users.map((item) => ({
            uid: item?.node?.id,
            name: item?.node?.name,
            pageId: pageFb.id,
          }));

          console.log('👤', members.length);
          await this.insertPageFollower(members);
        }
      } catch (e) {}
    });

    await page.goto(`https://www.facebook.com/groups/895042912225491/members`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });

    while (true) {
      await page.evaluate(() => {
        window.scrollBy(0, window.innerHeight * 3);
      });

      console.log('⬇️ Scrolled');

      const delay = 8000 + Math.random() * 4000;
      await new Promise((resolve) => setTimeout(resolve, delay));

      // 👉 check có API không
      const now = Date.now();

      if (now - lastApiTime > 15000) {
        noApiCount++;
        console.log(`⚠️ No API lần ${noApiCount}`);
      } else {
        noApiCount = 0;
      }

      // 👉 nếu 3 lần liên tiếp không có API → dừng
      if (noApiCount >= 3) {
        console.log('🛑 Dừng vì không còn data');
        await this.updateStatus(pageFb.id);
        break;
      }
    }

    await browser.close();
  }

  async insertPageFollower(records: any[]) {
    try {
      return await this.connection.query(
        `
        INSERT INTO page_followers (page_id, user_uid, name)
        SELECT x."pageId", x.uid, x.name
        FROM json_to_recordset($1::json)
        AS x("pageId" INT, "uid" VARCHAR, "name" VARCHAR)
        ON CONFLICT (page_id, user_uid) DO NOTHING; 
    `,
        [JSON.stringify(records)],
      );
    } catch (error) {
      console.log(error);
    }
  }

  getRecordsExecute() {
    return [
      {
        id: 3,
        name: 'A',
        pageId: '895042912225491',
        status: 'pending',
      },
    ];
  }

  updateStatus(pageId: number) {
    return this.connection.query(`
        update page_follow_jobs set status='success' where id=${pageId}
    `);
  }

  updateError(pageId: number, message: string) {
    return this.connection.query(`
        update page_follow_jobs set status='failed', note='$${message}' where id=${pageId}
    `);
  }
}
