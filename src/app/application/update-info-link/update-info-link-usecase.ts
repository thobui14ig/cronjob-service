import { GetInfoLinkUseCase } from '@application/get-info-link/get-info-link';
import { delay } from '@common/utils/helper';
import { LinkType } from '@domain/entities/links.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { FacebookService } from '@infrastructure/services/facebook-service';
import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class UpdateInfoLinkUseCase {
  isRunning = false;
  private readonly logger = new Logger(UpdateInfoLinkUseCase.name);
  constructor(
    private facebookService: FacebookService,
    private linkRepository: LinkRepository,
    private getInfoLinkUseCase: GetInfoLinkUseCase,
  ) {}

  async execute() {
    if (this.isRunning) return;
    this.isRunning = true;
    const links = await this.linkRepository.getAllLinkUpdateInfo();

    if (!links.length) {
      this.isRunning = false;
      return;
    }

    try {
      for (const link of links) {
        try {
          const info = await this.getInfoLinkUseCase.getInfoLink(link.postId);
          if (info) {
            const input: any = {
              id: link.id,
              content: info.content,
              linkName: info.linkName,
              thumbnail: info.picture,
            };

            if (info.linkType === LinkType.DIE) {
              // input.type = info.linkType;
              continue;
            }
            console.log(input);
            await this.linkRepository.save(input);
            delay(10000);
          }
        } catch (error) {}
      }
    } catch (error) {
    } finally {
      this.isRunning = false;
    }
  }
}
