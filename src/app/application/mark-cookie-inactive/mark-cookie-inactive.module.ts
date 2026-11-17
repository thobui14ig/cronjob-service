import { AutoLoadResourceUseCaseModule } from '@application/auto-load-resource/auto-load-resource-usecase.module';
import { CookieRepositoryModule } from '@infrastructure/repositories/cookie-repository/cookie-repository.module';
import { Module } from '@nestjs/common';
import { MarkCookieInactiveUseCase } from './mark-cookie-inactive.usecase';

@Module({
  imports: [AutoLoadResourceUseCaseModule, CookieRepositoryModule],
  providers: [MarkCookieInactiveUseCase],
  exports: [MarkCookieInactiveUseCase],
})
export class MarkCookieInactiveUseCaseModule {}
