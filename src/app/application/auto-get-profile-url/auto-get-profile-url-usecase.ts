import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { GetCommentPublicUseCase } from '@application/get-comment-public/get-comment-public';
import { GetInfoLinkUseCase } from '@application/get-info-link/get-info-link';
import { delay, extractFacebookId, getHttpAgent } from '@common/utils/helper';
import { LinkType } from '@domain/entities/links.entity';
import { ProxyType } from '@domain/entities/proxy.entity';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { FacebookService } from '@infrastructure/services/facebook-service';
import { Injectable, Logger } from '@nestjs/common';
import fetch from 'node-fetch';

const MAX_RETRY_GET_INFO = 5;
const RETRY_DELAY_MS = 300;

@Injectable()
export class AutoGetProfileUrlUseCase {
  private readonly logger = new Logger(AutoGetProfileUrlUseCase.name);

  isRunning: boolean = false;
  constructor(
    private linkRepository: LinkRepository,
    private facebookService: FacebookService,
    private getInfoUseCase: GetInfoLinkUseCase,
    private getCommentPublicUseCase: GetCommentPublicUseCase,
    private readonly proxyRepository: ProxyRepository,
  ) {}

  async execute(): Promise<void> {
    if (this.isRunning) return;

    this.isRunning = true;

    try {
      const links = await this.linkRepository.getLinksWithoutProfile();
      if (!links.length) return;
      this.logger.error({
        message: `Có ${links.length} link chưa lấy info`,
      });
      const CONCURRENCY = 1;

      for (let i = 0; i < links.length; i += CONCURRENCY) {
        const batch = links.slice(i, i + CONCURRENCY);

        await Promise.all(
          batch.map((link) =>
            this.handleLink(link).catch(async (err) => {
              this.logger.error({
                message: 'handleLink error',
                linkId: link.id,
                error: err.message,
              });
              if (
                err.message.includes(
                  'duplicate key value violates unique constraint',
                )
              ) {
                console.log('delete link', link.id);
                return await this.linkRepository.deleteLinkById(link.id);
              }
            }),
          ),
        );
      }
    } catch (error) {
      console.error('[AutoGetProfileUrlUseCase] execute error:', error);
    } finally {
      this.isRunning = false;
    }
  }

  private async handleLink(link: any): Promise<void> {
    try {
      const profile = await this.resolveProfileWithRetry(link.linkUrl, 3);

      if (!profile) return;

      if (profile?.type === LinkType.DIE) {
        await this.markDie(link);
        return;
      }

      // if (!profile?.postId) {
      //   await this.markUndefined(link);
      //   return;
      // }
      if (profile?.postId) {
        const isDuplicate = await this.isDuplicateLink(
          profile.postId,
          link.userId,
        );
        if (isDuplicate) {
          await this.linkRepository.deleteLinkById(link.id);
          return;
        }
      }

      await this.updateLinkEntity(link, profile);
      const result = await this.linkRepository.updateProfile(
        link.id,
        link.userId,
        {
          linkName: link.linkName,
          type: link.type,
          process: link.process,
          postId: link.postId,
          content: link.content,
          postIdV1: link.postIdV1,
        },
      );
      if (!result.affected) {
        this.logger.warn(`Skip profile update for deleted link ${link.id}`);
      }
    } catch (error) {
      console.error(
        `[AutoGetProfileUrlUseCase] handleLink error (linkId=${link.id})`,
        error.message,
      );

      if (
        error.message.includes('duplicate key value violates unique constraint')
      ) {
        console.log('delete link', link.id);
        await this.linkRepository.deleteLinkById(link.id);
      }
    }
  }

  private async resolveProfileWithRetry(
    url: string,
    maxRetry = 3,
  ): Promise<any> {
    let lastProfile = null;

    for (let i = 0; i < maxRetry; i++) {
      const profile = await this.resolveProfile(url);
      console.log(url);
      console.log(profile);
      lastProfile = profile;

      if (profile?.type !== LinkType.DIE) {
        return profile; // OK thì return luôn
      }

      console.log(`Retry resolveProfile lần ${i + 1}`);
      await delay(1000); // tránh spam (1s)
    }

    return lastProfile; // vẫn DIE sau 3 lần
  }

