import { CommentEntity } from '@domain/entities/comment.entity';
import { CommentRepository } from '@infrastructure/repositories/comment-repository/comment-repository';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { Injectable } from '@nestjs/common';

@Injectable()
export class SaveCommentUseCase {
  constructor(
    private readonly commentRepository: CommentRepository,
    private readonly linkRepository: LinkRepository,
  ) {}

  async excute(entity: CommentEntity) {
    await this.linkRepository.save([
      {
        id: entity.linkId,
        lastCommentTime: entity.createdAt,
      },
    ]);
    return this.commentRepository.save(entity as any);
  }
}
