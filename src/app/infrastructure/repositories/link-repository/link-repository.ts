import {
  LinkEntity,
  LinkStatus,
  LinkType,
} from '@domain/entities/links.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  DeepPartial,
  In,
  IsNull,
  MoreThanOrEqual,
  Not,
  Repository,
} from 'typeorm';

@Injectable()
export class LinkRepository {
  constructor(
    @InjectRepository(LinkEntity)
    private repo: Repository<LinkEntity>,
    private conenction: DataSource,
  ) {}

  update(linkId: number, params: Partial<LinkEntity>) {
    return this.repo.update(linkId, params);
  }

  getLinkOrtherId(postId: string) {
    return this.repo.findOne({
      where: {
        postId: Not(postId),
        type: LinkType.PRIVATE,
      },
    });
  }

  getPostStarted(): Promise<LinkEntity[]> {
    return this.repo.find({
      where: {
        status: In([LinkStatus.Started, LinkStatus.Pending]),
        type: Not(In([LinkType.DIE, LinkType.UNDEFINED])),
        delayTime: MoreThanOrEqual(0),
        isDelete: false,
        // id: 1334
      },
      select: {
        id: true,
        postId: true,
        postIdV1: true,
        delayTime: true,
        linkUrl: true,
        type: true,
        isLinkGroup: true,
      },
    });
  }

  getLinksWithoutProfile() {
    return this.repo.find({
      where: {
        process: false,
        postId: IsNull(),
        type: LinkType.UNDEFINED,
      },
    });
  }

  getLinkByUser(postId: string, userId: number) {
    return this.repo.findOne({
      where: {
        postId,
        userId,
        isDelete: true,
      },
    });
  }

  getAllLinkCrawlPostIdV1Null() {
    return this.repo.find({
      where: {
        status: In([LinkStatus.Started, LinkStatus.Pending]),
        type: In([LinkType.PUBLIC, LinkType.PRIVATE]),
        postIdV1: IsNull(),
      },
    });
  }

  deleteLinkById(id: number) {
    return this.repo.delete(id);
  }

  save(link: DeepPartial<LinkEntity[]>) {
    return this.repo.save(link);
  }
}
