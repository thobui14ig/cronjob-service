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

    try {
      for (const comment of comments) {
        const uid = await this.getUuidUser(comment.userUid);
        console.log(2222, uid)
        if (uid) {
          comment.userUid = uid;
          await this.commentRepository.save(comment);
        }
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
    const uidPrivate = await this.facebookService.getUuidUserToken(uuid);

    if (uidPrivate) return uidPrivate;

    return null;
  }
}
