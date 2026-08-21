import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as dayjs from 'dayjs';
import * as utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

@Injectable()
export class AutoDeleteUseCase {
  isRunning = false;
  genTokenService: string;

  constructor(private readonly connection: DataSource) {}

  async execute() {
    await this.deleteToken();
    return this.deleleLinkLivestream();
  }

  async deleleLinkLivestream() {
    try {
      const currentTime = dayjs()
        .utc()
        .subtract(36, 'hours')
        .format('YYYY-MM-DD HH:mm:ss');

      return await this.connection.query(`
        delete  from links where page_id is not null and created_at <= '${currentTime}'
    `);
    } catch (error) {}
  }

  deleteToken() {
    try {
      return this.connection.query(`delete from  token where status ='die'`);
    } catch (error) {}
  }
}
