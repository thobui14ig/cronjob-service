import { Module } from '@nestjs/common';
import { ShareLinkExecuteCommentUseCase } from './share-link-execute-comment.usecase';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { VpsRepositoryModule } from '@infrastructure/repositories/vps-repository/vps-repository.module';
import { RedisModule } from '@infrastructure/redis/redis.module';

@Module({
  imports: [LinkRepositoryModule, VpsRepositoryModule, RedisModule],
  providers: [ShareLinkExecuteCommentUseCase],
  exports: [ShareLinkExecuteCommentUseCase],
})
export class ShareLinkExecuteCommentUseCaseModule {}
