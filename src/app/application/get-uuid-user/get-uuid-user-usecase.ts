import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { delay, getHttpAgent } from '@common/utils/helper';
import { ProxyEntity, ProxyType } from '@domain/entities/proxy.entity';
import { CommentRepository } from '@infrastructure/repositories/comment-repository/comment-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository/proxy-repository';
import { FacebookService } from '@infrastructure/services/facebook-service';
import { Injectable, Logger } from '@nestjs/common';
import fetch from 'node-fetch';

@Injectable()
export class GetUuidUserUseCase {
  isRunning = false;
  private readonly logger = new Logger(GetUuidUserUseCase.name);
  constructor(
    private facebookService: FacebookService,
    private commentRepository: CommentRepository,
    private proxyRepository: ProxyRepository,
  ) {}

  async execute() {
    if (this.isRunning) return;
    this.isRunning = true;

    const comments = await this.commentRepository.getCommentCrawlUuid();
    console.log('Số lượng comment cần lấy uid:', comments.length);
    if (!comments.length) {
      this.isRunning = false;
      return;
    }

    const BATCH_SIZE = 100;

    try {
      for (let i = 0; i < comments.length; i += BATCH_SIZE) {
        const batch = comments.slice(i, i + BATCH_SIZE);

        await Promise.all(
          batch.map(async (comment) => {
            try {
              const uid = await this.getUuidUser(comment.userUid);
              console.log(comment.userUid, uid);
              if (uid) {
                comment.userUid = uid;
                await this.commentRepository.save(comment);
              }
            } catch (err) {
              this.logger.error({
                message: 'Lỗi xử lý 1 comment',
                userUid: comment.userUid,
                error: err.message,
              });
            }
          }),
        );

        // nếu cần delay giữa các batch (tránh bị rate limit)
        await delay(500);
      }
    } catch (error) {
      this.logger.error({
        message: 'Lấy uid user lỗi',
        response: error.response?.data,
      });
    } finally {
      this.isRunning = false;
    }
  }

  async getUuidUser(uuid: string) {
    const proxy = await this.withTimeout(() =>
      this.proxyRepository.getRandomProxy(
        ProxyType.GET_PAGE,
        LoadResource.PROXY_PAGE,
      ),
    );

    const uidPublic = await this.withTimeout(() =>
      this.facebookService.getUuidUserPublic(uuid, proxy),
    );
    if (uidPublic) return uidPublic;

    const idTraoDoiSub = await this.withTimeout(() =>
      this.getUidTraoDoiSub(uuid, proxy),
    );
    if (idTraoDoiSub) return idTraoDoiSub;
    const uidPrivate = await this.withTimeout(() =>
      this.getUidVnFarm(uuid, proxy),
    );

    if (uidPrivate) return uidPrivate;
    const id3 = await this.withTimeout(() => this.getUid3(uuid, proxy));
    if (id3) return id3;
    const idAlolike = await this.withTimeout(() =>
      this.getUidbyAlolike(uuid, proxy),
    );
    if (idAlolike) return idAlolike;
    const uidToken = await this.withTimeout(() =>
      this.facebookService.getUuidUserToken(uuid),
    );
    if (uidToken) return uidToken;

    return null;
  }

