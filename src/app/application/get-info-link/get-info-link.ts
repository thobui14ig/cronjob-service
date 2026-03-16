import {
  changeCookiesFb,
  formatCookies,
  getHttpAgent,
} from '@common/utils/helper';
import { LinkType } from '@domain/entities/links.entity';
import { PageEntity } from '@domain/entities/page.entity';
import { TokenEntity, TokenStatus } from '@domain/entities/token.entity';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import fetch from 'node-fetch';
import { firstValueFrom } from 'rxjs';
import { DataSource } from 'typeorm';
import { IGetInfoLinkResponse } from './get-info-link.i';

@Injectable()
export class GetInfoLinkUseCase {
  isRunningPage = false;
  private readonly logger = new Logger(GetInfoLinkUseCase.name);

  constructor(
    private readonly httpService: HttpService,
    private tokenRepository: TokenRepository,
    private proxyRepository: ProxyRepository,
    private connection: DataSource,
  ) {}

  async getInfoLink(postId: string): Promise<IGetInfoLinkResponse> | null {
    let token = null;
    const proxy = await this.proxyRepository.getRandomProxy();
    const newToken = await this.tokenRepository.getTokenGetInfoActiveFromDb();

    if (!newToken) {
      token = {
        id: 0,
        tokenValue:
          'EAAGNO4a7r2wBQ4cEnoOvugllaNkoM66YyWTw3t49HuPpuxHRaFneAH3acbBGZBs1zRY577XtDoujkPhzaVjLZB9lDw1z9JHxZCWtUjcQxZC6TcJY7yNg6Hwog4ekrzO5VSQ5e5ygLPQTqchr51v0ZAOkw3eZAdiQW9dpkDPsWOFTNZAasa3FA02RTqi34qjMBfcMAZDZD',
        tokenValueV1:
          'EAAGNO4a7r2wBQ4cEnoOvugllaNkoM66YyWTw3t49HuPpuxHRaFneAH3acbBGZBs1zRY577XtDoujkPhzaVjLZB9lDw1z9JHxZCWtUjcQxZC6TcJY7yNg6Hwog4ekrzO5VSQ5e5ygLPQTqchr51v0ZAOkw3eZAdiQW9dpkDPsWOFTNZAasa3FA02RTqi34qjMBfcMAZDZD',
        cookie:
          'sb=s99Qab9MKEYpU6mACBnWxl25;ps_l=1;ps_n=1;vpd=v1%3B844x390x3;pas=61586861332974%3AjqfZIaUUhP%2C100051999244276%3AdM7aobL2qW;wl_cbv=v2%3Bclient_version%3A3097%3Btimestamp%3A1771943004;datr=_V-taTCryfUNiimq-bvEfjlN;locale=vi_VN;rd_challenge=Q_6hBQM5SYYGfem0hKtQLBurHr1LSq0PHcmUOl2O5khu5-IdzXmi86gJ9PeVc3GenyrUvLWcXyG2-GiG70Yk6cMeoiZ1WSjTf-k8pzKCZCrfAgJNSWgJ_PzjZiMoMQ;c_user=100012345991862;fr=1PifiN0RFhWYXiqCt.AWexDQ6L5aDHHDoFm1wey0Gnz85Wway-fi1-RnRgPAfTrEztgww.BptjB-..AAA.0.0.BptjB-.AWdVnzNEVKTBJ7itNt6KPOpDbK8;xs=14%3AtplYQaEsDepBVA%3A2%3A1773547642%3A-1%3A-1%3A%3AAczFZhHvRrdDFNN12c2g775UUbNNq4MzG9QR2kOQnw;presence=C%7B%22t3%22%3A%5B%5D%2C%22utc3%22%3A1773547646802%2C%22v%22%3A1%7D;wd=1440x900;',
      } as TokenEntity;
    } else {
      token = newToken;
    }
    if (!proxy || !token) {
      this.logger.debug({
        message: 'Không còn proxy hoặc token',
      });
      return {
        linkType: LinkType.UNDEFINED,
      };
    }

    try {
      const httpsAgent = getHttpAgent(proxy);
      const tokenValue = token.tokenValue;
      const cookies = changeCookiesFb(token.cookie);

      const response = await fetch(
        `https://graph.facebook.com/${postId}?access_token=${tokenValue}`,
        {
          // agent: httpsAgent,
          headers: {
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9',
            'cache-control': 'max-age=0',
            priority: 'u=0, i',
            'sec-ch-ua':
              '"Not:A-Brand";v="99", "Google Chrome";v="145", "Chromium";v="145"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-platform': '"macOS"',
            'sec-fetch-dest': 'document',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-site': 'none',
            'sec-fetch-user': '?1',
            'upgrade-insecure-requests': '1',
            cookie: formatCookies(cookies),
          },
          body: null,
          method: 'GET',
        },
      );
      const result = await response.json();
      const { name: linkName, id: pageId } = result.from || {};
      const { id, message = null, description = null, picture = null } = result;

      if (result?.error) {
        if (
          result?.error?.code === 100 &&
          (result.error?.message as string)?.includes(
            'Unsupported get request. Object with ID',
          )
        ) {
          return {
            linkType: LinkType.DIE,
          };
        }
        if (
          result?.error?.code === 10 ||
          result?.error?.code === 3 ||
          result?.error?.code === 100
        ) {
          return {
            linkType: LinkType.DIE,
          };
        }

        if (result?.error?.code === 190) {
          //check point
          await this.tokenRepository.updateStatusToken(token, TokenStatus.DIE);
        }

        if (
          (result?.error?.error?.message as string)?.includes(
            'Client network socket disconnected before secure TLS connection was established',
          )
        ) {
          await this.proxyRepository.updateProxyDie(proxy);
        }
        return {
          linkType: LinkType.UNDEFINED,
        };
      }

      return {
        id,
        linkName,
        linkType: LinkType.PUBLIC, //mạc định sẽ là public
        pageId,
        content: message ?? description ?? undefined,
        picture: picture ?? undefined,
      };
    } catch (error) {
      this.logger.error({
        postId,
        message: error.message,
        response: error.response?.data,
      });
      if (
        error.response?.data?.error?.code === 100 &&
        (error?.response?.data?.error?.message as string)?.includes(
          'Unsupported get request. Object with ID',
        )
      ) {
        return {
          linkType: LinkType.DIE,
        };
      }
      if (
        error.response?.data?.error?.code === 10 ||
        error.response?.data?.error?.code === 3 ||
        error.response?.data?.error?.code === 100
      ) {
        return {
          linkType: LinkType.DIE,
        };
      }

      if (error.response?.data?.error?.code === 190) {
        //check point
        await this.tokenRepository.updateStatusToken(token, TokenStatus.DIE);
      }

      if (
        (error?.response?.data?.error?.message as string)?.includes(
          'Client network socket disconnected before secure TLS connection was established',
        )
      ) {
        await this.proxyRepository.updateProxyDie(proxy);
      }
      return {
        linkType: LinkType.UNDEFINED,
      };
    }
  }

