import { BullModule } from '@nestjs/bull';
import { Module } from '@nestjs/common';
import { KEY_QUEUE } from '../queue.i';
import { CommentConsumer } from './comment-comsumer';
import { CommentRepositoryModule } from '@infrastructure/repositories/comment-repository/comment-repository.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: KEY_QUEUE.COMMENT,
    }),
    BullModule.registerQueue({
      name: KEY_QUEUE.SYNC_OLD_CMT,
    }),
    CommentRepositoryModule,
  ],
  providers: [CommentConsumer],
  exports: [],
})
export class CommentQueueModule {}
