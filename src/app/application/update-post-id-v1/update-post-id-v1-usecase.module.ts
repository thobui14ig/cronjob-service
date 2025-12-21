import { Module } from '@nestjs/common';
import { UpdatePostIdV1UseCase } from './update-post-id-v1-usecase';
import { ServiceModule } from '@infrastructure/services/service.module';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';

@Module({
  imports: [ServiceModule, LinkRepositoryModule],
  providers: [UpdatePostIdV1UseCase],
  exports: [UpdatePostIdV1UseCase],
})
export class UpdatePostIdV1UseCaseModule {}
