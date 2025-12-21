import { RedisService } from '@infrastructure/redis/redis.service';
import { CookieRepository } from '@infrastructure/repositories/cookie-repository/cookie-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { Injectable } from '@nestjs/common';
import { LoadResource } from './auto-load-resource-usecase.i';

@Injectable()
export class AutoLoadResourceUseCase {
  isRunning = false;
  constructor(
    private readonly proxyRepository: ProxyRepository,
    private readonly tokenRepository: TokenRepository,
    private readonly cookieRepository: CookieRepository,
    private readonly redisService: RedisService,
  ) {}

  async execute() {
    try {
      if (this.isRunning) return;
      this.isRunning = true;
      await this.loadProxy();
      await this.loadCookie();
      await this.loadToken();
    } catch (error) {
      console.log(error.message);
    } finally {
      this.isRunning = false;
    }
  }

  async loadProxy() {
    const proxies = await this.proxyRepository.getAllProxyActive();

    return this.setRedis(proxies, LoadResource.PROXY);
  }

  async loadCookie() {
    const proxies = await this.cookieRepository.getAllCookieActive();

    return this.setRedis(proxies, LoadResource.COOKIE);
  }

  async loadToken() {
    const proxies = await this.tokenRepository.getAllTokenActive();

    return this.setRedis(proxies, LoadResource.TOKEN);
  }

  setRedis(data: any, key: string) {
    return this.redisService.setJson(key, data);
  }
}
