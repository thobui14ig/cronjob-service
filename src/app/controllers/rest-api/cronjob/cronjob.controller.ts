import { AutoDeleteUseCase } from '@application/auto-delete/auto-delete-usecase';
import { AutoGenTokenUseCase } from '@application/auto-gen-token/auto-gen-token-usecase';
import { AutoGetProfileUrlUseCase } from '@application/auto-get-profile-url/auto-get-profile-url-usecase';
import { AutoGetResourcePhoneNumberUseCase } from '@application/auto-get-resource-phone-number/auto-get-resource-phone-number-usecase';
import { AutoLoadResourceUseCase } from '@application/auto-load-resource/auto-load-resource-usecase';
import { CheckAccountExpiredUseCase } from '@application/check-account-expired/check-account-expired-usecase';
import { CheckProxyBlockUseCase } from '@application/check-proxy-block/check-proxy-block-usecase';
import { GetInfoLinkUseCase } from '@application/get-info-link/get-info-link';
import { GetUuidUserUseCase } from '@application/get-uuid-user/get-uuid-user-usecase';
import { HealthCheckVpsUsecase } from '@application/health-check-vps/health-check-vps-usecase';
import {
  KeyExecuteComment,
  ShareLinkExecuteCommentUseCase,
} from '@application/share-link-execute-comment/share-link-execute-comment.usecase';
import { SyncNewPostGroupUseCase } from '@application/sync-new-post-group/sync-new-post-group.usecase';
import { SyncOldCmtUseCase } from '@application/sync-old-cmt/sync-old-cmt-usecase';
import { SyncPostFromPageUseCase } from '@application/sync-post-from-page/sync-post-from-page-usecase';
import { SyncPostFromPageUseCaseV1 } from '@application/sync-post-from-page/sync-post-from-page-usecase-v1';
import { UpdateDelayPostAfterDayUseCase } from '@application/update-delay-post-affter-day/update-delay-post-affter-day-usecase';
import { UpdatePostIdV1UseCase } from '@application/update-post-id-v1/update-post-id-v1-usecase';
import { UpdateUserActiveUseCase } from '@application/update-user-active/update-user-active-usecase';
import { VpsType } from '@domain/entities/vps.entity';
import { Controller, Get } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

@Controller()
export class CronjobControler {
  constructor(
    private readonly shareLinkExecuteCommentUseCase: ShareLinkExecuteCommentUseCase,
    private readonly autoGetProfileUrlUseCase: AutoGetProfileUrlUseCase,
    private readonly checkProxyBlockUseCase: CheckProxyBlockUseCase,
    private readonly getUuidUserUseCase: GetUuidUserUseCase,
    private readonly updatePostIdV1UseCase: UpdatePostIdV1UseCase,
    private readonly autoLoadResourceUseCase: AutoLoadResourceUseCase,
    private readonly syncNewPostGroupUseCase: SyncNewPostGroupUseCase,
    private readonly updateDelayPostAfterDayUseCase: UpdateDelayPostAfterDayUseCase,
    private readonly syncPostFromPageUseCase: SyncPostFromPageUseCase,
    private readonly syncPostFromPageUseCaseV1: SyncPostFromPageUseCaseV1,
    private readonly autoGenTokenUseCase: AutoGenTokenUseCase,
    private readonly getInfoLinkUseCase: GetInfoLinkUseCase,
    private readonly updateUserActiveUseCase: UpdateUserActiveUseCase,
    private readonly checkAccountExpiredUseCase: CheckAccountExpiredUseCase,
    private readonly syncOldCmtUseCase: SyncOldCmtUseCase,
    private readonly healthCheckVpsUseCase: HealthCheckVpsUsecase,
    private readonly autoGetResourcePhoneNumberUseCase: AutoGetResourcePhoneNumberUseCase,
    private readonly autoDeleteUseCase: AutoDeleteUseCase,
  ) {}

  @Cron(CronExpression.EVERY_10_SECONDS)
  async shareLinkExecuteComment() {
    await this.shareLinkExecuteCommentUseCase.executeFacebook(
      VpsType.Post,
      'post',
      KeyExecuteComment.ExecuteCommentPost,
    );
    await this.shareLinkExecuteCommentUseCase.executeFacebook(
      VpsType.Livestream,
      'livestream',
      KeyExecuteComment.ExecuteCommentLivestream,
    );
  }

  @Cron(CronExpression.EVERY_5_SECONDS)
  handleGetProfileUrl() {
    return this.autoGetProfileUrlUseCase.execute();
  }

  @Cron(CronExpression.EVERY_30_SECONDS)
  syncInfoPage() {
    return this.getInfoLinkUseCase.getInfoPage();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  checkProxy() {
    return this.checkProxyBlockUseCase.execute();
  }

  @Cron(CronExpression.EVERY_5_SECONDS)
  async updateUUIDUser() {
    return this.getUuidUserUseCase.execute();
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  updatePostId() {
    return this.updatePostIdV1UseCase.execute();
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  autoLoadResource() {
    return this.autoLoadResourceUseCase.execute();
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  syncNewPostGroup() {
    return this.syncNewPostGroupUseCase.execute();
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  updateDelayPostAfterDay() {
    return this.updateDelayPostAfterDayUseCase.execute();
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  syncPostFromPage() {
    return this.syncPostFromPageUseCase.execute();
  }

  @Cron(CronExpression.EVERY_30_SECONDS)
  async syncPostFromPageV1() {
    await this.syncPostFromPageUseCaseV1.execute();
  }

  @Cron('0 */15 * * * *')
  autoGenToken() {
    return this.autoGenTokenUseCase.execute();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  updateUserActive() {
    return this.updateUserActiveUseCase.execute();
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  checkAccountExpired() {
    return this.checkAccountExpiredUseCase.execute();
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  healthCheckVps() {
    return this.healthCheckVpsUseCase.execute();
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  syncOldCmt() {
    return this.syncOldCmtUseCase.execute();
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  autoDelete() {
    return this.autoDeleteUseCase.execute();
  }

  @Get('restart')
  restart() {
    console.log('Restart service...');

    setTimeout(() => {
      process.exit(1);
    }, 1000);

    return {
      message: 'Service is restarting...',
    };
  }
}
