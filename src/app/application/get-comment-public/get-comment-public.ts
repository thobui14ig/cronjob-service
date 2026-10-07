import { getBodyComment, getHeaderComment } from '@application/utils';
import { getHttpAgentCrawlPost } from '@common/utils/helper';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import * as dayjs from 'dayjs';
import * as utc from 'dayjs/plugin/utc';
import { firstValueFrom } from 'rxjs';
import { IGetCmtPublicResponse } from './get-comment-public.i';

dayjs.extend(utc);
Ø
@Injectable()
export class GetCommentPublicUseCase {
  fbUrl = 'https://www.facebook.com';
  fbGraphql = `https://www.facebook.com/api/graphql`;

  constructor(
    private readonly httpService: HttpService,
    private proxyRepository: ProxyRepository,
  ) {}

  async getCmtPublic(postId: string): Promise<IGetCmtPublicResponse | null> {
    const postIdString = `feedback:${postId}`;
    const encodedPostId = Buffer.from(postIdString, 'utf-8').toString('base64');

    try {
      const headers = getHeaderComment(this.fbUrl);
      const body = getBodyComment(encodedPostId);

      const httpsAgent = getHttpAgentCrawlPost();
      const response = await firstValueFrom(
        this.httpService.post(this.fbGraphql, body, {
          headers,
          httpsAgent,
        }),
      );

      if (response.data?.errors?.[0]?.code === 1675004) {
        return this.getCmtPublic(postId);
      }
      if (!response?.data?.data?.node) {
        return {
          hasData: false,
        };
      } else {
        return {
          hasData: true,
        };
      }
    } catch (error) {
      return null;
    }
  }
}
