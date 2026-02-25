import {
  changeCookiesFb,
  formatCookies,
  getHttpAgent,
} from '@common/utils/helper';
import { ProxyEntity } from '@domain/entities/proxy.entity';
import { TokenStatus } from '@domain/entities/token.entity';
import { CookieRepository } from '@infrastructure/repositories/cookie-repository/cookie-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import puppeteer, { Browser } from 'puppeteer';
import { firstValueFrom } from 'rxjs';
import { IAutoCommentParams } from './service.i';

@Injectable()
export class FacebookService {
  private readonly logger = new Logger(FacebookService.name);
  constructor(
    private readonly httpService: HttpService,
    private readonly proxyRepository: ProxyRepository,
    private readonly cookieRepository: CookieRepository,
    private readonly tokenRepository: TokenRepository,
  ) {}

  async getPostIdPublicV1(url: string) {
    try {
      const proxy = await this.proxyRepository.getRandomProxy();
      const httpsAgent = getHttpAgent(proxy);

      const response = await firstValueFrom(
        this.httpService.get(url, {
          headers: {
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9,vi;q=0.8',
            'cache-control': 'max-age=0',
            dpr: '1',
            priority: 'u=0, i',
            'sec-ch-prefers-color-scheme': 'light',
            'sec-ch-ua':
              '"Google Chrome";v="135", "Not-A.Brand";v="8", "Chromium";v="135"',
            'sec-ch-ua-full-version-list':
              '"Google Chrome";v="135.0.7049.116", "Not-A.Brand";v="8.0.0.0", "Chromium";v="135.0.7049.116"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-model': '""',
            'sec-ch-ua-platform': '"Windows"',
            'sec-ch-ua-platform-version': '"10.0.0"',
            'sec-fetch-dest': 'document',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-site': 'same-origin',
            'sec-fetch-user': '?1',
            'upgrade-insecure-requests': '1',
            'viewport-width': '856',
          },
          httpsAgent,
        }),
      );
      const htmlContent = response.data;
      const match = htmlContent.match(/"subscription_target_id":"(.*?)"/);
      if (match && match[1]) {
        const postId = match[1];
        if (postId) {
          return postId;
        }
      }

      const matchV1 = htmlContent.match(/"post_id":"(.*?)"/);

      if (matchV1 && matchV1[1]) {
        const postId = matchV1[1];
        if (postId) {
          return postId;
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  async getPostIdPrivateV1(url: string) {
    try {
      const proxy = await this.proxyRepository.getRandomProxy();
      const httpsAgent = getHttpAgent(proxy);
      const token = await this.tokenRepository.getTokenGetInfoActiveFromDb();
      if (!token) return null;
      const cookies = changeCookiesFb(token.cookie);
      const response = await firstValueFrom(
        this.httpService.get(url, {
          headers: {
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9,vi;q=0.8',
            'cache-control': 'max-age=0',
            dpr: '1',
            priority: 'u=0, i',
            'sec-ch-prefers-color-scheme': 'light',
            'sec-ch-ua':
              '"Google Chrome";v="135", "Not-A.Brand";v="8", "Chromium";v="135"',
            'sec-ch-ua-full-version-list':
              '"Google Chrome";v="135.0.7049.116", "Not-A.Brand";v="8.0.0.0", "Chromium";v="135.0.7049.116"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-model': '""',
            'sec-ch-ua-platform': '"Windows"',
            'sec-ch-ua-platform-version': '"10.0.0"',
            'sec-fetch-dest': 'document',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-site': 'same-origin',
            'sec-fetch-user': '?1',
            'upgrade-insecure-requests': '1',
            'viewport-width': '856',
            cookie: formatCookies(cookies),
          },
          httpsAgent,
        }),
      );
      const htmlContent = response.data;
      const match = htmlContent.match(/"subscription_target_id":"(.*?)"/);
      if (match && match[1]) {
        const postId = match[1];
        if (postId) {
          return postId;
        }
      }

      const matchV1 = htmlContent.match(/"post_id":"(.*?)"/);

      if (matchV1 && matchV1[1]) {
        const postId = matchV1[1];
        if (postId) {
          return postId;
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  async checkProxyBlock(proxy: ProxyEntity) {
    try {
      const httpsAgent = getHttpAgent(proxy);
      const response = await firstValueFrom(
        this.httpService.get('https://www.facebook.com/630629966359111', {
          headers: {
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9,vi;q=0.8',
            'cache-control': 'max-age=0',
            dpr: '1',
            priority: 'u=0, i',
            'sec-ch-prefers-color-scheme': 'light',
            'sec-ch-ua':
              '"Chromium";v="136", "Google Chrome";v="136", "Not.A/Brand";v="99"',
            'sec-ch-ua-full-version-list':
              '"Chromium";v="136.0.7103.93", "Google Chrome";v="136.0.7103.93", "Not.A/Brand";v="99.0.0.0"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-model': '""',
            'sec-ch-ua-platform': '"Windows"',
            'sec-ch-ua-platform-version': '"10.0.0"',
            'sec-fetch-dest': 'document',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-site': 'same-origin',
            'sec-fetch-user': '?1',
            'upgrade-insecure-requests': '1',
            'viewport-width': '856',
          },
          httpsAgent,
        }),
      );
      const htmlContent = response.data;
      const isBlockProxy = (htmlContent as string).includes(
        'Temporarily Blocked',
      );

      if (isBlockProxy) {
        return true;
      }

      const isCookieDie = (htmlContent as string).includes(
        'You must log in to continue',
      );
      if (isCookieDie) {
        return true;
      }

      return false;
    } catch (error) {
      if (
        (error?.response?.data?.error?.message as string)?.includes(
          'Client network socket disconnected before secure TLS connection was established',
        )
      ) {
        await this.proxyRepository.updateProxyDie(proxy);
      }
      return false;
    }
  }

  async getUuidUserPublic(uuid: string): Promise<string | null> {
    try {
      const proxy = await this.proxyRepository.getRandomProxy();
      if (!proxy) {
        return null;
      }
      const httpsAgent = getHttpAgent(proxy);

      const body = {
        route_urls: [`/${uuid}#`],
        routing_namespace: 'fb_comet',
        __aaid: '0',
        __user: '0',
        __a: '1',
        __req: '1',
        __hs: '20247.HYP:comet_loggedout_pkg.2.1...0',
        dpr: '1',
        __ccg: 'EXCELLENT',
        __rev: '1023615769',
        __s: 'vkzw6j:t5vod4:xvht69',
        __hsi: '7513515771275994993',
        __dyn:
          '7xe6E5q5U5ObwKBAg5S1Dxu13w8CewpUco38w4BwUx609vCwjE1EE2Cw8G1Dw5Zx62G3i0Bo2ygao1aU2swlo6qU2zxe2GewbS2S1uw8W5U4q09yyES0gq0Lo6-3u360hq1Iwqo4q1-w8eEb8uwm85K0UE62',
        __csr:
          'hQy2kBln8DN5q-QxzpaEOqF7lqhHOFFbFaKbpGBHgx2ZKjGaGSHAxGuWKWQZBGcAyo-ECKEWiElK8gyV4K2eUKEF6yUSum8xh4G5K4K4FEKUKq3auGAKezESfwzG5FoKl2o0Ge1sw62w22E0tCw158U0iSw7nwqUG4k0-U0qaw2lXU1980nMw1WW0HoKaT_U07d2aw1hl09d00whWg1Cz1K07u8pxLg2oqxx3oIbS0chEw790Qwtkeoa61w8ubgSaw9_weW2W0o-1SgCaxe0x5wcu1cw4yK18wd-3O0B80wO4EW0SE7x0iEownU2CwhOw7pyk0ntw6dyAd607Gammh4lz41Vg4Ro2nwtE2mwcO3S0BtaL50horwJw7HUK5E2Pw8K1Bg26zXyWoO2y0wjabzoG5636361BCxVebxRia1-wlU-czpDxS9lw_DAwzzU3Zw5YAwyg1481uEqo5aa82O6o20zo0Sra0wE7e2z59beA8ixr4i9iqwRN27zhwCmag2yx-1BEg2O2S0LU2awpqoGha680q3wge02-Fw4Fw6iw7Dw4-w3DA0-8C5EW0ZU1Co0ZAUiwPgdgSdIg0sy08Awqo7S8BwEogyE0La10w2vU2Tw8t2oG8U4u1gwi8eE13EV5zE0Fe11zoy7y0rElG',
        __hsdp:
          'g-khhLnQAJpnbPlLmRCO4ycl4j6kg1YAK3JoC0CVe2i5nhfiDzmhli81zwgU2foJ08i8BxMg487m0I81kU4sK1UwkU5y0zo2ow2OUy48Gexu2OazE5G6E29wloG1ewbK2q6VU5e9w8Odw4tw22Ud81382aw6Yw69wfS0iW1hwJw',
        __hblp:
          '08m0ZBwe-3S0ji0BF82Mw2OU5e1ow4Czo0HS0pa1lwmoty82kwCw5kwem0pq1QwQw4cwEx-11yE5y0ly2O0lO0_o5K8xK1mwyyUfEeF8a8',
        __comet_req: '15',
        lsd: 'AVrJ1BmH9yA',
        jazoest: '2878',
        __spin_r: '1023615769',
        __spin_b: 'trunk',
        __spin_t: '1749376713',
        __crn: 'comet.fbweb.CometProfileLoggedOutRoute',
      };

      const dataUser = await firstValueFrom(
        this.httpService.post(
          `https://www.facebook.com/ajax/bulk-route-definitions`,
          body,
          {
            headers: {
              accept: '*/*',
              'accept-language': 'en-US,en;q=0.9,vi;q=0.8',
              'content-type': 'application/x-www-form-urlencoded',
              priority: 'u=1, i',
              'sec-ch-prefers-color-scheme': 'light',
              'sec-ch-ua':
                '"Google Chrome";v="137", "Chromium";v="137", "Not/A)Brand";v="24"',
              'sec-ch-ua-full-version-list':
                '"Google Chrome";v="137.0.7151.69", "Chromium";v="137.0.7151.69", "Not/A)Brand";v="24.0.0.0"',
              'sec-ch-ua-mobile': '?0',
              'sec-ch-ua-model': '""',
              'sec-ch-ua-platform': '"Windows"',
              'sec-ch-ua-platform-version': '"10.0.0"',
              'sec-fetch-dest': 'empty',
              'sec-fetch-mode': 'cors',
              'sec-fetch-site': 'same-origin',
              'x-asbd-id': '359341',
              'x-fb-lsd': 'AVrJ1BmH9yA',
              cookie:
                'sb=IpN2Z63pdgaswLIv6HwTPQe2; ps_l=1; ps_n=1; vpd=v1%3B896x414x2; wl_cbv=v2%3Bclient_version%3A2822%3Btimestamp%3A1748091649; datr=VbQ5aIRhuL3sZgH-YD17GNjn; fr=1fU7tlraJOkrkkxGS.AWdcfYwFDjzjtHDJUoFllEYMCT45XF8X4claPcBn4fPHdvkD0pc.BoRU87..AAA.0.0.BoRVl3.AWd7KNpHjNjmhC8kLOg1f70hmRY; wd=1057x953',
              'Referrer-Policy': 'origin-when-cross-origin',
            },
            httpsAgent,
          },
        ),
      );
      const html = dataUser.data;

      const match = html.match(/"userID"\s*:\s*"(\d+)"/);
      if (match) {
        const userID = match[1];
        return userID;
      }

      return null;
    } catch (error) {
      console.log('🚀 ~ getUuidPublic ~ error:', error?.message);
      return null;
    }
  }

  async getUuidUserToken(uuid: string): Promise<string | null> {
    const proxy = await this.proxyRepository.getRandomProxy();
    const token = await this.tokenRepository.getTokenGetInfoActiveFromDb();
    if (!proxy || !token) {
      return null;
    }
    const httpsAgent = getHttpAgent(proxy);
    const params = {
      access_token: token.tokenValue,
    };
    const cookies = changeCookiesFb(token.cookie);

    try {
      const response = await firstValueFrom(
        this.httpService.get(`https://graph.facebook.com/${uuid}`, {
          httpsAgent,
          params,
          headers: {
            cookie: formatCookies(cookies),
          },
        }),
      );
      if (response.data.id) {
        return response.data.id;
      }

      return null;
    } catch (error) {
      this.logger.error({
        message: 'Lấy uid user lỗi',
        response: error.response?.data,
      });
      if (error.response?.data?.error?.code === 190) {
        //check point
        await this.tokenRepository.updateStatusToken(token, TokenStatus.DIE);
      }
      if (
        (error?.message as string)?.includes('connect ECONNREFUSED') ||
        error?.status === 407 ||
        (error?.message as string)?.includes('connect EHOSTUNREACH') ||
        (error?.message as string)?.includes(
          'Proxy connection ended before receiving CONNECT',
        )
      ) {
        await this.proxyRepository.updateProxyDie(proxy);
      }

      if (error?.response?.status == 400) {
        if (error.response?.data?.error?.code === 368) {
          await this.tokenRepository.updateStatusToken(
            token,
            TokenStatus.LIMIT,
          );
        }
        if (error.response?.data?.error?.code === 190) {
          await this.tokenRepository.updateStatusToken(token, TokenStatus.DIE);
        }

        if (error.response?.data?.error?.code === 10) {
          await this.tokenRepository.updateStatusToken(token, TokenStatus.DIE);
        }
      }
      return null;
    }
  }

  private parseCookieString(cookieStr: string) {
    return cookieStr
      .split(';')
      .map((c) => {
        const [name, ...rest] = c.trim().split('=');
        return {
          name,
          value: rest.join('='),
          domain: '.facebook.com',
          path: '/',
        };
      })
      .filter((c) => c.name && c.value);
  }

  async autoComment(params: IAutoCommentParams): Promise<boolean> {
    const { cookie, postUrl } = params;

    let browser: Browser | null = null;

    try {
      browser = await puppeteer.launch({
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
      await page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      );
      await page.bringToFront();

      // 1️⃣ Vào Facebook
      // await page.goto('https://www.facebook.com', {
      //   waitUntil: 'networkidle2',
      // });

      await page.goto(postUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });

      // 2️⃣ Set cookie
      const cookies = this.parseCookieString(cookie);
      await page.setCookie(...cookies);

      // 3️⃣ Reload cho cookie có hiệu lực
      await page.reload({ waitUntil: 'networkidle2' });

      // 4️⃣ Mở link bài viết
      await page.goto(postUrl, { waitUntil: 'networkidle2' });

      await new Promise((resolve) => setTimeout(resolve, 5000));
      this.logger.log(`✅ Đã vào bài ${postUrl} viết bằng cookie`);

      // 5️⃣ Scroll để hiện comment box
      await page.evaluate(() => {
        window.scrollBy(0, window.innerHeight);
      });
      await new Promise((resolve) => setTimeout(resolve, 1200));

      // 6️⃣ Selector textbox (class + notranslate)
      const selector = 'div.xzsf02u.x1a2a7pz.x1n2onr6.x14wi4xw.notranslate';

      await page.waitForSelector(selector, { timeout: 20000 });
      await page.click(selector);

      // 7️⃣ Force focus (bắt buộc với Lexical editor)
      await page.evaluate((selector) => {
        const el = document.querySelector(selector) as HTMLElement;
        if (el) {
          el.focus();
          el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
          el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        }
      }, selector);

      await new Promise((resolve) => setTimeout(resolve, 300));
      const lines = [
        `${new Date().toDateString()}`,
        'Chạy Ads phải biết tool này để lấy đúng tệp khách hàng, tool bên mình có thể: ',
        '- Lấy comment bài viết realtime',
        '- Lấy comment livestream realtime',
        '- Lấy comment tiktok realtime',
        '- Đặc biệt: Lấy được cả comment ẩn, SDT user, xuất ra excel',
        'Phục vụ cho người cần lấy tệp khách hàng chạy ADS, quản lý fanpage.',
        'Website: https://thotool.com',
        'zl: 0898456907',
      ];

      // 8️⃣ Gõ nội dung
      for (const line of lines) {
        await page.keyboard.type(line, { delay: 80 });
        await page.keyboard.down('Shift');
        await page.keyboard.press('Enter');
        await page.keyboard.up('Shift');
      }
      await page.keyboard.press('Enter');

      this.logger.log('✅ Comment thành công');
      return true;
    } catch (error) {
      this.logger.error('❌ Comment Facebook thất bại', postUrl, error);
      throw new Error('❌ Comment Facebook thất bại');
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }
}
