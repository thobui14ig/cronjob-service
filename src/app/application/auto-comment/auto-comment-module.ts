import { Module } from '@nestjs/common';
import { AutoCommentUseCase } from './auto-comment-usecase';
import { ServiceModule } from '@infrastructure/services/service.module';

@Module({
  imports: [ServiceModule],
  providers: [AutoCommentUseCase],
  exports: [AutoCommentUseCase],
})
export class AutoCommentUseCaseModule {}
