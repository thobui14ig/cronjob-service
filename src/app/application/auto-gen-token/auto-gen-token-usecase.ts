import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { ApiResponse } from './auto-gen-token.i';

const accFbs = [
  // {
  //   uid: '61580368163245',
  //   password: 'hosamarvir38n',
  // },
  {
    uid: '61579830145177',
    password: 'luubuchanan282j',
  },
  {
    uid: '61579658596127',
    password: 'tasinan47q',
  },
  {
    uid: '61580506732914',
    password: 'nguyenizabel772',
  },
  {
    uid: '61580085032550',
    password: 'tieucaotien47t',
  },
  {
    uid: '61580641041004',
    password: 'lachison104f',
  },
  {
    uid: '61580405038220',
    password: 'transreshta38p',
  },
  {
    uid: '61579830145177',
    password: 'luubuchanan282j',
  },
  {
    uid: '61580368163245',
    password: 'hosamarvir38n',
  },
  {
    uid: 'buithanhtho23ig@gmail.com',
    password: 'Thitanh98@',
  },
  {
    uid: '61588479217383',
    password: 'malik23',
  },
  {
    uid: '61588464817992',
    password: 'malik23',
  },
  {
    uid: '61587210916026',
    password: 'hoangbair158h',
  },
  {
    uid: '61587843470050',
    password: 'chunieko651',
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
