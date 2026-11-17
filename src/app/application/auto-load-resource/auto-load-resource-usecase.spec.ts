import { CookieRepository } from '@infrastructure/repositories/cookie-repository/cookie-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository';
import { TokenRepository } from '@infrastructure/repositories/token-repository';
import { RedisService } from '@infrastructure/redis/redis.service';
import { DataSource } from 'typeorm';
import { AutoLoadResourceUseCase } from './auto-load-resource-usecase';
import { LoadResource } from './auto-load-resource-usecase.i';

describe('AutoLoadResourceUseCase.loadCookie', () => {
  it('groups active cookies by their owning user id', async () => {
    const getAllCookieActive = jest.fn().mockResolvedValue([
      {
        id: 101,
        createdBy: 12,
        cookie: 'cookie-a',
        fbDtsg: 'dtsg-a',
        jazoest: 'jazoest-a',
      },
      {
        id: 102,
        createdBy: 12,
        cookie: 'cookie-b',
        fbDtsg: 'dtsg-b',
        jazoest: 'jazoest-b',
      },
      {
        id: 103,
        createdBy: 34,
        cookie: 'cookie-c',
        fbDtsg: 'dtsg-c',
        jazoest: 'jazoest-c',
      },
    ]);
    const setJson = jest.fn().mockResolvedValue('OK');
    const useCase = new AutoLoadResourceUseCase(
      {} as ProxyRepository,
      {} as TokenRepository,
      { getAllCookieActive } as unknown as CookieRepository,
      { setJson } as unknown as RedisService,
      {} as DataSource,
    );

    await useCase.loadCookie();

    expect(setJson).toHaveBeenCalledWith(LoadResource.COOKIE, {
      '12': [
        {
          id: 101,
          cookie: 'cookie-a',
          fbDtsg: 'dtsg-a',
          jazoest: 'jazoest-a',
        },
        {
          id: 102,
          cookie: 'cookie-b',
          fbDtsg: 'dtsg-b',
          jazoest: 'jazoest-b',
        },
      ],
      '34': [
        {
          id: 103,
          cookie: 'cookie-c',
          fbDtsg: 'dtsg-c',
          jazoest: 'jazoest-c',
        },
      ],
    });
  });
});
