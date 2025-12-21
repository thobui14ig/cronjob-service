import { Module } from '@nestjs/common';
import { GetInfoUrlFromApiUseCase } from './get-info-url-from-api-usecase';
import { AutoGetProfileUrlUseCaseModule } from '@application/auto-get-profile-url/auto-get-profile-url-usecase.module';
import { ServiceModule } from '@infrastructure/services/service.module';

@Module({
  imports: [AutoGetProfileUrlUseCaseModule, ServiceModule],
  providers: [GetInfoUrlFromApiUseCase],
  exports: [GetInfoUrlFromApiUseCase],
})
export class GetInfoUrlFromApiUseCaseModule {}
