import { CommentEntity } from '@domain/entities/comment.entity';
import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { KEY_HANDLE_QUEUE, KEY_QUEUE } from '../queue.i';
import { CommentRepository } from '@infrastructure/repositories/comment-repository/comment-repository';

@Processor(KEY_QUEUE.COMMENT)
export class CommentConsumer {
  private buffer: CommentEntity[] = [];

  private readonly BATCH_SIZE = 100;

  private flushing = false;

  private flushTimer: NodeJS.Timeout;

  constructor(private readonly commentRepository: CommentRepository) {
    console.log('abc');
  }

  onModuleInit() {
    this.flushTimer = setInterval(async () => {
      if (this.flushing) return;
      if (this.buffer.length === 0) return;

      this.flushing = true;

      const data = this.buffer.splice(0, this.buffer.length);

      try {
        await this.commentRepository.upsert(data);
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

    if (this.buffer.length >= this.BATCH_SIZE) {
      this.flushing = true;

      try {
        while (this.buffer.length >= this.BATCH_SIZE) {
          const comments = this.buffer.splice(0, this.BATCH_SIZE);
          await this.commentRepository.upsert(comments);
        }
      } finally {
        this.flushing = false;
      }
    }
  }
}
