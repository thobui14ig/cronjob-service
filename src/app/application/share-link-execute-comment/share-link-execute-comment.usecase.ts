import { VpsType } from '@domain/entities/vps.entity';
import { RedisService } from '@infrastructure/redis/redis.service';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { VpsRepository } from '@infrastructure/repositories/vps-repository/vps-repository';
import { Injectable } from '@nestjs/common';

export enum KeyExecuteComment {
  ExecuteCommentPost = 'share-link:execute-comment',
  ExecuteCommentLivestream = 'share-link:execute-comment-livestream',
  ExecuteCommentUser = 'share-link:execute-comment-user',
  ExecuteCommentUserPrivate = 'share-link:execute-comment-user-private',
}

@Injectable()
export class ShareLinkExecuteCommentUseCase {
  constructor(
    private readonly linkRepository: LinkRepository,
    private readonly vpsRepository: VpsRepository,
    private readonly redisService: RedisService,
  ) {}

  async executeFacebook(vpsType: VpsType, key: KeyExecuteComment) {
    const linkVps = {};
    const vpsLive = await this.vpsRepository.getVpsLive(vpsType);

    const postsStarted = await this.linkRepository.getPostStarted(vpsType);
    console.log(postsStarted.length);
    if (!vpsLive.length) {
      return this.redisService.setJson(key, linkVps);
    }

    if (!postsStarted?.length) {
      for (const vps of vpsLive) {
        linkVps[vps.port] = [];
      }

      return await this.redisService.setJson(key, linkVps);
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

    return await this.redisService.setJson(key, linkVps);
  }
}
