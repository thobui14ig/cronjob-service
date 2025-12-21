import { Module } from '@nestjs/common';
import { CronjobControlerModule } from './cronjob/cronjob.controller.module';
import { FacebookControllerModule } from './facebook/facebook.controller.module';

const controllerModules = [CronjobControlerModule, FacebookControllerModule];
@Module({
  imports: [...controllerModules],
})
export class RestApiModule {}
