import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';

@Controller()
export class AppController {
  constructor() {}

  @Get('health-check')
  healthCheck() {
    return {
      speed: 0,
      status: 'live',
    };
  }

  @Post('restart')
  @HttpCode(HttpStatus.ACCEPTED)
  restart() {
    console.log('Restart service...');
    setTimeout(() => {
      process.exit(1);
    }, 1000);

    return {
      message: 'Service is restarting...',
    };
  }
}
