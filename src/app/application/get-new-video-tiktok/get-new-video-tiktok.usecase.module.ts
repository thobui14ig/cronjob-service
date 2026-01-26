import { Module } from '@nestjs/common';
import { GetNewVideoTiktokUseCase } from './get-new-video-tiktok.usecase';

@Module({
  providers: [GetNewVideoTiktokUseCase],
  exports: [GetNewVideoTiktokUseCase],
})
export class GetNewVideoTiktokUseCaseModule {}
