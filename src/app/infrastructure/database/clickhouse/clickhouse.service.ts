import { Inject, Injectable } from '@nestjs/common';
import { ClickHouseClient } from '@clickhouse/client';

@Injectable()
export class ClickHouseService {
  constructor(
    @Inject('CLICKHOUSE_CLIENT')
    private readonly client: ClickHouseClient,
  ) {}

  async query<T = any>(query: string, query_params?: Record<string, any>) {
    const resultSet = await this.client.query({
      query,
      format: 'JSONEachRow',
      query_params,
    });

    return resultSet.json<T[]>();
  }

  async insert(table: string, values: Record<string, any>[]) {
    return this.client.insert({
      table,
      values,
      format: 'JSONEachRow',
    });
  }

  async close() {
    await this.client.close();
  }
}
