import { Module } from '@nestjs/common';
import { HealthCheckVpsUsecase } from './health-check-vps-usecase';
import { VpsRepositoryModule } from '@infrastructure/repositories/vps-repository/vps-repository.module';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [VpsRepositoryModule, HttpModule],
  providers: [HealthCheckVpsUsecase],
  exports: [HealthCheckVpsUsecase],
})
export class HealthCheckVpsUseCaseModule {}
