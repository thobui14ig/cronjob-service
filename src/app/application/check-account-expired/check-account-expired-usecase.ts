import { getPlan } from '@common/plan';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as dayjs from 'dayjs';
import * as utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

enum TypeNotifaction {
  MAX_LINK = 'maxlink',
  EXPIRED = 'expired',
}

const notificationContent = {
  maxlink:
    'Bạn đã đạt giới hạn thêm link vui lòng nâng cấp gói hoặc xoá bớt link để dùng tiếp dịch vụ.',
  expired:
    'Tài khoản của bạn đã hết hạn vui lòng nâng cấp gói để sử dụng dịch vụ',
};

@Injectable()
export class CheckAccountExpiredUseCase {
  isRunning = false;

  constructor(private connection: DataSource) {}

  async execute() {
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const users = await this.connection.query(`
            select u.id, u.plan_id as "planId", count(l.id) as "totalLink" from users u
            left join links l  on u.id = l.user_id
            where u.is_active = true and u."level" = 0 and (u.plan_id is not null or  u.plan_id != 0)
            group by u.id  
        `);

      for (const user of users) {
        const plan = getPlan(user.planId, user.id);
        if (user.totalLink == plan.maxLinks) {
          //add maxlink notification
          const now = dayjs().utc().format('YYYY-MM-DD');

          const isExist = (
            await this.checkExitNoti(user.id, TypeNotifaction.MAX_LINK, now)
          )[0]?.exists;
          console.log(isExist);

          if (isExist) continue;
          await this.addNotification(
            user.id,
            notificationContent[TypeNotifaction.MAX_LINK],
            TypeNotifaction.MAX_LINK,
          );
        }
      }
    } catch (error) {
    } finally {
      this.isRunning = false;
    }
  }

  addNotification(userId: number, content: string, type: TypeNotifaction) {
    return this.connection.query(`
        INSERT INTO notifications (user_id, content, type)
        VALUES (${userId}, '${content}', '${type}');    
    `);
  }

  checkExitNoti(userId: number, type: TypeNotifaction, createdAt: string) {
    return this.connection.query(
      `
            SELECT EXISTS (
            SELECT 1
            FROM notifications
            WHERE user_id = $1
            AND type = $2
            AND DATE(created_at) = $3
        );    
    `,
      [userId, type, createdAt],
    );
  }
}