  private withTimeout<T>(operation: () => Promise<T>): Promise<T | null> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(null), 5000);
      Promise.resolve()
        .then(operation)
        .then(
          (result) => {
            clearTimeout(timer);
            resolve(result);
          },
          (error) => {
            clearTimeout(timer);
            reject(error);
          },
        );
    });
  }

  async getUidTraoDoiSub(uid: string, proxy: ProxyEntity | null) {
    try {
      const res = await fetch('https://id.traodoisub.com/api.php', {
        agent: proxy ? getHttpAgent(proxy) : undefined,
        headers: {
          accept: '*/*',
          'accept-language': 'en-US,en;q=0.9',
          'content-type': 'application/x-www-form-urlencoded',
          priority: 'u=1, i',
          'sec-ch-ua':
            '"Chromium";v="152", "Not?A_Brand";v="24", "Google Chrome";v="152"',
          'sec-ch-ua-mobile': '?1',
          'sec-ch-ua-platform': '"iOS"',
          'sec-fetch-dest': 'empty',
          'sec-fetch-mode': 'cors',
          'sec-fetch-site': 'same-origin',
          Referer: 'https://id.traodoisub.com/',
        },
        body: `link=https%3A%2F%2Fwww.facebook.com%2F${uid}%23`,
        method: 'POST',
      });
      const result = await res.json();
      return result?.id;
    } catch (error) {
      return null;
    }
  }

  async getUidVnFarm(uid: string, proxy: ProxyEntity | null) {
    try {
      const res = await fetch('https://vnfame.com/wp-admin/admin-ajax.php', {
        agent: proxy ? getHttpAgent(proxy) : undefined,
        headers: {
          accept: 'application/json, text/plain, */*',
          'accept-language': 'en-US,en;q=0.9',
          'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
          priority: 'u=1, i',
          'sec-ch-ua':
            '"Not;A=Brand";v="8", "Chromium";v="150", "Google Chrome";v="150"',
          'sec-ch-ua-mobile': '?0',
          'sec-ch-ua-platform': '"macOS"',
          'sec-fetch-dest': 'empty',
          'sec-fetch-mode': 'cors',
          'sec-fetch-site': 'same-origin',
          cookie:
            '_fbp=fb.1.1784593911344.207487326981637151; _ga_BYPD60EF9M=GS2.1.s1784593911$o1$g0$t1784593911$j60$l0$h0; _ga=GA1.2.184358462.1784593911; _gid=GA1.2.1092611659.1784593911; _gat_gtag_UA_262557656_1=1',
          Referer: 'https://vnfame.com/lay-id-facebook/',
        },
        body: `action=get_facebook_id&fb_url=https%3A%2F%2Fwww.facebook.com%2F${uid}`,
        method: 'POST',
      });
      const result = await res.json();
      return result?.data?.fb_id;
    } catch (error) {
      return null;
    }
  }

  async getUid3(uid: string, proxy: ProxyEntity | null) {
    const res = await fetch('https://socialautopro.com/api/tools', {
      agent: proxy ? getHttpAgent(proxy) : undefined,
      headers: {
        accept: '*/*',
        'accept-language': 'en-US,en;q=0.9',
        'content-type': 'application/json',
        priority: 'u=1, i',
        'sec-ch-ua':
          '"Chromium";v="152", "Not?A_Brand";v="24", "Google Chrome";v="152"',
        'sec-ch-ua-mobile': '?1',
        'sec-ch-ua-platform': '"iOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'x-csrf-token':
          'mtu55g6u.35fd89e0cc9035ba784cde2cbf1c917f.by-nGzk5pUd6b-4rRhkGQ1cL1w4k3zac1rdet_dhCF8',
        'x-requested-with': 'SocialAutoPro',
        cookie:
          '_csrf=mtu55g6u.35fd89e0cc9035ba784cde2cbf1c917f.by-nGzk5pUd6b-4rRhkGQ1cL1w4k3zac1rdet_dhCF8; __Host-next-auth.csrf-token=75b53bebe851e61f26da80187c4269ab7daf9701e567c89e8d8cdd0f53c8372a%7C65c9463b0fd01e74c92b194ad4ce90617811c2291a697af5a767ff4a97e9b17b; __Secure-next-auth.callback-url=https%3A%2F%2Fsocialautopro.com',
        Referer: 'https://socialautopro.com/tools/get-uid-facebook',
      },
      body: `{"action":"get_facebook_uid_batch","urls":["https://www.facebook.com/${uid}"]}`,
      method: 'POST',
    });
    const result = await res.json();

    return result.results?.[0]?.uid;
  }

  async getUidbyAlolike(uid: string, proxy: ProxyEntity | null) {
    const res = await fetch(
      `https://alolike.vn/api/v1/tools/get-uidv3?link=https%3A%2F%2Fwww.facebook.com%2F${uid}`,
      {
        agent: proxy ? getHttpAgent(proxy) : undefined,
        headers: {
          accept: 'application/json',
          'accept-language': 'en-US,en;q=0.9',
          priority: 'u=1, i',
          cookie:
            '_ga=GA1.1.377600792.1791189763; _ga_B9NQV4B1NF=GS2.1.s1797047850$o6$g0$t1797047850$j60$l0$h0',
          Referer: 'https://alolike.vn/get-id-fb/',
        },
        body: null,
        method: 'GET',
      },
    );
    const result = await res.json();
    return result?.data?.id;
  }
}
