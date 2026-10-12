import { Module } from '@nestjs/common';
import { AutoLoadResourceUseCase } from './auto-load-resource-usecase';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { TokenRepositoryModule } from '@infrastructure/repositories/token-repository';
import { CookieRepositoryModule } from '@infrastructure/repositories/cookie-repository/cookie-repository.module';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository/link-repository.module';

@Module({
  imports: [
    ProxyRepositoryModule,
    TokenRepositoryModule,
    CookieRepositoryModule,
    LinkRepositoryModule,
  ],
  providers: [AutoLoadResourceUseCase],
  exports: [AutoLoadResourceUseCase],
})
export class AutoLoadResourceUseCaseModule {}
