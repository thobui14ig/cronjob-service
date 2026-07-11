import { VpsEntity, VpsStatus } from '@domain/entities/vps.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

@Injectable()
export class VpsRepository {
  constructor(
    @InjectRepository(VpsEntity)
    private repo: Repository<VpsEntity>,
    private connection: DataSource,
  ) {}

  getVpsLive() {
    return this.repo.find({
      where: {
        status: VpsStatus.Live,
      },
    });
  }

  findAll() {
    return this.repo.find({
      order: {
        id: 'DESC',
      },
    });
  }

  update(id: number, dto: Partial<VpsEntity>) {
    return this.repo.update(id, dto);
  }

  updateVpsStatis(vpsId: number, value: number) {
    console.log('----------------------', vpsId, value);
    return this.connection.query(
      `INSERT INTO vps_statistical (vps_id, value)
        VALUES ($1, ARRAY[$2])
        ON CONFLICT (vps_id)
        DO UPDATE
        SET value = (
            CASE
                WHEN array_length(vps_statistical.value, 1) IS NULL
                    THEN ARRAY[EXCLUDED.value[1]]
                WHEN array_length(vps_statistical.value, 1) < 100
                    THEN vps_statistical.value || EXCLUDED.value[1]
                ELSE
                    vps_statistical.value[2:100] || EXCLUDED.value[1]
            END
        );`,
      [vpsId, value],
    );
  }
}
