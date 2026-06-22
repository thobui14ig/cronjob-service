import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { delay, getHttpAgent } from '@common/utils/helper';
import { ProxyType } from '@domain/entities/proxy.entity';
import { CommentRepository } from '@infrastructure/repositories/comment-repository/comment-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import fetch from 'node-fetch';
import { DataSource } from 'typeorm';

@Injectable()
export class AutoUpdatePhoneNumberUseCase {
  isRuning = false;
  constructor(
    private commentRepository: CommentRepository,
    private proxyRepository: ProxyRepository,
    private connection: DataSource,
  ) {}

  async execute() {
    if (this.isRuning) return;
    this.isRuning = true;
    const cmts = await this.commentRepository.getTodayComments();
    console.log('cmt', cmts.length);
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
        console.log('Loi lay sdt', error);
      } finally {
        await delay(500);
      }
    }
    this.isRuning = false;
  }

  async callApi(uid: string) {
    try {
      const proxy = await this.proxyRepository.getRandomProxy(
        ProxyType.GET_CMT,
        LoadResource.PROXY_CMT,
      );
      const httpsAgent = getHttpAgent(proxy);
      const res = await fetch(
        `https://fbnumber.com/api/v1/phone/find-info-by-phone?searchPhone=${uid}`,
        {
          agent: httpsAgent,
          headers: {
            accept: 'application/json, text/plain, */*',
            'accept-language': 'en-US,en;q=0.9',
            authorization:
              'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1SWQiOiI2OWU3OTZiZmEwMzVhMGNiMTc2YjhlZGEiLCJzSWQiOiJKSDZpR2VmM216S3BvY0M5clhvNG8iLCJpYXQiOjE3ODIwNTk2NzAsImV4cCI6MTc4MjkyMzY3MH0.D9aLogIzu7H6vT-IKznEdQ2ptw1V_mgOi60_foHuBbo',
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

  @Cron(CronExpression.EVERY_MINUTE)
  upsertUsersFacebook() {
    return this.connection.query(`
        INSERT INTO users_facebook (uid, phone_number, username)
        SELECT c.user_uid, c.phone_number, c.username
        FROM comments c
        WHERE c.phone_number IS NOT NULL
      ON CONFLICT (uid) DO NOTHING`);
  }
}
