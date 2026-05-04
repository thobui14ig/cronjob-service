import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { Module } from '@nestjs/common';
import { SaveCommentUseCase } from './save-comment-usecase';
import { CommentRepositoryModule } from '@infrastructure/repositories/comment-repository/comment-repository.module';

@Module({
  imports: [CommentRepositoryModule, LinkRepositoryModule],
  providers: [SaveCommentUseCase],
  exports: [SaveCommentUseCase],
})
export class SaveUseCaseModule {}
