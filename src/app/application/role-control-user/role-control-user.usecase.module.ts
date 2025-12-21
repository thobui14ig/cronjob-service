import { Module } from '@nestjs/common';
import { RoleControlUserUseCase } from './role-control-user.usecase';

@Module({
  providers: [RoleControlUserUseCase],
  exports: [RoleControlUserUseCase],
})
export class RoleControlUserUseCaseModule {}
