import { LinkType } from '@domain/entities/links.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { FacebookService } from '@infrastructure/services/facebook-service';
import { Injectable } from '@nestjs/common';

@Injectable()
export class UpdatePostIdV1UseCase {
  isRunning = false;
  constructor(
    private facebookService: FacebookService,
    private linkRepository: LinkRepository,
  ) {}

  async execute(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const links = await this.linkRepository.getAllLinkCrawlPostIdV1Null();
      if (!links.length) {
        this.isRunning = false;
        return;
      }

      for (const link of links) {
        await this.processLink(link);
      }
    } catch (error) {
      console.error('[CrawlPostIdV1UseCase] execute error', error);
    } finally {
      this.isRunning = false;
    }
  }

  private async processLink(link: any): Promise<void> {
    try {
      const postIdV1 = await this.fetchPostIdV1(link);
      if (!postIdV1) return;

      await this.linkRepository.update(link.id, {
        postIdV1,
      });
    } catch (error) {
      console.error(
        `[CrawlPostIdV1UseCase] processLink error (linkId=${link.id})`,
        error,
      );
    }
  }

  private fetchPostIdV1(link: any): Promise<string | null> {
    switch (link.type) {
      case LinkType.PUBLIC:
        return this.facebookService.getPostIdPublicV1(link.linkUrl);

      // case LinkType.PRIVATE:
      //   return this.facebookService.getPostIdPrivateV1(link.linkUrl);

      default:
        return Promise.resolve(null);
    }
  }
}
