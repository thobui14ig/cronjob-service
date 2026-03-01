import { AutoGetProfileUrlUseCase } from '@application/auto-get-profile-url/auto-get-profile-url-usecase';
import { LinkType } from '@domain/entities/links.entity';
import { FacebookService } from '@infrastructure/services/facebook-service';
import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';

@Injectable()
export class GetInfoUrlFromApiUseCase {
  private readonly logger = new Logger(GetInfoUrlFromApiUseCase.name);

  constructor(
    private readonly autoGetProfileUrlUseCase: AutoGetProfileUrlUseCase,
    private readonly facebookService: FacebookService,
  ) {}

  async execute(url: string) {
    const { type, name, postId, pageId, content } =
      (await this.autoGetProfileUrlUseCase.resolveProfile(url)) || ({} as any);
    if (type === LinkType.UNDEFINED) {
      throw new HttpException(
        `Link không hợp lệ hoặc server lỗi.`,
        HttpStatus.BAD_REQUEST,
      );
    }
    const postIdV1 =
      type === LinkType.PUBLIC
        ? await this.facebookService.getPostIdPublicV1(url)
        : // : await this.facebookService.getPostIdPrivateV1(url);
          null;
    return { type, name, postId, pageId, content, postIdV1 };
  }
}
