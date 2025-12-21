import { Module } from '@nestjs/common';
import { GetUuidUserUseCase } from './get-uuid-user-usecase';
import { ServiceModule } from '@infrastructure/services/service.module';
import { CommentRepositoryModule } from '@infrastructure/repositories/comment-repository/comment-repository.module';

@Module({
  imports: [ServiceModule, CommentRepositoryModule],
  providers: [GetUuidUserUseCase],
  exports: [GetUuidUserUseCase],
})
export class GetUuidUserUseCaseModule {}