  async getInfoPage() {
    if (this.isRunningPage) {
      return;
    }

    this.isRunningPage = true;
    const pages: PageEntity[] = await this.connection.query(`
     select id, page_id as "pageId" from page where username is NULL  
    `);

    console.log(pages);
    try {
      for (const page of pages) {
        try {
          const proxy = await this.proxyRepository.getRandomProxy();
          const token =
            await this.tokenRepository.getTokenGetInfoActiveFromDb();

          if (!proxy || !token) {
            this.logger.debug({
              message: 'Không còn proxy hoặc token',
            });

            this.isRunningPage = false;
            return;
          }
          const httpsAgent = getHttpAgent(proxy);
          const tokenValue = token.tokenValue;
          const cookies = changeCookiesFb(token.cookie);

          const headers = {
            authority: 'graph.facebook.com',
            'sec-ch-ua':
              '" Not A;Brand";v="99", "Chromium";v="99", "Opera";v="85"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-platform': '"Windows"',
            'upgrade-insecure-requests': '1',
            'user-agent':
              'Mozilla/5.0 (Windows NT 6.1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0.4430.212 Safari/537.36',
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
            'sec-fetch-site': 'none',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-user': '?1',
            'sec-fetch-dest': 'document',
            'accept-language': 'en-US,en;q=0.9,vi;q=0.8',
            cookie: formatCookies(cookies),
          };
          const response = await firstValueFrom(
            this.httpService.get(
              `https://graph.facebook.com/${page.pageId}?access_token=${tokenValue}`,
              {
                headers,
                httpsAgent,
              },
            ),
          );
          const username = response.data?.username ?? page.pageId;

          await this.connection.query(`
            update page set username = '${username}' where id = ${page.id}
          `);
        } catch (error) {
          console.log(error);
        }
      }
    } catch (error) {
    } finally {
      this.isRunningPage = false;
    }
  }
}
