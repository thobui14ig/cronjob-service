import { CommentEntity } from '@domain/entities/comment.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as dayjs from 'dayjs';
import * as timezone from 'dayjs/plugin/timezone';
import * as utc from 'dayjs/plugin/utc';
import { Repository } from 'typeorm';

dayjs.extend(utc);
dayjs.extend(timezone);

@Injectable()
export class CommentRepository {
  vnTimezone = 'Asia/Bangkok';
  constructor(
    @InjectRepository(CommentEntity)
    private repo: Repository<CommentEntity>,
  ) {}

  save(comment: CommentEntity) {
    return this.repo.save(comment);
  }

  upsert(comments: CommentEntity[]) {
    return this.repo
      .createQueryBuilder()
      .insert()
      .into('comments')
      .values(comments)
      .onConflict(`("link_id", "cmt_id") DO NOTHING`)
      .execute();
  }

  findOne(id: number) {
    return this.repo.findOne({
      where: {
        id,
      },
    });
  }

  getCommentCrawlUuid() {
    return this.repo
      .createQueryBuilder('comment')
      .where('comment.user_uid LIKE :like1', { like1: 'Y29tb%' })
      .orWhere('comment.user_uid LIKE :like2', { like2: '%pfbid%' })
      .getMany();
  }

  async getTodayComments() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date();
    end.setHours(23, 59, 59, 999);

    return this.repo
      .createQueryBuilder('c')
      .innerJoin('links', 'l', 'c.link_id = l.id')
      .innerJoin('users', 'u', 'l.user_id = u.id')
      .where('c.created_at BETWEEN :start AND :end', { start, end })
      .andWhere('c.phone_number IS NULL')
      .andWhere('c.is_process_phone = FALSE')
      .andWhere('u.is_get_phone = true')
      .getMany();
  }
}
