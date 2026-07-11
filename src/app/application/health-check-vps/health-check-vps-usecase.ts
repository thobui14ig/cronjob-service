import { VpsStatus } from '@domain/entities/vps.entity';
import { VpsRepository } from '@infrastructure/repositories/vps-repository/vps-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class HealthCheckVpsUsecase {
  constructor(
    private readonly vpsRepository: VpsRepository,
    private readonly httpService: HttpService,
  ) {}

  async execute() {
    const vpss = await this.vpsRepository.findAll();

    for (const vps of vpss as any) {
      try {
        try {
          const response = await firstValueFrom(
            this.httpService.get(`http://${vps.ip}:${vps.port}/health-check`),
          );
          const { status, speed } = response.data;
          vps.status = status ? VpsStatus.Live : VpsStatus.Die;
          vps.speed = speed;
        } catch (e) {
          vps.status = VpsStatus.Die;
          vps.speed = 0;
        }

        await this.vpsRepository.update(vps.id, {
          status: vps.status,
          speed: vps.speed,
        });
        await this.vpsRepository.updateVpsStatis(vps.id, vps.speed);
      } catch (error) {}
    }
  }
}
