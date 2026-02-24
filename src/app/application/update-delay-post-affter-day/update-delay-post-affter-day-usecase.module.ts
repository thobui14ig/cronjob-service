import { Module } from '@nestjs/common';
import { UpdateDelayPostAfterDayUseCase } from './update-delay-post-affter-day-usecase';

@Module({
  providers: [UpdateDelayPostAfterDayUseCase],
  exports: [UpdateDelayPostAfterDayUseCase],
})
export class UpdateDelayPostAfterDayUseCaseModule {}
