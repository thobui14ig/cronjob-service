import { Module } from '@nestjs/common';
import { AutoGetProfileUrlUseCase } from './auto-get-profile-url-usecase';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { ServiceModule } from '@infrastructure/services/service.module';
import { GetInfoLinkUseCaseModule } from '@application/get-info-link/get-info-link-usecase.module';
import { GetCommentPublicUseCaseModule } from '@application/get-comment-public/get-comment-public.module';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';

@Module({
  imports: [
    LinkRepositoryModule,
    ServiceModule,
    GetInfoLinkUseCaseModule,
    GetCommentPublicUseCaseModule,
    ProxyRepositoryModule,
  ],
  providers: [AutoGetProfileUrlUseCase],
  exports: [AutoGetProfileUrlUseCase],
})
export class AutoGetProfileUrlUseCaseModule {}
