import { AutoLoadResourceUseCase } from '@application/auto-load-resource/auto-load-resource-usecase';
import { CookieStatus } from '@domain/entities/cookie.entity';
import { CookieRepository } from '@infrastructure/repositories/cookie-repository/cookie-repository';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class MarkCookieInactiveUseCase {
  constructor(
    private readonly cookieRepository: CookieRepository,
    private readonly autoLoadResourceUseCase: AutoLoadResourceUseCase,
  ) {}

  async execute(cookieId: number) {
    const result = await this.cookieRepository.updateStatusById(
      cookieId,
      CookieStatus.INACTIVE,
    );
    if (!result.affected) {
      throw new NotFoundException(`Cookie ${cookieId} not found`);
    }

    await this.autoLoadResourceUseCase.loadCookie();
  }
}
