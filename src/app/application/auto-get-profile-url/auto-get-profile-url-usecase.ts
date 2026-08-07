import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { GetCommentPublicUseCase } from '@application/get-comment-public/get-comment-public';
import { GetInfoLinkUseCase } from '@application/get-info-link/get-info-link';
import { delay, getHttpAgent } from '@common/utils/helper';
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

      this.updateLinkEntity(link, profile);
      await this.linkRepository.save(link);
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
    // const postId = extractFacebookId(url);
    const postId1 = await this.getIdForLinkShare(url);
    if (postId1 == 'PRIVATE') {
      return {
        type: LinkType.PRIVATE,
        name: '',
        postId: null,
        content: '',
        pageId: '',
      };
    }
    console.log('postId1', postId1);
    if (postId1) {
      return {
        type: LinkType.PUBLIC,
        name: '',
        postId: postId1,
        content: '',
        pageId: '',
      };
    }

    if (!postId1) {
      const postId2 = await this.getIdLinkByIMTA(url);
      console.log('postId2', postId2);

      if (postId2) {
        const hasPublicComment = await this.hasPublicComment(postId2);

        return {
          type: hasPublicComment ? LinkType.PUBLIC : LinkType.PRIVATE,
          name: '',
          postId: postId2,
          content: '',
          pageId: '',
        };
      }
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
              'sec-ch-ua':
                '"Not;A=Brand";v="8", "Chromium";v="150", "Google Chrome";v="150"',
              'sec-ch-ua-mobile': '?1',
              'sec-ch-ua-platform': '"Android"',
              'sec-fetch-dest': 'empty',
              'sec-fetch-mode': 'cors',
              'sec-fetch-site': 'same-origin',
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
      const proxy = await this.proxyRepository.getRandomProxy(
        ProxyType.GET_INFO,
        LoadResource.PROXY_INFO,
      );
      const httpsAgent = getHttpAgent(proxy);

      const MAX_RETRY = 3;

      for (let attempt = 1; attempt <= MAX_RETRY; attempt++) {
        try {
          const res = await fetch(
            'https://imta.edu.vn/wp-admin/admin-ajax.php',
            {
              agent: proxy ? httpsAgent : undefined,
              headers: {
                accept: '*/*',
                'accept-language': 'en-US,en;q=0.9',
                'content-type':
                  'application/x-www-form-urlencoded; charset=UTF-8',
                priority: 'u=1, i',
                'sec-ch-ua':
                  '"Not;A=Brand";v="8", "Chromium";v="150", "Google Chrome";v="150"',
                'sec-ch-ua-mobile': '?0',
                'sec-ch-ua-platform': '"macOS"',
                'sec-fetch-dest': 'empty',
                'sec-fetch-mode': 'cors',
                'sec-fetch-site': 'same-origin',
                'x-requested-with': 'XMLHttpRequest',
                cookie:
                  '_gcl_au=1.1.1497555369.1784959325; _ga_CP1PXYVPJR=GS2.1.s1784959325$o1$g0$t1784959325$j60$l0$h0; _ga=GA1.1.1493440658.1784959325; _tt_enable_cookie=1; _ttp=01KYBXVNBADDA2K3NWXTDM3DTG_.tt.2; _fbp=fb.2.1784959325562.678251590448169797; ttcsid=1784959325548::MTCyDfELVArVf3irh3Q3.1.1784960622929.0::1.-1575.0::1297374.10.0.590::1297054.32.590; ttcsid_CR0TB6JC77U8E82MUF00=1784959325548::vSB3fzTVFx8UT1NPSUsC.1.1784960622929.1',
                Referer:
                  'https://imta.edu.vn/cong-cu-lay-id-bai-viet-fanpage-facebook/',
              },
              body: 'action=imta_find_post_id&url=https%3A%2F%2Fwww.facebook.com%2Freel%2F1682932069402592&nonce=85ebba6048',
              method: 'POST',
            },
          );

          const resultText = await res.text();
          const result = JSON.parse(resultText);
          console.log(result);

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

  private updateLinkEntity(link: any, profile: any): void {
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
      link.postIdV1 = this.facebookService.getPostIdPublicV1(link.linkUrl);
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
    link.type = LinkType.UNDEFINED;
    link.process = false;
    await this.linkRepository.save(link);
  }

  private async markDie(link: any): Promise<void> {
    link.type = LinkType.DIE;
    link.process = false;
    await this.linkRepository.save(link);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}
