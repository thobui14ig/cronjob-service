import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { FacebookService } from './facebook-service';
import { CookieRepositoryModule } from '@infrastructure/repositories/cookie-repository/cookie-repository.module';
import { TokenRepositoryModule } from '@infrastructure/repositories/token-repository';

@Module({
  imports: [
    ProxyRepositoryModule,
    CookieRepositoryModule,
    HttpModule,
    TokenRepositoryModule,
  ],
  providers: [FacebookService],
  exports: [FacebookService],
})
export class ServiceModule {}
