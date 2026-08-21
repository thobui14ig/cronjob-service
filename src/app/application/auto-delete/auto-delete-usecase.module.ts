import { Module } from '@nestjs/common';
import { AutoDeleteUseCase } from './auto-delete-usecase';

@Module({
  imports: [],
  providers: [AutoDeleteUseCase],
  exports: [AutoDeleteUseCase],
})
export class AutoDeleteUseCaseModule {}
