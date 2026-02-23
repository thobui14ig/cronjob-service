import { Module } from '@nestjs/common';
import { UpdateInfoLinkUseCase } from './update-info-link-usecase';
import { ServiceModule } from '@infrastructure/services/service.module';
import { CommentRepositoryModule } from '@infrastructure/repositories/comment-repository/comment-repository.module';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { GetInfoLinkUseCaseModule } from '@application/get-info-link/get-info-link-usecase.module';

@Module({
  imports: [
    ServiceModule,
    CommentRepositoryModule,
    LinkRepositoryModule,
    GetInfoLinkUseCaseModule,
  ],
  providers: [UpdateInfoLinkUseCase],
  exports: [UpdateInfoLinkUseCase],
})
export class UpdateInfoLinkUseCaseModule {}
