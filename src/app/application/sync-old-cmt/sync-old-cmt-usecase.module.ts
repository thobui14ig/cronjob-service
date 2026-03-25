import { Module } from '@nestjs/common';
import { SyncOldCmtUseCase } from './sync-old-cmt-usecase';
import { ProxyRepositoryModule } from '@infrastructure/repositories/proxy-repository';
import { HttpModule } from '@nestjs/axios';
import { LinkRepositoryModule } from '@infrastructure/repositories/link-repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommentEntity } from '@domain/entities/comment.entity';

@Module({
  imports: [
    ProxyRepositoryModule,
    HttpModule,
    LinkRepositoryModule,
    TypeOrmModule.forFeature([CommentEntity]),
  ],
  providers: [SyncOldCmtUseCase],
  exports: [SyncOldCmtUseCase],
})
export class SyncOldCmtUseCaseModule {}
