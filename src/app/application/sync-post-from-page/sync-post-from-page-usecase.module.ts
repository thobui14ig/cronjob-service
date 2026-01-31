import { CommentRepositoryModule } from '@infrastructure/repositories/comment-repository/comment-repository.module';
import { ServiceModule } from '@infrastructure/services/service.module';
import { Module } from '@nestjs/common';
import { SyncPostFromPageUseCase } from './sync-post-from-page-usecase';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { TokenRepositoryModule } from '@infrastructure/repositories/token-repository';

@Module({
  imports: [
    ServiceModule,
    CommentRepositoryModule,
    LinkRepositoryModule,
    ProxyRepositoryModule,
    TokenRepositoryModule,
  ],
  providers: [SyncPostFromPageUseCase],
  exports: [SyncPostFromPageUseCase],
})
export class SyncPostFromPageUseCaseModule {}
