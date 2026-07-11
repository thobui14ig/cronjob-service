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
  ) {
    this.updateVpsStatis(1, 0.13)
  }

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
    return this.connection.query(
      `INSERT INTO vps_statistical (vps_id, value)
        VALUES ($1, ARRAY[$2::double precision])
        ON CONFLICT (vps_id)
        DO UPDATE
        SET value = (
            SELECT
                CASE
                    WHEN cardinality(vps_statistical.value) < 100
                        THEN vps_statistical.value || ARRAY[$2::double precision]
                    ELSE
                        vps_statistical.value[2:100] || ARRAY[$2::double precision]
                END
        );`,
      [vpsId, value],
    );
  }
}
