import { Module } from '@nestjs/common';
import { UpdateUserActiveUseCase } from './update-user-active-usecase';
import { UserRepositoryModule } from '@infrastructure/repositories/user-repository/user-repository.module';

@Module({
  imports: [UserRepositoryModule],
  providers: [UpdateUserActiveUseCase],
  exports: [UpdateUserActiveUseCase],
})
export class UpdateUserActiveUseCaseModule {}
