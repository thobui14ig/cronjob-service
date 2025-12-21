import { Module } from '@nestjs/common';
import { FacebookController } from './facebook.controller';
import { GetInfoUrlFromApiUseCaseModule } from '@application/get-info-url-from-api/get-info-url-from-api-usecase.module';

@Module({
  imports: [GetInfoUrlFromApiUseCaseModule],
  controllers: [FacebookController],
})
export class FacebookControllerModule {}
