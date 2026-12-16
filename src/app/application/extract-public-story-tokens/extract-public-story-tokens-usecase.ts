import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { getHttpAgent } from '@common/utils/helper';
import { EPlatform, LinkType } from '@domain/entities/links.entity';
import { ProxyType } from '@domain/entities/proxy.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { Injectable, Logger } from '@nestjs/common';
import { writeFile } from 'fs/promises';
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

            let storyToken: string | undefined;
            try {
              storyToken = await this.extractStoryTokens(linkUrl);
            } catch {
              return;
            }
            await this.updateStoryToken(link.id, storyToken);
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

  async extractStoryTokens(linkUrl: string): Promise<string | undefined> {
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const proxy = await this.proxyRepository.getRandomProxy(
          ProxyType.GET_PAGE,
          LoadResource.PROXY_PAGE,
        );
        const response = await fetch(linkUrl, {
          agent: proxy ? getHttpAgent(proxy) : undefined,
          headers: {
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9',
            'cache-control': 'max-age=0',
            dpr: '2',
            priority: 'u=0, i',
            'upgrade-insecure-requests': '1',
            'viewport-width': '760',
            cookie:
              'datr=bPTzavsko7RClAR6IBNFLG0P; sb=bPTzahqC5zuyGoW-61WxYTfB; wd=760x812',
          },
          body: null,
          method: 'GET',
        });

        const html = await response.text();
        // await writeFile('a.json', JSON.stringify({ html }, null, 2), 'utf8');
        const storyToken = await this.getStoryTokenFromHtml(html);
        console.log(`Extracted story_token from ${linkUrl}: ${storyToken}`);
        if (storyToken) {
          this.logger.log(JSON.stringify({ linkUrl, storyToken }));
          return storyToken;
        }

        if (attempt === this.maxRetries) {
          this.logger.warn(
            `No story_token found in ${linkUrl} after ${this.maxRetries} retries.`,
          );
          return;
        }
        this.logger.warn(
          `Retrying story_token extraction for ${linkUrl} (${attempt + 1}/${this.maxRetries}): no story_token found`,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (attempt === this.maxRetries) {
          this.logger.error(
            `Failed to extract story_token from ${linkUrl} after ${this.maxRetries} retries: ${message}`,
          );
          throw error;
        }
        this.logger.warn(
          `Retrying story_token extraction for ${linkUrl} (${attempt + 1}/${this.maxRetries}): ${message}`,
        );
      } finally {
        await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1 second before retrying
      }
    }
  }

  private async getStoryTokenFromHtml(
    html: string,
  ): Promise<string | undefined> {
    const encodedStoryToken =
      html.match(/"parent_feedback"\s*:\s*\{\s*"id"\s*:\s*"([^"]+)"/)?.[1] ??
      html.match(
        /"feedback"\s*:\s*\{\s*"associated_group"\s*:\s*null\s*,\s*"id"\s*:\s*"([^"]+)"/,
      )?.[1] ??
      html.match(
        /"if_viewer_can_see_standards_in_comments_banner"\s*:\s*\{\s*"id"\s*:\s*"([^"]+)"/,
      )?.[1];
    if (!encodedStoryToken) return undefined;

    const decodedStoryToken = Buffer.from(encodedStoryToken, 'base64').toString(
      'utf8',
    );
    const feedbackPrefix = 'feedback:';
    return decodedStoryToken.startsWith(feedbackPrefix)
      ? decodedStoryToken.slice(feedbackPrefix.length)
      : undefined;
  }

  private async updateStoryToken(
    linkId: number,
    storyToken: string | undefined,
  ) {
    if (storyToken) {
      await this.linkRepository.update(linkId, {
        postId: storyToken,
        postIdV1: storyToken,
      });
    } else {
      await this.linkRepository.update(linkId, {
        type: LinkType.DIE,
      });
    }
  }
}
