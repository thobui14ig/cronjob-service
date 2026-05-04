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
import { UpdateDelayPostAfterDayUseCaseModule } from '@application/update-delay-post-affter-day/update-delay-post-affter-day-usecase.module';
import { SyncPostFromPageUseCaseModule } from '@application/sync-post-from-page/sync-post-from-page-usecase.module';
import { GetTotalCountUseCaseModule } from '@application/get-total-count/get-total-count-usecase.module';
import { AutoGenTokenUseCaseModule } from '@application/auto-gen-token/auto-gen-token-usecase.module';
import { GetInfoLinkUseCaseModule } from '@application/get-info-link/get-info-link-usecase.module';
import { UpdateUserActiveUseCaseModule } from '@application/update-user-active/update-user-active-usecase.module';
import { CheckAccountExpiredUseCaseModule } from '@application/check-account-expired/check-account-expired-usecase.module';
import { SyncOldCmtUseCaseModule } from '@application/sync-old-cmt/sync-old-cmt-usecase.module';
import { HealthCheckVpsUseCaseModule } from '@application/health-check-vps/health-check-vps-usecase.module';
import { AutoUpdatePhoneNumberUseCaseModule } from '@application/auto-update-phone-number/auto-update-phone-number-usecase-module';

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
    UpdateDelayPostAfterDayUseCaseModule,
    SyncPostFromPageUseCaseModule,
    GetTotalCountUseCaseModule,
    AutoGenTokenUseCaseModule,
    GetInfoLinkUseCaseModule,
    UpdateUserActiveUseCaseModule,
    CheckAccountExpiredUseCaseModule,
    SyncOldCmtUseCaseModule,
    HealthCheckVpsUseCaseModule,
    AutoUpdatePhoneNumberUseCaseModule,
  ],
  controllers: [CronjobControler],
})
export class CronjobControlerModule {}
