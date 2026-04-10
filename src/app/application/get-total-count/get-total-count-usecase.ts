import { LinkEntity } from '@domain/entities/links.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';

@Injectable()
export class GetTotalCountUseCase {
  isRunning = false;
  fbUrl = 'https://www.facebook.com';
  fbGraphql = `https://www.facebook.com/api/graphql`;

  constructor(
    private readonly httpService: HttpService,
    private readonly proxyRepository: ProxyRepository,
    private readonly linkRepository: LinkRepository,
  ) {}

  async execute() {
    if (this.isRunning) {
      return;
    }
    this.isRunning = true;
    try {
      // const postsStarted = await this.linkRepository.getAllLinkProcessTotal();
      // const groupPost = groupPostsByType(postsStarted || []);
      // const processLinkPublic = async (link: LinkEntity) => {
      //   try {
      //     const res = await this.getCountLikePublic(link, 0);
      //     const totalCount = res?.totalCount;
      //     const totalLike = res?.totalLike;
      //     const input: any = {
      //       id: link.id,
      //     };
      //     if (!isNullOrUndefined(totalCount)) {
      //       input.totalCmt = totalCount;
      //     }
      //     if (!isNullOrUndefined(totalLike)) {
      //       input.totalLike = totalLike;
      //     }
      //     await this.linkRepository.save(input);
      //   } catch (error) {
      //     console.log(
      //       '🚀 ~ MonitoringService ~ processLinksPulic ~ error:',
      //       error?.message,
      //     );
      //   }
      // };
      // const processLinksPulic = async () => {
      //   const links = groupPost.public ?? [];
      //   const batchSize = 10;
      //   for (let i = 0; i < links.length; i += batchSize) {
      //     const batch = links.slice(i, i + batchSize);
      //     await Promise.all(batch.map((link) => processLinkPublic(link)));
      //   }
      // };
      // return await Promise.all([processLinksPulic()]);
    } catch (error) {
    } finally {
      this.isRunning = false;
    }
  }

  async getCountLikePublic(link: LinkEntity, type: number) {
    // const MAX_RETRIES = type == 0 ? 5 : 10;
    // let attempt = 0;
    // while (attempt < MAX_RETRIES) {
    //   const result = await Promise.race([
    //     this.getTotalCountPublic(link),
    //     delay(5000),
    //   ]).catch(() => null);
    //   if (result?.totalCount !== null && result?.totalCount !== undefined) {
    //     return { totalCount: result?.totalCount, totalLike: result?.totalLike };
    //   }
    //   attempt++;
    //   if (attempt < MAX_RETRIES) {
    //     // Thêm delay giữa các lần thử (ví dụ 1 giây)
    //     await new Promise((res) => setTimeout(res, 1000));
    //   }
    // }
    // // Nếu thử 3 lần mà vẫn null thì trả về null
    // return { totalCount: null, totalLike: null };
  }

  // async getTotalCountPublic(link: LinkEntity) {
  //   const proxy = await this.proxyRepository.getRandomProxy();

  //   const res = {
  //     totalCount: null,
  //     totalLike: null,
  //   };

  //   try {
  //     if (!proxy) {
  //       return res;
  //     }
  //     const httpsAgent = getHttpAgent(proxy);
  //     const userAgent = faker.internet.userAgent();

  //     const response = await firstValueFrom(
  //       this.httpService.get(
  //         `https://www.facebook.com/watch/live/?ref=watch_permalink&v=${link.postId}`,
  //         {
  //           timeout: 5000,
  //           headers: {
  //             accept:
  //               'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
  //             'accept-language': 'en-US,en;q=0.9,vi;q=0.8',
  //             'cache-control': 'max-age=0',
  //             dpr: '1',
  //             priority: 'u=0, i',
  //             'sec-ch-prefers-color-scheme': 'light',
  //             'sec-ch-ua':
  //               '"Chromium";v="136", "Google Chrome";v="136", "Not.A/Brand";v="99"',
  //             'sec-ch-ua-full-version-list':
  //               '"Chromium";v="136.0.7103.93", "Google Chrome";v="136.0.7103.93", "Not.A/Brand";v="99.0.0.0"',
  //             'sec-ch-ua-mobile': '?0',
  //             'sec-ch-ua-model': '""',
  //             'sec-ch-ua-platform': '"Windows"',
  //             'sec-ch-ua-platform-version': '"10.0.0"',
  //             'sec-fetch-dest': 'document',
  //             'sec-fetch-mode': 'navigate',
  //             'sec-fetch-site': 'same-origin',
  //             'sec-fetch-user': '?1',
  //             'upgrade-insecure-requests': '1',
  //             'user-agent': userAgent,
  //             'viewport-width': '856',
  //             cookie:
  //               'sb=IpN2Z63pdgaswLIv6HwTPQe2; ps_l=1; ps_n=1; datr=Xr4NaIxUf5ztTudh--LM1AJd; ar_debug=1; fr=1UkVxZvyucxVG78mk.AWevqY9nf_vHWJzPoe3hBWtadWsJ80XJ0HFGnqPtdNh439ijAVg.BoHzIp..AAA.0.0.BoH3O0.AWfmrWmPXac1pUoDOR6Hlr4s3r0; wd=856x953',
  //             'Referrer-Policy': 'origin-when-cross-origin',
  //           },
  //           httpsAgent,
  //         },
  //       ),
  //     );

  //     const htmlContent = response.data;
  //     if (link.postIdV1) {
  //       const { totalComment, totalLike } =
  //         (await getCommentCountAndLike(htmlContent, link.postIdV1)) || {};
  //       res.totalCount = totalComment;
  //       res.totalLike = totalLike;
  //     }
  //     if (
  //       isNullOrUndefined(res.totalCount) &&
  //       isNullOrUndefined(res.totalLike)
  //     ) {
  //       const matchComment = htmlContent.match(/"total_count":(\d+)/);
  //       if (matchComment && matchComment[1]) {
  //         res.totalCount = matchComment[1];
  //       }
  //       if (!res.totalCount) {
  //         const matchComment = htmlContent.match(/"total_comment_count":(\d+)/);
  //         if (matchComment && matchComment[1]) {
  //           res.totalCount = matchComment[1];
  //         }
  //       }

  //       const matchLike = htmlContent.match(
  //         /"reaction_count":\{"count":(\d+),/,
  //       );
  //       if (matchLike && matchLike[1]) {
  //         res.totalLike = matchLike[1];
  //       }
  //       if (!res.totalLike) {
  //         const matchLike2 = htmlContent.match(/"likers":\{"count":(\d+)}/);
  //         if (matchLike2 && matchLike2[1]) {
  //           res.totalLike = matchLike2[1];
  //         }
  //       }
  //     }

  //     return res;
  //   } catch (error) {}
  // }
}