  async resolveProfile(url: string) {
    let postId = null;

    if (url.includes('permalink.php?story_fbid')) {
      console.log('Là dạng link permalink.php?story_fbid');
      postId = extractFacebookId(url);
    } else {
      console.log('Không phải là dạng link permalink.php?story_fbid');
      postId = await this.getIdLinkByIMTA(url);
      // if (postId == 'PRIVATE') {
      //   return {
      //     type: LinkType.PRIVATE,
      //     name: '',
      //     postId: null,
      //     content: '',
      //     pageId: '',
      //   };
      // }
      // if (postId) {
      //   return {
      //     type: LinkType.PUBLIC,
      //     name: '',
      //     postId: postId,
      //     content: '',
      //     pageId: '',
      //   };
      // }
    }
    console.log('getIdLinkByIMTA', postId);
    if (!postId) {
      postId = await this.getIdByAlolike(url);
    }
    if (!postId) {
      postId = await this.getIdByMkt(url);
    }
    if (postId) {
      const hasPublicComment = await this.hasPublicComment(postId);

      return {
        type: hasPublicComment ? LinkType.PUBLIC : LinkType.PRIVATE,
        name: '',
        postId: postId,
        content: '',
        pageId: '',
      };
    } else {
      this.logger.error({
        message: 'Không tìm được postId',
        url,
      });
      return { type: LinkType.UNDEFINED };
    }
    //else {
    //   return {
    //     type: LinkType.PRIVATE,
    //     name: '',
    //     postId: postId1,
    //     content: '',
    //     pageId: '',
    //   };
    // }

    // if (!postId) {
    //   this.logger.error({
    //     message: 'Không tìm được postId',
    //     url,
    //   });
    //   return { type: LinkType.UNDEFINED };
    // }

    // const info = await this.retryGetLinkInfo(postId);
    // if (!info?.id) {
    //   return { type: info?.linkType ?? LinkType.UNDEFINED };
    // }
  }

