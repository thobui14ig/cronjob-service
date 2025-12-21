import { Module } from '@nestjs/common';
import { ProxyRepository } from './proxy-repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProxyEntity } from '@domain/entities/proxy.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ProxyEntity])],
  providers: [ProxyRepository],
  exports: [ProxyRepository],
})
export class ProxyRepositoryModule {}
