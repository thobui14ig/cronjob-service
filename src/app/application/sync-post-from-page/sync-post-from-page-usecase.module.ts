import { CommentRepositoryModule } from '@infrastructure/repositories/comment-repository/comment-repository.module';
import { ServiceModule } from '@infrastructure/services/service.module';
import { Module } from '@nestjs/common';
import { SyncPostFromPageUseCase } from './sync-post-from-page-usecase';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { TokenRepositoryModule } from '@infrastructure/repositories/token-repository';
import { SyncPostFromPageUseCaseV1 } from './sync-post-from-page-usecase-v1';
import { ExtractPublicStoryTokensUseCaseModule } from '@application/extract-public-story-tokens/extract-public-story-tokens-usecase.module';

@Module({
  imports: [
    ServiceModule,
    CommentRepositoryModule,
    LinkRepositoryModule,
    ProxyRepositoryModule,
    TokenRepositoryModule,
    ExtractPublicStoryTokensUseCaseModule,
  ],
  providers: [SyncPostFromPageUseCase, SyncPostFromPageUseCaseV1],
  exports: [SyncPostFromPageUseCase, SyncPostFromPageUseCaseV1],
})
export class SyncPostFromPageUseCaseModule {}
