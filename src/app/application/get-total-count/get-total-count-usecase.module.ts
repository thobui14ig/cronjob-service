import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { GetTotalCountUseCase } from './get-total-count-usecase';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';

@Module({
  imports: [HttpModule, ProxyRepositoryModule, LinkRepositoryModule],
  controllers: [],
  providers: [GetTotalCountUseCase],
  exports: [GetTotalCountUseCase],
})
export class GetTotalCountUseCaseModule {}
