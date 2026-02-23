import {
  LinkEntity,
  LinkStatus,
  LinkType,
} from '@domain/entities/links.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, DeepPartial, In, IsNull, Not, Repository } from 'typeorm';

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
    return this.conenction.query(`
      SELECT 
        link.id,
        link.post_id AS "postId",
        link.post_id_v1 AS "postIdV1", 
        link.delay_time AS "delayTime",
        link.link_url AS "linkUrl",
        link.type,
        page.id AS "pageId",
        page.is_active AS "pageIsActive"
      FROM links link
      LEFT JOIN page page ON page.page_id = link.page_id  
      WHERE link.status IN ('started', 'pending')
        AND link.type NOT IN ('die', 'undefined')
        AND link.delay_time >= 0  
        AND link.is_deleted = false
        AND (
          link.page_id IS NULL 
          OR (link.page_id IS NOT NULL AND page.is_active = true)
        );
 `);
    // return this.repo.find({
    //   where: {
    //     status: In([LinkStatus.Started, LinkStatus.Pending]),
    //     type: Not(In([LinkType.DIE, LinkType.UNDEFINED])),
    //     delayTime: MoreThanOrEqual(0),
    //     isDelete: false,
    //   },
    //   select: {
    //     id: true,
    //     postId: true,
    //     postIdV1: true,
    //     delayTime: true,
    //     linkUrl: true,
    //     type: true,
    //     isLinkGroup: true,
    //   },
    // });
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

  getAllLinkUpdateInfo() {
    return this.repo.find({
      where: {
        linkName: In(['', null]),
        content: In(['', null]),
        isLinkGroup: false,
        type: Not(In([LinkType.DIE])),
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
