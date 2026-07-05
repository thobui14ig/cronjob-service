/* eslint-disable @typescript-eslint/no-var-requires */
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { FacebookService } from '@infrastructure/services/facebook-service';
import { Injectable } from '@nestjs/common';

@Injectable()
export class CheckProxyBlockUseCase {
  isRunning = false;

  constructor(
    private facebookService: FacebookService,
    private proxyRepository: ProxyRepository,
  ) {}

  async execute() {}
}
