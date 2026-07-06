import { TokenRepository } from '@infrastructure/repositories/token-repository/token-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { lastValueFrom } from 'rxjs';
import { DataSource } from 'typeorm';
import * as qs from 'qs';

export interface IBuyProductResponse {
  status: string;
  msg: string;
  trans_id: string;
  data: string[];
}

@Injectable()
export class AutoGetResourcePhoneNumberUseCase {
  isRuning = false;
  constructor(
    private connection: DataSource,
    private httpService: HttpService,
    private tokenRepository: TokenRepository,
  ) {}

  async execute() {
    const tokenLiveCount = await this.tokenRepository.getAllTokenLive();

    if (tokenLiveCount === 0) {
      const allProduct = await this.getAllProduct();
      const targetProducts = allProduct.find((product) => product.id == 42185);
      const targetProducts1 = targetProducts?.products
        .filter(
          (product) =>
            product.price <= 4100 &&
            product.amount > 0 &&
            product.description.includes('cookie') &&
            product.description.includes('token'),
        )
        ?.sort((a, b) => Number(a.price) - Number(b.price));

      const target = targetProducts1?.[0];

      if (target) {
        const resource = await this.buyProduct(target.id, 1);
        if (resource.status === 'success') {
          const { data } = resource;
          const listTokens = [];
          for (const element of data) {
            const [uid, pass, cookie, token] = element.split('|');
            const input = {
              tokenValue: token,
              tokenValueV1: token,
              cookie,
              type: 2,
            };
            listTokens.push(input);
          }
          return this.tokenRepository.save(listTokens);
        }
      }
    }
  }

  async buyProduct(productId: number, amount: number) {
    try {
      const body = qs.stringify({
        action: 'buyProduct',
        id: productId,
        amount,
        coupon: '',
        api_key:
          '76248c24c84a973764d63de9a9a0031bIiFO2LBVE0h39aWMzUJK7fXdCDPmZexT',
      });

      const res = await lastValueFrom(
        this.httpService.post(
          'https://dichvuviavip.com/api/buy_product',
          body,
          {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              Accept: 'application/json',
              'User-Agent': 'Mozilla/5.0',
            },
          },
        ),
      );

      return res.data as IBuyProductResponse;
    } catch (error: any) {
      console.error(
        'Buy product failed:',
        error.response?.data || error.message,
      );
      throw error;
    }
  }

  async getAllProduct() {
    const res = await lastValueFrom(
      this.httpService.get(
        'https://dichvuviavip.com/api/products.php?api_key=76248c24c84a973764d63de9a9a0031bIiFO2LBVE0h39aWMzUJK7fXdCDPmZexT',
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0',
          },
        },
      ),
    );

    return res.data?.categories || [];
  }
}
