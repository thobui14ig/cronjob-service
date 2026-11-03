import { Module } from '@nestjs/common';
import { GetInfoLinkUseCase } from './get-info-link';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';

@Module({
  imports: [ProxyRepositoryModule],
  controllers: [],
  providers: [GetInfoLinkUseCase],
  exports: [GetInfoLinkUseCase],
})
export class GetInfoLinkUseCaseModule {}
