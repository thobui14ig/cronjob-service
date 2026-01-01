import { GroupRepositoryModule } from '@infrastructure/repositories/group-repository/proxy-repository.module';
import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { SyncNewPostGroupUseCase } from './sync-new-post-group.usecase';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';

@Module({
  imports: [
    HttpModule,
    GroupRepositoryModule,
    ProxyRepositoryModule,
    LinkRepositoryModule,
  ],
  controllers: [],
  providers: [SyncNewPostGroupUseCase],
  exports: [SyncNewPostGroupUseCase],
})
export class SyncNewPostGroupUseCaseModule {}
