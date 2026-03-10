import { ServiceModule } from '@infrastructure/services/service.module';
import { Module } from '@nestjs/common';
import { CheckAccountExpiredUseCase } from './check-account-expired-usecase';

@Module({
  imports: [ServiceModule],
  providers: [CheckAccountExpiredUseCase],
  exports: [CheckAccountExpiredUseCase],
})
export class CheckAccountExpiredUseCaseModule {}
