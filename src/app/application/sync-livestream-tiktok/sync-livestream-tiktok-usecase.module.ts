import { Module } from '@nestjs/common';
import { SyncLiveStreamTikTokUseCase } from './sync-livestream-tiktok-usecase';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { KEY_QUEUE } from '@infrastructure/queue/queue.i';
import { BullModule } from '@nestjs/bull';

@Module({
  imports: [
    LinkRepositoryModule,
    BullModule.registerQueue({
      name: KEY_QUEUE.COMMENT,
    }),
  ],
  providers: [SyncLiveStreamTikTokUseCase],
  exports: [SyncLiveStreamTikTokUseCase],
})
export class SyncLiveStreamTikTokUseCaseModule {}
