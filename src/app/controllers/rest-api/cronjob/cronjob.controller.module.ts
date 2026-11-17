import { AutoGenTokenUseCaseModule } from '@application/auto-gen-token/auto-gen-token-usecase.module';
import { AutoGetProfileUrlUseCaseModule } from '@application/auto-get-profile-url/auto-get-profile-url-usecase.module';
import { AutoGetResourcePhoneNumberUseCaseModule } from '@application/auto-get-resource-phone-number/auto-get-resource-phone-number-usecase-module';
import { AutoLoadResourceUseCaseModule } from '@application/auto-load-resource/auto-load-resource-usecase.module';
import { CheckAccountExpiredUseCaseModule } from '@application/check-account-expired/check-account-expired-usecase.module';
import { CheckProxyBlockUseCaseModule } from '@application/check-proxy-block/check-proxy-block-usecase.module';
import { ExtractPublicStoryTokensUseCaseModule } from '@application/extract-public-story-tokens/extract-public-story-tokens-usecase.module';
import { GetInfoLinkUseCaseModule } from '@application/get-info-link/get-info-link-usecase.module';
import { GetTotalCountUseCaseModule } from '@application/get-total-count/get-total-count-usecase.module';
import { GetUuidUserUseCaseModule } from '@application/get-uuid-user/get-uuid-user-usecase.module';
import { HealthCheckVpsUseCaseModule } from '@application/health-check-vps/health-check-vps-usecase.module';
import { ShareLinkExecuteCommentUseCaseModule } from '@application/share-link-execute-comment/share-link-execute-comment.module';
import { SyncNewPostGroupUseCaseModule } from '@application/sync-new-post-group/sync-new-post-group.usecase.module';
import { SyncOldCmtUseCaseModule } from '@application/sync-old-cmt/sync-old-cmt-usecase.module';
import { SyncPostFromPageUseCaseModule } from '@application/sync-post-from-page/sync-post-from-page-usecase.module';
import { UpdateDelayPostAfterDayUseCaseModule } from '@application/update-delay-post-affter-day/update-delay-post-affter-day-usecase.module';
import { UpdatePostIdV1UseCaseModule } from '@application/update-post-id-v1/update-post-id-v1-usecase.module';
import { UpdateUserActiveUseCaseModule } from '@application/update-user-active/update-user-active-usecase.module';
import { Module } from '@nestjs/common';
import { CronjobControler } from './cronjob.controller';
import { SyncLiveStreamTikTokUseCaseModule } from '@application/sync-livestream-tiktok/sync-livestream-tiktok-usecase.module';
import { AutoDeleteUseCaseModule } from '@application/auto-delete/auto-delete-usecase.module';
import { MarkCookieInactiveUseCaseModule } from '@application/mark-cookie-inactive/mark-cookie-inactive.module';
import { CookieController } from '../cookie/cookie.controller';

@Module({
  imports: [
    ShareLinkExecuteCommentUseCaseModule,
    AutoGetProfileUrlUseCaseModule,
    CheckProxyBlockUseCaseModule,
    GetUuidUserUseCaseModule,
    UpdatePostIdV1UseCaseModule,
    AutoLoadResourceUseCaseModule,
    SyncNewPostGroupUseCaseModule,
    UpdateDelayPostAfterDayUseCaseModule,
    SyncPostFromPageUseCaseModule,
    GetTotalCountUseCaseModule,
    AutoGenTokenUseCaseModule,
    GetInfoLinkUseCaseModule,
    UpdateUserActiveUseCaseModule,
    CheckAccountExpiredUseCaseModule,
    SyncOldCmtUseCaseModule,
    HealthCheckVpsUseCaseModule,
    AutoGetResourcePhoneNumberUseCaseModule,
    SyncLiveStreamTikTokUseCaseModule,
    AutoDeleteUseCaseModule,
    ExtractPublicStoryTokensUseCaseModule,
    MarkCookieInactiveUseCaseModule,
  ],
  controllers: [CronjobControler, CookieController],
})
export class CronjobControlerModule {}
