import { BullModule } from '@nestjs/bull';
import { Module } from '@nestjs/common';
import { KEY_QUEUE } from '../queue.i';
import { CommentConsumer, SyncOldCommentConsumer } from './comment-comsumer';
import { CommentRepositoryModule } from '@infrastructure/repositories/comment-repository/comment-repository.module';
import { SyncOldCmtUseCaseModule } from '@application/sync-old-cmt/sync-old-cmt-usecase.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: KEY_QUEUE.COMMENT,
    }),
    BullModule.registerQueue({
      name: KEY_QUEUE.SYNC_OLD_CMT,
    }),
    CommentRepositoryModule,
    SyncOldCmtUseCaseModule,
  ],
  providers: [CommentConsumer, SyncOldCommentConsumer],
  exports: [],
})
export class CommentQueueModule {}
