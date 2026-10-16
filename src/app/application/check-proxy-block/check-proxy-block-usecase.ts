/* eslint-disable @typescript-eslint/no-var-requires */
import { SyncOldCmtUseCase } from '@application/sync-old-cmt/sync-old-cmt-usecase';
import { ProxyStatus } from '@domain/entities/proxy.entity';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { FacebookService } from '@infrastructure/services/facebook-service';
import { Injectable } from '@nestjs/common';
const proxy_check = require('proxy-check');

@Injectable()
export class CheckProxyBlockUseCase {
  isRunning = false;
  constructor(
    private facebookService: FacebookService,
    private proxyRepository: ProxyRepository,
    private proxyCheck: SyncOldCmtUseCase,
  ) {}

  async execute() {
    if (this.isRunning) return;

    this.isRunning = true;
    const proxyInActive = await this.proxyRepository.getAll();

    for (const proxy of proxyInActive) {
      const [host, port, username, password] = proxy.proxyAddress.split(':');
      const config = {
        host,
        port,
        proxyAuth: `${username}:${password}`,
      };
      proxy_check(config)
        .then(async (res) => {
          if (res) {
            proxy.status = ProxyStatus.ACTIVE;
            const result = await this.proxyCheck.checkActiveProxy(
              'pfbid0ZayFXYkwVXoDsKpMsfR32VKz6bF7yfxGWbHUYBrzuGuNL6iEmChD1uvqfh3dsjVxl',
            );
            if (!result?.edges?.length) {
              await this.proxyRepository.updateProxyDie(proxy);
            }
          } else {
            await this.proxyRepository.updateProxyDie(proxy);
          }
        })
        .catch(async () => {
          await this.proxyRepository.updateProxyDie(proxy);
        });
    }
    this.isRunning = false;
  }
}
