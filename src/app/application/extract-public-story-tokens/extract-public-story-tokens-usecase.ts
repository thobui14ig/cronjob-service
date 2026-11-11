import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { getHttpAgent } from '@common/utils/helper';
import { EPlatform } from '@domain/entities/links.entity';
import { ProxyType } from '@domain/entities/proxy.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { Injectable, Logger } from '@nestjs/common';
import fetch from 'node-fetch';

@Injectable()
export class ExtractPublicStoryTokensUseCase {
  private readonly logger = new Logger(ExtractPublicStoryTokensUseCase.name);
  private isRunning = false;
  private readonly maxRetries = 3;
  private readonly batchSize = 1;

  constructor(
    private readonly linkRepository: LinkRepository,
    private readonly proxyRepository: ProxyRepository,
  ) {}

  async execute() {
    if (this.isRunning) return;

    this.isRunning = true;
    try {
      const links = await this.linkRepository.getAllPublicFacebookLinks();
      console.log(`Found ${links.length} public Facebook links to process.`);
      for (let index = 0; index < links.length; index += this.batchSize) {
        const batch = links.slice(index, index + this.batchSize);
        await Promise.all(
          batch.map(async (link) => {
            const { linkUrl, platform } = link;
            if (
              platform !== EPlatform.FACEBOOK ||
              !this.isFacebookUrl(linkUrl)
            ) {
              this.logger.warn(`Skipping unsupported public link: ${linkUrl}`);
              return;
            }

            await this.extractStoryTokens(link.id, linkUrl);
          }),
        );
      }
    } finally {
      this.isRunning = false;
    }
  }

  private isFacebookUrl(linkUrl: string) {
    try {
      const url = new URL(linkUrl);
      return (
        url.protocol === 'https:' &&
        (url.hostname === 'facebook.com' ||
          url.hostname.endsWith('.facebook.com') ||
          url.hostname === 'fb.watch')
      );
    } catch {
      return false;
    }
  }

  private async extractStoryTokens(linkId: number, linkUrl: string) {
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const proxy = await this.proxyRepository.getRandomProxy(
          ProxyType.GET_CMT,
          LoadResource.PROXY_CMT,
        );
        const response = await fetch(linkUrl, {
          agent: proxy ? getHttpAgent(proxy) : undefined,
          // size: 10 * 1024 * 1024,
          // timeout: 15000,
        });

        const html = await response.text();
        const storyTokens = [
          ...new Set(
            Array.from(
              html.matchAll(/"story_token"\s*:\s*"(pfbid[a-zA-Z0-9]+)"/g),
              (match) => match[1],
            ),
          ),
        ];

        const storyToken = storyTokens[0];
        await this.linkRepository.update(linkId, {
          process: true,
          ...(storyToken ? { storyToken } : {}),
        });
        if (storyToken) {
          this.logger.log(JSON.stringify({ linkUrl, storyToken }));
        }
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (attempt === this.maxRetries) {
          this.logger.error(
            `Failed to extract story_token from ${linkUrl} after ${this.maxRetries} retries: ${message}`,
          );
          return;
        }
        this.logger.warn(
          `Retrying story_token extraction for ${linkUrl} (${attempt + 1}/${this.maxRetries}): ${message}`,
        );
      }
    }
  }
}
