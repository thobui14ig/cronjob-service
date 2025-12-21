import { Module } from '@nestjs/common';
import { AutoLoadResourceUseCase } from './auto-load-resource-usecase';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { TokenRepositoryModule } from '@infrastructure/repositories/token-repository';
import { CookieRepositoryModule } from '@infrastructure/repositories/cookie-repository/cookie-repository.module';

@Module({
  imports: [
    ProxyRepositoryModule,
    TokenRepositoryModule,
    CookieRepositoryModule,
  ],
  providers: [AutoLoadResourceUseCase],
  exports: [AutoLoadResourceUseCase],
})
export class AutoLoadResourceUseCaseModule {}
