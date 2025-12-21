import { Module } from '@nestjs/common';
import { CheckProxyBlockUseCase } from './check-proxy-block-usecase';
import { ServiceModule } from '@infrastructure/services/service.module';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';

@Module({
  imports: [ServiceModule, ProxyRepositoryModule],
  providers: [CheckProxyBlockUseCase],
  exports: [CheckProxyBlockUseCase],
})
export class CheckProxyBlockUseCaseModule {}
