import { AutoGetProfileUrlUseCaseModule } from '@application/auto-get-profile-url/auto-get-profile-url-usecase.module';
import { CheckProxyBlockUseCaseModule } from '@application/check-proxy-block/check-proxy-block-usecase.module';
import { ShareLinkExecuteCommentUseCaseModule } from '@application/share-link-execute-comment/share-link-execute-comment.module';
import { Module } from '@nestjs/common';
import { CronjobControler } from './cronjob.controller';
import { GetUuidUserUseCaseModule } from '@application/get-uuid-user/get-uuid-user-usecase.module';
import { UpdatePostIdV1UseCaseModule } from '@application/update-post-id-v1/update-post-id-v1-usecase.module';
import { AutoLoadResourceUseCaseModule } from '@application/auto-load-resource/auto-load-resource-usecase.module';
import { SyncNewPostGroupUseCaseModule } from '@application/sync-new-post-group/sync-new-post-group.usecase.module';
import { UpdateInfoLinkUseCaseModule } from '@application/update-info-link/update-info-link-usecase.module';

@Module({
  imports: [
    ShareLinkExecuteCommentUseCaseModule,
    AutoGetProfileUrlUseCaseModule,
    CheckProxyBlockUseCaseModule,
    GetUuidUserUseCaseModule,
    UpdatePostIdV1UseCaseModule,
    AutoLoadResourceUseCaseModule,
    SyncNewPostGroupUseCaseModule,
    UpdateInfoLinkUseCaseModule,
  ],
  controllers: [CronjobControler],
})
export class CronjobControlerModule {}
