import { ServiceModule } from '@infrastructure/services/service.module';
import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { AutoGetResourcePhoneNumberUseCase } from './auto-get-resource-phone-number-usecase';
import { TokenRepositoryModule } from '@infrastructure/repositories/token-repository/token-repository.module';

@Module({
  imports: [ServiceModule, HttpModule, TokenRepositoryModule],
  providers: [AutoGetResourcePhoneNumberUseCase],
  exports: [AutoGetResourcePhoneNumberUseCase],
})
export class AutoGetResourcePhoneNumberUseCaseModule {}
