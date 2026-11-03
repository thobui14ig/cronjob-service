import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { getHttpAgent } from '@common/utils/helper';
import { ProxyType } from '@domain/entities/proxy.entity';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { Injectable, Logger } from '@nestjs/common';
import fetch from 'node-fetch';
import { DataSource } from 'typeorm';

@Injectable()
export class GetInfoLinkUseCase {
  isRunningPage = false;
  private readonly logger = new Logger(GetInfoLinkUseCase.name);

  constructor(
    private connection: DataSource,
    private proxyRepository: ProxyRepository,
  ) {}

  async getInfoPage() {
    if (this.isRunningPage) {
      return;
    }

    this.isRunningPage = true;
    try {
      const pages: { id: number; pageId: string }[] = await this.connection
        .query(`
          SELECT id, page_id AS "pageId"
          FROM page where username is NULL  
        `);

      for (const page of pages) {
        try {
          const proxy = await this.proxyRepository.getRandomProxy(
            ProxyType.GET_CMT,
            LoadResource.PROXY_CMT,
          );

          const response = await fetch(
            `https://www.facebook.com/${page.pageId}`,
            {
              agent: proxy ? getHttpAgent(proxy) : undefined,
              headers: {
                dpr: '2',
                'upgrade-insecure-requests': '1',
                'viewport-width': '760',
              },
              method: 'GET',
            },
          );

          const html = await response.text();
          const username =
            html.match(/"userVanity"\s*:\s*"([^"]+)"/)?.[1] ?? page.pageId;
          console.log('username:', username);

          if (username) {
            await this.connection.query(
              'UPDATE page SET username = $1 WHERE id = $2',
              [username, page.id],
            );
          } else {
          }
        } catch (error) {}
      }
    } finally {
      this.isRunningPage = false;
    }
  }
}
