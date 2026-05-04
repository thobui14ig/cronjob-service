import { BullModule } from '@nestjs/bull';
import { Module } from '@nestjs/common';
import { KEY_QUEUE } from '../queue.i';
import { CommentConsumer } from './comment-comsumer';
import { SaveUseCaseModule } from '@application/save-comment/save-comment-usecase.module';
import { CommentRepositoryModule } from '@infrastructure/repositories/comment-repository/comment-repository.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: KEY_QUEUE.COMMENT,
    }),
    SaveUseCaseModule,
    CommentRepositoryModule,
  ],
  providers: [CommentConsumer],
  exports: [],
})
export class CommentQueueModule {}
