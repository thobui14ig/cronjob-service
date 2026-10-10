import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class UpdateDelayPostAfterDayUseCase {
  constructor(private connection: DataSource) {}

  execute() {
    return this.connection.query(`
      UPDATE links
      SET delay_time = 10
      WHERE page_id IS NOT NULL
        AND created_at < (NOW() AT TIME ZONE 'UTC') - INTERVAL '3 hours';
    `);
  }
}