  async getIdForLinkShare(url: string) {
    try {
      const proxy = await this.proxyRepository.getRandomProxy(
        ProxyType.GET_CMT,
        LoadResource.PROXY_CMT,
      );
      const httpsAgent = getHttpAgent(proxy);

      const MAX_RETRY = 5;

      for (let attempt = 1; attempt <= MAX_RETRY; attempt++) {
        try {
          const res = await fetch('https://id.traodoisub.com/api.php', {
            agent: proxy ? httpsAgent : undefined,
            headers: {
              accept: '*/*',
              'accept-language': 'en-US,en;q=0.9',
              'content-type': 'application/x-www-form-urlencoded',
              priority: 'u=1, i',
              'x-ganly':
                '5--L_DkhKqri-2WEiY7qNmCmXStS0jBjG3qNlbYNW2uHn6_goXLFXs1L-N2dXn3vD2iQ3oB1es1y7vqtMOpPkPggxqjEzmAhyy3g6MryKgN1lP6v7P25xynUbPHozz16RA',
              cookie:
                'cf_clearance=mq5x966IaHatKrd8dEDOKenj6NniK3iixX23YSB3e_k-1790982362-1.2.1.1-YdVJjN_LKlyr7JWHSy_wsmS3hXAzJqax907AIuue4GwI5BRY0gV4ueTy9LAwJ93cwqtjoZRNhVVF9Po0ntNNIPFhEsnL9URh2Q_iGBH38sBT1t.ph9NSLNusdyaTQVsRwlLEcbYQKRJpwTZlxY9GUcQ3XpaDXrEtFVCHk0nb_J7nz3vj_iQSyZprefrvdoXNWwFT2WhHUBtSOXkZSnitkg4099NE59cafcYrNgFi2Kt1IWmX_SYGDos2I.y9ENiepU64vd5typhCrZTMFO40sOYdJwz8plXwCfAGdEdQJ8cm1to7XrXZDHiguNNvqYwfwmcjPT9v3.cMPJmAfKIK2V3yNUI3SJrzqqdP4DxWwv7rMj9zvd6cbCqGZFFLlE7KvHKj9.zP3xGGZOD8bupJIb6.bxEIDmcuWSjswUoJUS6b.bwJNnkNvJx9XbtHZ.62DcHd3qxZceUYD4VERpRp868stWtuV0czG8q2IV0lwYYa_YFBxnInF5FRFc8gm11xMvzHsD7yqidHohQ1DplTOA',
              Referer: 'https://id.traodoisub.com/',
            },
            body: `link=${url}`,
            method: 'POST',
          });

          const result = await res.json();

          if (result?.success === 200) {
            return result.post_id;
          }

          console.log(
            `Attempt ${attempt}/${MAX_RETRY} failed. Success: ${result}`,
            result,
          );
          if (
            result.code == 400 &&
            result.error == 'Link không tồn tại hoặc chưa để chế độ công khai!!'
          ) {
            return 'PRIVATE';
          }
        } catch (err) {
          console.log(`Attempt ${attempt}/${MAX_RETRY} error:`, err);
        }

        // Không sleep sau lần retry cuối
        if (attempt < MAX_RETRY) {
          await new Promise((resolve) => setTimeout(resolve, 5000)); // đợi 1 giây
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  async getIdLinkByIMTA(url: string) {
    try {
      const encodedUrl = encodeURIComponent(url);
      const MAX_RETRY = 3;

      for (let attempt = 1; attempt <= MAX_RETRY; attempt++) {
        try {
          const sid = await this.getId();
          console.log('sid', sid);
          const res = await fetch(
            'https://imta.edu.vn/wp-admin/admin-ajax.php',
            {
              headers: {
                accept: '*/*',
                'accept-language': 'en-US,en;q=0.9',
                'content-type':
                  'application/x-www-form-urlencoded; charset=UTF-8',
                priority: 'u=1, i',
                'x-requested-with': 'XMLHttpRequest',
                cookie:
                  '_gcl_au=1.1.1902548493.1790982597; _ga=GA1.1.1797701944.1790982597; _tt_enable_cookie=1; _ttp=01M3ZE3B20WD56288JDASTSZB5_.tt.2.1790982597696; _fbp=fb.2.1790982597719.522662266446961417; wordpress_test_cookie=WP%20Cookie%20check; _ga_CP1PXYVPJR=GS2.1.s1791040970$o3$g0$t1791040970$j60$l0$h0; imta_realuser=1; ttcsid=1791040970924::4c4Cych4lKtnkujex2ky.3.1791040993317.0::1.-2374.0::22389.4.157.1120::18375.6.1057; ttcsid_CR0TB6JC77U8E82MUF00=1791040970924::oo8gZeE0iB4DWXNQGM-t.2.1791040993317.1',
                Referer:
                  'https://imta.edu.vn/cong-cu-lay-id-bai-viet-fanpage-facebook/',
              },
              body: `action=imta_find_post_id&url=${encodedUrl}&nonce=${sid}`,
              method: 'POST',
            },
          );

          const resultText = await res.text();
          const result = JSON.parse(resultText);
          if (result?.success) {
            return result?.data?.id;
          }

          console.log(
            `Attempt ${attempt}/${MAX_RETRY} failed. Success: ${result}`,
            result,
          );
        } catch (err) {
          console.log(`Attempt ${attempt}/${MAX_RETRY} error:`);
        }

        // Không sleep sau lần retry cuối
        if (attempt < MAX_RETRY) {
          await new Promise((resolve) => setTimeout(resolve, 5000)); // đợi 1 giây
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  async getId() {
    try {
      const res = await fetch(
        'https://imta.edu.vn/cong-cu-lay-id-bai-viet-fanpage-facebook/' +
          '?t=' +
          Date.now(),
        {
          headers: {
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'accept-language': 'en-US,en;q=0.9',
            'cache-control': 'max-age=0',
            'if-modified-since': 'Sun, 04 Oct 2026 09:42:13 GMT',
            priority: 'u=0, i',
            'upgrade-insecure-requests': '1',
            cookie:
              '_gcl_au=1.1.1902548493.1790982597; _ga=GA1.1.1797701944.1790982597; _tt_enable_cookie=1; _ttp=01M3ZE3B20WD56288JDASTSZB5_.tt.2.1790982597696; _fbp=fb.2.1790982597719.522662266446961417; wordpress_test_cookie=WP%20Cookie%20check; imta_realuser=1; _ga_CP1PXYVPJR=GS2.1.s1791112316$o7$g1$t1791112498$j60$l0$h0; ttcsid=1791112316256::0-jeSUfkLvj1wdmQroYY.5.1791112536393.0::1.181725.182735::220130.14.130.1118::208404.13.945; ttcsid_CR0TB6JC77U8E82MUF00=1791112316255::LQAacNUH39L7yRAwP4-m.4.1791112536393.1',
            Referer: 'https://www.google.com/',
          },
          body: null,
          method: 'GET',
        },
      );
      const result = await res.text();
      const match = result.match(/"nonce"\s*:\s*"([^"]+)"/);

      const nonce = match ? match[1] : null;

      return nonce;
    } catch (error) {
      return null;
    }
  }

  async getIdByMkt(url: string) {
    try {
      const res = await fetch('https://mktsoftware.vn/api/fbuid', {
        headers: {
          accept: 'application/json',
          'accept-language': 'en-US,en;q=0.9',
          'content-type': 'application/json',
          priority: 'u=1, i',
          'x-csrf-token': 'KCLriwenaPHEI96PX41ktFR6dPRwV7xOong8D6Pf',
          cookie:
            'XSRF-TOKEN=eyJpdiI6IlozcGI3eERxQWo4NVBxd1ZYWXpqdVE9PSIsInZhbHVlIjoibENjcUs2emQydXZUOU9pVkZzUDM5cGNqL3lib3ZQZmFwTUlVY2pGTlNpOU9VaHh6U25LZ2U5L0lYVkpQR2xDK3NWZHQwdFJDbUNxVkR1NUlJaHBpRm44SS9MOExWRHlpMUhDUXNERkMyUEtDRFhMamxsU1lENzFpT3ptUGhWUUsiLCJtYWMiOiIxZTU2ZGJkZmVhOTMyYWRhZmU0NDE5Y2FiY2Q1NmYxNWQxYzY5YTc1MWEwOThlMGI0NjI1MGFkMjRhZDRjNGMzIiwidGFnIjoiIn0%3D; mkt_session=eyJpdiI6InJWV1VoRG5Jc1RwSnJRNXRZSWRPRXc9PSIsInZhbHVlIjoiY3RvMWFXWmZMZTY4N0wvbmVXMWJCbzNSS2VQemZjNGFLc1pyem9OclpOaTBiVGxYNjN1bmYzbDBHL2ROUUQ0NEd4M0F2alp3by9VY1Z4dmtab1pMSjJZZG13ZFdnV09ISVNLWjQxVWhMNGVLak5GVjM5dlA4czFRd1JrYnI1dXgiLCJtYWMiOiIyMDcxODczY2YyNDUwZTYzNzAzYmIzMTkzMWFjMTRmZTM1MTdlZTk1MzM1MDY1YWRjOGRlNmYzYTE2NTkwYzk0IiwidGFnIjoiIn0%3D; _gcl_au=1.1.2065238996.1791110129; _ga_4PPZCEKQMG=GS2.1.s1791110129$o1$g0$t1791110129$j60$l0$h0; _ga=GA1.1.1015341377.1791110129; _ga_5XQCQH5M82=GS2.1.s1791110129$o1$g0$t1791110129$j60$l0$h264356390; twk_idm_key=gSrbgbGuQGrQsBgzrkMFg; TawkConnectionTime=0; twk_uuid_699fad6e42971f1c3a85fb78=%7B%22uuid%22%3A%221.7xblOJ1ruO8T3EcOgULX60tBolpn01ayejDR88b6n4d4AfDQKq3hfHYnzvyiyXHtau914hGWGbXrR4lNt3d4szwWdXaCEHClMerdjZZ372jE0WKRUJH8qxEA%22%2C%22version%22%3A3%2C%22domain%22%3A%22mktsoftware.vn%22%2C%22ts%22%3A1791110131169%7D',
          Referer: 'https://mktsoftware.vn/fbuid',
        },
        body: `{"link":"${url}"}`,
        method: 'POST',
      });
      const result = await res.json();
      return result?.id;
    } catch (error) {
      return null;
    }
  }

  async getIdByAlolike(url: string) {
    try {
      const res = await fetch(
        `https://alolike.vn/api/v1/tools/get-uidv3?link=${encodeURIComponent(url)}`,
        {
          headers: {
            accept: 'application/json',
            'accept-language': 'en-US,en;q=0.9',
            priority: 'u=1, i',
            cookie:
              '_ga_B9NQV4B1NF=GS2.1.s1791189763$o1$g0$t1791189763$j60$l0$h0; _ga=GA1.1.377600792.1791189763',
            Referer: 'https://alolike.vn/get-id-fb/',
          },
          body: null,
          method: 'GET',
        },
      );
      const result = await res.json();
      return result?.data?.id;
    } catch (error) {
      console.error('getIdByAlolike error:', error);
      return null;
    }
  }

  private async retryGetLinkInfo(postId: string) {
    let info: any = null;

    for (let attempt = 1; attempt <= MAX_RETRY_GET_INFO; attempt++) {
      info = await this.getInfoUseCase.getInfoLink(postId);

      if (info?.linkType !== 'Die') {
        return info;
      }

      await this.sleep(RETRY_DELAY_MS);
    }

    return info;
  }

  private async hasPublicComment(postId: string): Promise<boolean> {
    const response = await this.getCommentPublicUseCase.getCmtPublic(postId);

    return Boolean(response?.hasData);
  }

  private async updateLinkEntity(link: any, profile: any) {
    if (!link.linkName) {
      link.linkName = profile.name;
    }

    link.type = profile.type;
    link.process = profile.type !== LinkType.UNDEFINED;
    link.postId = profile.postId;
    link.content = profile.content;

    // if (profile.type !== LinkType.UNDEFINED) {
    //   link.delayTime = DEFAULT_DELAY_TIME;
    // }

    if (profile.type === LinkType.PUBLIC && profile.postId) {
      link.postIdV1 = await this.facebookService.getPostIdPublicV1(
        link.linkUrl,
      );
    }
    // if (profile.type === LinkType.PRIVATE && profile.postId) {
    //   link.postIdV1 = this.facebookService.getPostIdPrivateV1(link.linkUrl);
    // }
  }

  private async isDuplicateLink(
    postId: string,
    userId: number,
  ): Promise<boolean> {
    return Boolean(await this.linkRepository.getLinkByUser(postId, userId));
  }

  private async markUndefined(link: any): Promise<void> {
    const result = await this.linkRepository.updateProfile(
      link.id,
      link.userId,
      {
        type: LinkType.UNDEFINED,
        process: false,
      },
    );
    if (!result.affected) {
      this.logger.warn(`Skip profile update for deleted link ${link.id}`);
    }
  }

  private async markDie(link: any): Promise<void> {
    const result = await this.linkRepository.updateProfile(
      link.id,
      link.userId,
      {
        type: LinkType.DIE,
        process: false,
      },
    );
    if (!result.affected) {
      this.logger.warn(`Skip profile update for deleted link ${link.id}`);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}
