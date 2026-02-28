import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { AxiosResponse } from 'axios';
import { firstValueFrom } from 'rxjs';
import { IFacebookResponse, IGetInfoLinkResponse } from './get-info-link.i';
import { LinkType } from '@domain/entities/links.entity';
import {
  changeCookiesFb,
  formatCookies,
  getHttpAgent,
} from '@common/utils/helper';
import { TokenStatus } from '@domain/entities/token.entity';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { PageEntity } from '@domain/entities/page.entity';
import { DataSource } from 'typeorm';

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
    const proxy = await this.proxyRepository.getRandomProxy();
    const token = await this.tokenRepository.getTokenGetInfoActiveFromDb();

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

      const headers = {
        authority: 'graph.facebook.com',
        'sec-ch-ua': '" Not A;Brand";v="99", "Chromium";v="99", "Opera";v="85"',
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
      const response: AxiosResponse<IFacebookResponse, any> =
        await firstValueFrom(
          this.httpService.get(
            `https://graph.facebook.com/${postId}?access_token=${tokenValue}`,
            {
              headers,
              httpsAgent,
            },
          ),
        );
      const { name: linkName, id: pageId } = response.data.from || {};
      const {
        id,
        message = null,
        description = null,
        picture = null,
      } = response.data;

      return {
        id,
        linkName,
        linkType: LinkType.PUBLIC, //mạc định sẽ là public
        pageId,
        content: message ?? description,
        picture,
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
      if (error.response?.data?.error?.code === 368) {
        await this.tokenRepository.updateStatusToken(token, TokenStatus.LIMIT);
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
