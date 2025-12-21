import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { GetInfoLinkUseCase } from './get-info-link';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { TokenRepositoryModule } from '@infrastructure/repositories/token-repository';

@Module({
  imports: [HttpModule, ProxyRepositoryModule, TokenRepositoryModule],
  controllers: [],
  providers: [GetInfoLinkUseCase],
  exports: [GetInfoLinkUseCase],
})
export class GetInfoLinkUseCaseModule {}
