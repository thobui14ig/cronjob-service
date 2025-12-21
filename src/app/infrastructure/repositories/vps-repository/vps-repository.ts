import { VpsEntity, VpsStatus } from '@domain/entities/vps.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@Injectable()
export class VpsRepository {
  constructor(
    @InjectRepository(VpsEntity)
    private repo: Repository<VpsEntity>,
  ) {}

  getVpsLive() {
    return this.repo.find({
      where: {
        status: VpsStatus.Live,
      },
    });
  }
}
