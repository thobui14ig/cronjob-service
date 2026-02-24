import { delay } from '@common/utils/helper';
import { ProxyEntity, ProxyStatus } from '@domain/entities/proxy.entity';
import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@Injectable()
export class ProxyRepository {
  proxies: ProxyEntity[] = [];
  constructor(
    @InjectRepository(ProxyEntity)
    private repo: Repository<ProxyEntity>,
  ) {}

  getAll() {
    return this.repo.find();
  }

  findOne(id: number) {
    return this.repo.findOne({
      where: {
        id,
      },
    });
  }

  getAllProxyActive() {
    return this.repo.find({
      where: {
        status: ProxyStatus.ACTIVE,
        // isFbBlock: false,
      },
    });
  }

  @Cron(CronExpression.EVERY_MINUTE)
  updateProxyBlock() {
    return this.repo.update(
      { isFbBlock: false },
      { status: ProxyStatus.ACTIVE },
    );
  }

  async getRandomProxy() {
    const proxies = await this.getAllProxyActive();
    if (proxies.length === 0) {
      await delay(5000);
      return this.getRandomProxy();
    }
    const randomIndex = Math.floor(Math.random() * this.proxies?.length);
    const randomProxy = proxies[randomIndex];

    return randomProxy;
  }

  updateProxyFbBlock(proxy: ProxyEntity) {
    return this.repo.update(proxy.id, { isFbBlock: true });
  }

  updateProxyActive(proxy: ProxyEntity) {
    return this.repo.update(proxy.id, { status: ProxyStatus.ACTIVE });
  }

  updateProxyDie(proxy: ProxyEntity) {
    return this.repo.update(proxy.id, { status: ProxyStatus.IN_ACTIVE });
  }

  save(proxy: ProxyEntity) {
    const { id, ...props } = proxy;
    return this.repo.update(id, { ...props });
  }
}
