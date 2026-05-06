import { Module } from '@nestjs/common';
import { AutoCrawlMemberGroupUseCase } from './auto-crawl-member-group-usecase';
import { HttpModule } from '@nestjs/axios';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';

@Module({
  imports: [HttpModule, ProxyRepositoryModule],
  providers: [AutoCrawlMemberGroupUseCase],
  exports: [AutoCrawlMemberGroupUseCase],
})
export class AutoCrawlMemberGroupUseCaseModule {}
