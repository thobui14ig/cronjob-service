import {
  TokenEntity,
  TokenHandle,
  TokenStatus,
} from '@domain/entities/token.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

@Injectable()
export class TokenRepository {
  constructor(
    @InjectRepository(TokenEntity)
    private repo: Repository<TokenEntity>,
  ) {}

  async getTokenGetInfoActiveFromDb(): Promise<TokenEntity> {
    return await this.repo.findOne({
      where: {
        status: In([TokenStatus.ACTIVE]),
        type: TokenHandle.GET_INFO,
      },
    });
  }

  async getAllTokenActive(): Promise<TokenEntity[]> {
    return await this.repo.find({
      where: {
        status: In([TokenStatus.ACTIVE]),
        // tokenValueV1: Not(IsNull()),
      },
    });
  }

  updateStatusToken(token: TokenEntity, status: TokenStatus) {
    return this.repo.save({ ...token, status });
  }

  save(tokens: Partial<TokenEntity[]>) {
    return this.repo.save(tokens);
  }

  deleteAll() {
    return this.repo.deleteAll();
  }
}
