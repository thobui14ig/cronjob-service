import { Module } from '@nestjs/common';
import { AutoGenTokenUseCase } from './auto-gen-token-usecase';

@Module({
  providers: [AutoGenTokenUseCase],
  exports: [AutoGenTokenUseCase],
})
export class AutoGenTokenUseCaseModule {}
