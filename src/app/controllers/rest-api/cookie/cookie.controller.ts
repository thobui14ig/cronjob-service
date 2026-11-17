import { MarkCookieInactiveUseCase } from '@application/mark-cookie-inactive/mark-cookie-inactive.usecase';
import { BadRequestException, Body, Controller, Post } from '@nestjs/common';

@Controller('cookie')
export class CookieController {
  constructor(
    private readonly markCookieInactiveUseCase: MarkCookieInactiveUseCase,
  ) {}

  @Post('inactive')
  async markInactive(@Body() body: { cookieId?: number }) {
    const cookieId = Number(body?.cookieId);
    console.log(22222, cookieId);
    if (!Number.isInteger(cookieId) || cookieId <= 0) {
      throw new BadRequestException('cookieId must be a positive integer');
    }

    await this.markCookieInactiveUseCase.execute(cookieId);
    return { success: true };
  }
}
