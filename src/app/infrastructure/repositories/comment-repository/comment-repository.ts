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
}
