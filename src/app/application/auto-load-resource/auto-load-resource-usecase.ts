import { ProxyType } from '@domain/entities/proxy.entity';
import { RedisService } from '@infrastructure/redis/redis.service';
import { CookieRepository } from '@infrastructure/repositories/cookie-repository/cookie-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { LoadResource } from './auto-load-resource-usecase.i';

@Injectable()
export class AutoLoadResourceUseCase {
  isRunning = false;
  constructor(
    private readonly proxyRepository: ProxyRepository,
    private readonly tokenRepository: TokenRepository,
    private readonly cookieRepository: CookieRepository,
    private readonly redisService: RedisService,
    private readonly connection: DataSource,
  ) {}

  async execute() {
    try {
      if (this.isRunning) return;
      this.isRunning = true;
      await this.loadProxy(ProxyType.GET_CMT, LoadResource.PROXY_CMT);
      await this.loadProxy(ProxyType.GET_INFO, LoadResource.PROXY_INFO);
      await this.loadProxy(ProxyType.GET_PAGE, LoadResource.PROXY_PAGE);
      await this.loadProxy(ProxyType.GET_OLD_CMT, LoadResource.PROXY_OLD_CMT);
      await this.loadCookie();
      await this.loadToken();
      await this.loadFbNumber();
    } catch (error) {
      console.log(error.message);
    } finally {
      this.isRunning = false;
    }
  }

  async loadProxy(type: ProxyType, typeResource: LoadResource) {
    const proxies = await this.proxyRepository.getAllProxyActive(type);

    return this.setRedis(proxies, typeResource);
  }

  async loadCookie() {
    const cookies = await this.cookieRepository.getAllCookieActive();
    const cookiesByUserId = cookies.reduce<
      Record<
        string,
        { id: number; cookie: string; fbDtsg: string; jazoest: string }[]
      >
    >((grouped, { id, createdBy, cookie, fbDtsg, jazoest }) => {
      const userId = String(createdBy);
      (grouped[userId] ??= []).push({ id, cookie, fbDtsg, jazoest });
      return grouped;
    }, {});

    return this.setRedis(cookiesByUserId, LoadResource.COOKIE);
  }

  async loadToken() {
    const proxies = await this.tokenRepository.getAllTokenActive();

    return this.setRedis(proxies, LoadResource.TOKEN);
  }

  async loadFbNumber() {
    const fbNumbers = await this.connection.query(`
      select * from fb_number
    `);
    return this.setRedis(fbNumbers, LoadResource.FB_NUMBER);
  }

  setRedis(data: any, key: string) {
    return this.redisService.setJson(key, data);
  }
}
