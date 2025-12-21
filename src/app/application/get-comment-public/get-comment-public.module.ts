import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { GetCommentPublicUseCase } from './get-comment-public';

@Module({
  imports: [HttpModule, ProxyRepositoryModule],
  controllers: [],
  providers: [GetCommentPublicUseCase],
  exports: [GetCommentPublicUseCase],
})
export class GetCommentPublicUseCaseModule {}
