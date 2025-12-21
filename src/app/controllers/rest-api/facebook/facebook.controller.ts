import { GetInfoUrlFromApiUseCase } from '@application/get-info-url-from-api/get-info-url-from-api-usecase';
import { Body, Controller, Post } from '@nestjs/common';

@Controller('facebook')
export class FacebookController {
  constructor(
    private readonly getInfoUrlFromApiUseCase: GetInfoUrlFromApiUseCase,
  ) {}

  @Post('/get-info')
  async getInfo(@Body() body: { url: string }) {
    return this.getInfoUrlFromApiUseCase.execute(body.url);
  }
}
