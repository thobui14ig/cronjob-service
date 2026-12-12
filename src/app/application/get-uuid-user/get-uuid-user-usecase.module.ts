import { Module } from '@nestjs/common';
import { GetUuidUserUseCase } from './get-uuid-user-usecase';
import { ServiceModule } from '@infrastructure/services/service.module';
import { CommentRepositoryModule } from '@infrastructure/repositories/comment-repository/comment-repository.module';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository/proxy-repository.module';

@Module({
  imports: [ServiceModule, CommentRepositoryModule, ProxyRepositoryModule],
  providers: [GetUuidUserUseCase],
  exports: [GetUuidUserUseCase],
})
export class GetUuidUserUseCaseModule {}
