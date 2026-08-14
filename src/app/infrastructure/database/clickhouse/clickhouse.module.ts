import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createClient, ClickHouseClient } from '@clickhouse/client';
import { ClickHouseService } from './clickhouse.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: 'CLICKHOUSE_CLIENT',
      inject: [ConfigService],
      useFactory: (configService: ConfigService): ClickHouseClient => {
        return createClient({
          host: configService.get<string>('CLICKHOUSE_HOST'),
          username: configService.get<string>('CLICKHOUSE_USER'),
          password: configService.get<string>('CLICKHOUSE_PASSWORD'),
          database: configService.get<string>('CLICKHOUSE_DATABASE'),
        });
      },
    },
    ClickHouseService,
  ],
  exports: ['CLICKHOUSE_CLIENT', ClickHouseService],
})
export class ClickHouseModule {}