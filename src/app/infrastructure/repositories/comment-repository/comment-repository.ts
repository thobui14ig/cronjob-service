import { CommentEntity } from '@domain/entities/comment.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as dayjs from 'dayjs';
import * as timezone from 'dayjs/plugin/timezone';
import * as utc from 'dayjs/plugin/utc';
import { DataSource, Repository } from 'typeorm';

dayjs.extend(utc);
dayjs.extend(timezone);

@Injectable()
export class CommentRepository {
  vnTimezone = 'Asia/Bangkok';
  constructor(
    @InjectRepository(CommentEntity)
    private repo: Repository<CommentEntity>,
    private connection: DataSource,
  ) {}

  save(comment: CommentEntity) {
    return this.repo.save(comment);
  }

  async upsert(comments: CommentEntity[]) {
    if (!comments.length) return [];

    const values: any[] = [];

    const placeholders = comments.map((comment, index) => {
      const offset = index * 9;

      values.push(
        comment.postId,
        comment.userUid,
        comment.username,
        comment.message,
        comment.createdAt,
        comment.phoneNumber,
        comment.cmtId,
        comment.linkId,
        comment.phoneNumber ? true : false,
      );

      return `(
      $${offset + 1},
      $${offset + 2},
      $${offset + 3},
      $${offset + 4},
      $${offset + 5},
      $${offset + 6},
      $${offset + 7},
      $${offset + 8},
      $${offset + 9}
    )`;
    });

    const query = `
    INSERT INTO comments (
      post_id,
      user_uid,
      username,
      message,
      created_at,
      phone_number,
      cmt_id,
      link_id,
      is_process_phone
    )
    VALUES ${placeholders.join(',')}
    ON CONFLICT (link_id, cmt_id)
    DO NOTHING
  `;

    return this.connection.query(query, values);
  }

  findOne(id: number) {
    return this.repo.findOne({
      where: {
        id,
      },
    });
  }

  getCommentCrawlUuid() {
    const startOfDay = dayjs().tz(this.vnTimezone).startOf('day');
    const startOfNextDay = startOfDay.add(1, 'day');

    return this.repo
      .createQueryBuilder('comment')
      .where('(comment.user_uid LIKE :like1 OR comment.user_uid LIKE :like2)', {
        like1: 'Y29tb%',
        like2: '%pfbid%',
      })
      .andWhere('comment.created_at >= :startOfDay', {
        startOfDay: startOfDay.toDate(),
      })
      .andWhere('comment.created_at < :startOfNextDay', {
        startOfNextDay: startOfNextDay.toDate(),
      })
      .orderBy('comment.created_at', 'DESC')
      .getMany();
  }

  async getTodayComments() {
    return this.repo
      .createQueryBuilder('c')
      .innerJoin('links', 'l', 'c.link_id = l.id')
      .innerJoin('users', 'u', 'l.user_id = u.id')
      .where(`c.created_at >= NOW() - INTERVAL '24 hours'`)
      .andWhere('c.phone_number IS NULL')
      .andWhere('c.is_process_phone = FALSE')
      .andWhere('u.is_get_phone = true')
      .getMany();
  }
}
