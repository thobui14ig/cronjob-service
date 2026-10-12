import { RedisService } from '@infrastructure/redis/redis.service';
import { CookieRepository } from '@infrastructure/repositories/cookie-repository/cookie-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { Injectable } from '@nestjs/common';
import { LoadResource } from './auto-load-resource-usecase.i';
import { ProxyType } from '@domain/entities/proxy.entity';
import { DataSource } from 'typeorm';
import { LinkRepository } from '@infrastructure/repositories/link-repository/link-repository';

@Injectable()
export class AutoLoadResourceUseCase {
  isRunning = false;
  constructor(
    private readonly proxyRepository: ProxyRepository,
    private readonly tokenRepository: TokenRepository,
    private readonly cookieRepository: CookieRepository,
    private readonly linkRepository: LinkRepository,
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
      await this.loadPostByPage();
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

  async loadPostByPage() {
    const links = await this.linkRepository.getPostByPageStarted();
    return this.setRedis(links, LoadResource.LINKS_BY_PAGE);
  }

  async loadCookie() {
    const proxies = await this.cookieRepository.getAllCookieActive();

    return this.setRedis(proxies, LoadResource.COOKIE);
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
