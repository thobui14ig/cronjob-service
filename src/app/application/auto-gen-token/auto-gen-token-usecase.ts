import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { ApiResponse } from './auto-gen-token.i';

const accFbs = [
  {
    uid: '61588646562073',
    password: 'X7aMC5LiTdNI',
  },
  {
    uid: 'buithanhtho23ig@gmail.com',
    password: 'Thitanh98@',
  },
  {
    uid: '61581313836474',
    password: 'rZ4FLwfUT3Te',
  },
  {
    uid: '61555769558309',
    password: 'BmnH3IJ41wDK',
  },
  {
    uid: '61586385891658',
    password: 'uC2vsgdyGpoz',
  },
  {
    uid: '61590726086525',
    password: 'IZsQJGnVaC',
  },
];

@Injectable()
export class AutoGenTokenUseCase {
  isRunning = false;
  genTokenService: string;

  constructor(
    private readonly tokenRepository: TokenRepository,
    private config: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.genTokenService = this.config.get<string>('GEN_TOKEN_SERVICE');
    console.log(this.genTokenService);
  }

  async execute() {
    const listTokens = [];
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const url = `http://${this.genTokenService}/facebook/login`;

      for (const body of accFbs) {
        const res = await firstValueFrom(
          this.httpService.post<ApiResponse>(url, body),
        );
        if (res.data.success) {
          const input = {
            tokenValue: res.data.data.original_token.access_token,
            tokenValueV1: res.data.data.original_token.access_token,
            cookie: res.data.data.cookies.string,
            type: 2,
          };
          listTokens.push(input);
        }
      }
    } catch (error) {
      console.log(error.message);
    } finally {
      this.isRunning = false;
      if (listTokens.length > 0) {
        // await this.tokenRepository.deleteAll();
        return this.tokenRepository.save(listTokens);
      }
    }
  }
}
