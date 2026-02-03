import { delay } from '@common/utils/helper';
import { FacebookService } from '@infrastructure/services/facebook-service';
import { IAutoCommentParams } from '@infrastructure/services/service.i';
import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';

@Injectable()
export class AutoCommentUseCase {
  isRuning = false;
  constructor(
    private readonly facebookService: FacebookService,
    private readonly connection: DataSource,
  ) {}

  // @Cron(CronExpression.EVERY_MINUTE)
  async execute() {
    if (this.isRuning) return;
    this.isRuning = true;
    const posts = await this.getPostAds();
    for (const element of posts) {
      const { id, url } = element;
      try {
        const arg: IAutoCommentParams = {
          cookie:
            'c_user=100051999244276; xs=16:NvEeXf2eekI7lg:2:1770048472:-1:-1; fr=0ln97TTxpHt7EBmqh.AWfdCmUS_7QymHIBCfAHH9lonGB2zylSYkk-Eo3JSJ0_ClMmLD8.BpgMvY..AAA.0.0.BpgMvY.AWdlrP0CJENwN2dZVJNcRMl_zas; datr=p99QaS3UUJvgupGMg5-GDA44',
          postUrl: url,
          content: `
            Bên mình có web:
            - Lấy comment bài viết realtime
            - Lấy comment livestream realtime
            - Lấy comment tiktok realtime
            - Đặc biệt: Lấy được cả comment ẩn, SDT user, xuất ra excel
            Phục vụ cho người cần lấy tệp khách hàng chạy ADS, quản lý fanpage.
            Website: https://thotool.com
            zl: 0898456907
          `,
        };

        await this.facebookService.autoComment(arg);
        await this.updateComment(id);
      } catch (error) {
      } finally {
        await delay(60000);
      }
    }
    this.isRuning = false;
  }

  getPostAds() {
    return this.connection.query(`
      SELECT id, post_id as "postId", url, content, is_comment as "isComment"
      FROM post_ads
      where is_comment = false
    `);
  }

  updateComment(id: number) {
    return this.connection.query(`
      UPDATE post_ads
      SET is_comment = true
      WHERE id = ${id};
    `);
  }
}
