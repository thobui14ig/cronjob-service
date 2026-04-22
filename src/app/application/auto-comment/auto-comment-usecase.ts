import { delay } from '@common/utils/helper';
import { CommentRepository } from '@infrastructure/repositories/comment-repository/comment-repository';
import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import fetch from 'node-fetch';

@Injectable()
export class AutoCommentUseCase {
  isRuning = false;
  constructor(private commentRepository: CommentRepository) {}

  @Cron(CronExpression.EVERY_10_SECONDS)
  async execute() {
    if (this.isRuning) return;
    this.isRuning = true;
    const cmts = await this.commentRepository.getTodayComments();
    console.log(cmts.length);
    for (const cmt of cmts) {
      const { userUid, cmtId } = cmt;

      try {
        const phone = await this.callApi(userUid);
        console.log(cmtId, phone);
        if (phone) {
          cmt.phoneNumber = phone;
        }
        cmt.isProcessPhone = true;
        await this.commentRepository.save(cmt);
      } catch (error) {
      } finally {
        await delay(3000);
      }
    }
    this.isRuning = false;
  }

  async callApi(uid: string) {
    try {
      const res = await fetch(
        `https://fbnumber.com/api/v1/phone/find-info-by-phone?searchPhone=${uid}`,
        {
          headers: {
            accept: 'application/json, text/plain, */*',
            'accept-language': 'en-US,en;q=0.9',
            authorization:
              'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1SWQiOiI2OWU3OTZiZmEwMzVhMGNiMTc2YjhlZGEiLCJzSWQiOiJKbWtyVEdyRGFCQjJTRFRMNE9kLTgiLCJpYXQiOjE3NzY4NjYzMTcsImV4cCI6MTc3NzczMDMxN30.iWcR2i_G0ZzeJ8pha9lGAQYpWh-PJRSXgo18XKgng-4',
            'if-none-match': 'W/"c9-KCogGoCHEuQukUfQuDdOvQtO7w8"',
            priority: 'u=1, i',
            'sec-ch-ua':
              '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"',
            'sec-ch-ua-mobile': '?1',
            'sec-ch-ua-platform': '"iOS"',
            'sec-fetch-dest': 'empty',
            'sec-fetch-mode': 'cors',
            'sec-fetch-site': 'same-site',
            Referer: 'https://app.fbnumber.com/',
          },
          body: null,
          method: 'GET',
        },
      );

      const result = await res.json();
      if (result?.status === 'success' && result?.data?.number) {
        return result?.data?.number;
      }

      return null;
    } catch (error) {
      console.log(error);
      return null;
    }
  }
}
