import { Module } from '@nestjs/common';
import { AutoGenTokenUseCase } from './auto-gen-token-usecase';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { TokenRepositoryModule } from '@infrastructure/repositories/token-repository';
import { CookieRepositoryModule } from '@infrastructure/repositories/cookie-repository/cookie-repository.module';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [
    ProxyRepositoryModule,
    TokenRepositoryModule,
    CookieRepositoryModule,
    HttpModule,
  ],
  providers: [AutoGenTokenUseCase],
  exports: [AutoGenTokenUseCase],
})
export class AutoGenTokenUseCaseModule {}
