import { SyncOldCmtUseCase } from '@application/sync-old-cmt/sync-old-cmt-usecase';
import { CommentEntity } from '@domain/entities/comment.entity';
import { LinkEntity } from '@domain/entities/links.entity';
import { CommentRepository } from '@infrastructure/repositories/comment-repository/comment-repository';
import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { KEY_HANDLE_QUEUE, KEY_QUEUE } from '../queue.i';
import { ClickHouseService } from '@infrastructure/database/clickhouse/clickhouse.service';

@Processor(KEY_QUEUE.COMMENT)
export class CommentConsumer {
  private buffer: CommentEntity[] = [];

  private readonly BATCH_SIZE = 100;

  private flushing = false;

  private flushTimer: NodeJS.Timeout;

  constructor(
    private readonly commentRepository: CommentRepository,
    private clickHouseService: ClickHouseService,
  ) {}

  onModuleInit() {
    this.flushTimer = setInterval(async () => {
      if (this.flushing) return;
      if (this.buffer.length === 0) return;

      this.flushing = true;

      const data = this.buffer.splice(0, this.buffer.length);

      try {
        await this.commentRepository.upsert(data);
        // if (inserted.length > 0) {
        //   const insertedKeys = new Set(
        //     inserted.map((item) => `${item.link_id}:${item.cmt_id}`),
        //   );

        //   const newComments = data.filter((comment) =>
        //     insertedKeys.has(`${comment.linkId}:${comment.cmtId}`),
        //   );

        //   await this.clickHouseService.insert(
        //     'comments',
        //     newComments.map((comment) => ({
        //       post_id: comment.postId,
        //       user_uid: comment.userUid ?? null,
        //       username: comment.username ?? null,
        //       message: comment.message ?? null,
        //       created_at: comment.createdAt,
        //       phone_number: comment.phoneNumber ?? null,
        //       cmt_id: comment.cmtId,
        //       link_id: comment.linkId,
        //       is_process_phone: comment.isProcessPhone ?? false,
        //     })),
        //   );
        // }
        console.log(`Flush timer insert ${data.length}`);
      } catch (err) {
        console.log('Flush timer error', err.message);
      } finally {
        this.flushing = false;
      }
    }, 20000);
  }

  onModuleDestroy() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }
  }

  @Process({
    name: KEY_HANDLE_QUEUE.ADD_COMMENT,
    concurrency: 30,
  })
  async executeComment(job: Job<CommentEntity>) {
    this.buffer.push(job.data);

    if (this.flushing) return;
      console.log(`Flush timer insert ${this.buffer.length}`);

    if (this.buffer.length >= this.BATCH_SIZE) {
      this.flushing = true;

      try {
        while (this.buffer.length >= this.BATCH_SIZE) {
          const comments = this.buffer.splice(0, this.BATCH_SIZE);

          await this.commentRepository.upsert(comments);
          // if (inserted.length > 0) {
          //   const insertedKeys = new Set(
          //     inserted.map((item) => `${item.link_id}:${item.cmt_id}`),
          //   );

          //   const newComments = comments.filter((comment) =>
          //     insertedKeys.has(`${comment.linkId}:${comment.cmtId}`),
          //   );

          //   await this.clickHouseService.insert(
          //     'comments',
          //     newComments.map((comment) => ({
          //       post_id: comment.postId,
          //       user_uid: comment.userUid ?? null,
          //       username: comment.username ?? null,
          //       message: comment.message ?? null,
          //       created_at: comment.createdAt,
          //       phone_number: comment.phoneNumber ?? null,
          //       cmt_id: comment.cmtId,
          //       link_id: comment.linkId,
          //       is_process_phone: comment.isProcessPhone ?? false,
          //     })),
          //   );
          // }
        }
      } finally {
        this.flushing = false;
      }
    }
  }

  @Process({
    name: KEY_HANDLE_QUEUE.SYNC_OLD_CMT,
    concurrency: 5,
  })
  syncOldCmt(job: Job<LinkEntity>) {
    console.log(job.data);
  }
}

@Processor(KEY_QUEUE.SYNC_OLD_CMT)
export class SyncOldCommentConsumer {
  constructor(private syncOldCmtUseCase: SyncOldCmtUseCase) {}
  @Process({
    name: KEY_HANDLE_QUEUE.SYNC_OLD_CMT,
    concurrency: 5,
  })
  syncOldCmt(job: Job<LinkEntity>) {
    const link = job.data;

    return this.syncOldCmtUseCase.handleQueue(link);
  }
}
