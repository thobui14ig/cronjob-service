import { Module } from '@nestjs/common';
import { SyncOldCmtUseCase } from './sync-old-cmt-usecase';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { HttpModule } from '@nestjs/axios';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommentEntity } from '@domain/entities/comment.entity';
import { BullModule } from '@nestjs/bull';
import { KEY_QUEUE } from '@infrastructure/queue/queue.i';

@Module({
  imports: [
    ProxyRepositoryModule,
    HttpModule,
    LinkRepositoryModule,
    TypeOrmModule.forFeature([CommentEntity]),
    BullModule.registerQueue({
      name: KEY_QUEUE.SYNC_OLD_CMT,
    }),
  ],
  providers: [SyncOldCmtUseCase],
  exports: [SyncOldCmtUseCase],
})
export class SyncOldCmtUseCaseModule {}
