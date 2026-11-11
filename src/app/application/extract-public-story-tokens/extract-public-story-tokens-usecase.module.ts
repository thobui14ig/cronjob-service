import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { Module } from '@nestjs/common';
import { ExtractPublicStoryTokensUseCase } from './extract-public-story-tokens-usecase';

@Module({
  imports: [LinkRepositoryModule, ProxyRepositoryModule],
  providers: [ExtractPublicStoryTokensUseCase],
  exports: [ExtractPublicStoryTokensUseCase],
})
export class ExtractPublicStoryTokensUseCaseModule {}
