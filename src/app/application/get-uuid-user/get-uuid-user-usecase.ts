import { delay } from '@common/utils/helper';
import { CommentRepository } from '@infrastructure/repositories/comment-repository/comment-repository';
import { FacebookService } from '@infrastructure/services/facebook-service';
import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class GetUuidUserUseCase {
  isRunning = false;
  private readonly logger = new Logger(GetUuidUserUseCase.name);
  constructor(
    private facebookService: FacebookService,
    private commentRepository: CommentRepository,
  ) {}

  async execute() {
    if (this.isRunning) return;
    this.isRunning = true;

    const comments = await this.commentRepository.getCommentCrawlUuid();

    if (!comments.length) {
      this.isRunning = false;
      return;
    }

    const BATCH_SIZE = 10;

    try {
      for (let i = 0; i < comments.length; i += BATCH_SIZE) {
        const batch = comments.slice(i, i + BATCH_SIZE);

        await Promise.all(
          batch.map(async (comment) => {
            try {
              const uid = await this.getUuidUser(comment.userUid);
              console.log(2222, uid);

              if (uid) {
                comment.userUid = uid;
                await this.commentRepository.save(comment);
              }
            } catch (err) {
              this.logger.error({
                message: 'Lỗi xử lý 1 comment',
                userUid: comment.userUid,
                error: err.message,
              });
            }
          }),
        );

        // nếu cần delay giữa các batch (tránh bị rate limit)
        await delay(500);
      }
    } catch (error) {
      this.logger.error({
        message: 'Lấy uid user lỗi',
        response: error.response?.data,
      });
    } finally {
      this.isRunning = false;
    }
  }

  async getUuidUser(uuid: string) {
    const uidPublic = await this.facebookService.getUuidUserPublic(uuid);
    if (uidPublic) return uidPublic;
    const idTraoDoiSub = await this.getUidTraoDoiSub(uuid);
    if (idTraoDoiSub) return idTraoDoiSub;
    const uidPrivate = await this.facebookService.getUuidUserToken(uuid);

    if (uidPrivate) return uidPrivate;

    return null;
  }

  async getUidTraoDoiSub(uid: string) {
    const res = await fetch('https://id.traodoisub.com/api.php', {
      headers: {
        accept: 'application/json, text/javascript, */*; q=0.01',
        'accept-language': 'en-US,en;q=0.9',
        'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
        priority: 'u=1, i',
        'sec-ch-ua':
          '"Not:A-Brand";v="99", "Google Chrome";v="145", "Chromium";v="145"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'x-requested-with': 'XMLHttpRequest',
        Referer: 'https://id.traodoisub.com/',
      },
      body: `link=https://www.facebook.com/${uid}`,
      method: 'POST',
    });
    const result = await res.json();

    return result?.id;
  }
}
