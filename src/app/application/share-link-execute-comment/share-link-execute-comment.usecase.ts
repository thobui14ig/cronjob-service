import { EPlatform } from '@domain/entities/links.entity';
import { RedisService } from '@infrastructure/redis/redis.service';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { VpsRepository } from '@infrastructure/repositories/vps-repository/vps-repository';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ShareLinkExecuteCommentUseCase {
  constructor(
    private readonly linkRepository: LinkRepository,
    private readonly vpsRepository: VpsRepository,
    private readonly redisService: RedisService,
  ) {}

  async executeFacebook() {
    const linkVps = {};
    const vpsLive = await this.vpsRepository.getVpsLive();

    const postsStarted = await this.linkRepository.getPostStarted(
      EPlatform.FACEBOOK,
    );
    console.log(postsStarted.length);
    if (!postsStarted?.length) {
      for (const vps of vpsLive) {
        linkVps[vps.port] = [];
      }

      return await this.redisService.setJson(
        'share-link:execute-comment',
        linkVps,
      );
    }

    const chunkSize = Math.ceil(postsStarted.length / vpsLive.length);
    let stt = 0;
    for (let i = 0; i < postsStarted.length; i += chunkSize) {
      const chunk = postsStarted.slice(i, i + chunkSize);
      // const linkIds = chunk.map((item) => item.id);
      const vps = vpsLive[stt];
      linkVps[vps.port] = chunk;
      stt = stt + 1;
    }

    return await this.redisService.setJson(
      'share-link:execute-comment',
      linkVps,
    );
  }

  async executeTiktok() {
    const postsStarted = await this.linkRepository.getPostStarted(
      EPlatform.TIKTOK,
    );
    console.log(postsStarted.length);
    if (!postsStarted?.length) {
      return await this.redisService.setJson(
        'share-link-tiktok:execute-comment',
        [],
      );
    }

    return await this.redisService.setJson(
      'share-link-tiktok:execute-comment',
      postsStarted,
    );
  }
}
