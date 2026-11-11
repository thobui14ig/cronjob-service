import { Module } from '@nestjs/common';
import { AutoGetProfileUrlUseCase } from './auto-get-profile-url-usecase';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { ServiceModule } from '@infrastructure/services/service.module';
import { GetInfoLinkUseCaseModule } from '@application/get-info-link/get-info-link-usecase.module';
import { GetCommentPublicUseCaseModule } from '@application/get-comment-public/get-comment-public.module';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { ExtractPublicStoryTokensUseCaseModule } from '@application/extract-public-story-tokens/extract-public-story-tokens-usecase.module';

@Module({
  imports: [
    LinkRepositoryModule,
    ServiceModule,
    GetInfoLinkUseCaseModule,
    GetCommentPublicUseCaseModule,
    ProxyRepositoryModule,
    ExtractPublicStoryTokensUseCaseModule,
  ],
  providers: [AutoGetProfileUrlUseCase],
  exports: [AutoGetProfileUrlUseCase],
})
export class AutoGetProfileUrlUseCaseModule {}
