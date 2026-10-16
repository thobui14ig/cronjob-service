import { Module } from '@nestjs/common';
import { CheckProxyBlockUseCase } from './check-proxy-block-usecase';
import { ServiceModule } from '@infrastructure/services/service.module';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { SyncOldCmtUseCaseModule } from '@application/sync-old-cmt/sync-old-cmt-usecase.module';

@Module({
  imports: [ServiceModule, ProxyRepositoryModule, SyncOldCmtUseCaseModule],
  providers: [CheckProxyBlockUseCase],
  exports: [CheckProxyBlockUseCase],
})
export class CheckProxyBlockUseCaseModule {}
