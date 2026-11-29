import {
  EPlatform,
  LinkEntity,
  LinkStatus,
  LinkType,
} from '@domain/entities/links.entity';
import { VpsType } from '@domain/entities/vps.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as dayjs from 'dayjs';
import * as utc from 'dayjs/plugin/utc';
import {
  DataSource,
  DeepPartial,
  In,
  IsNull,
  MoreThanOrEqual,
  Not,
  Repository,
} from 'typeorm';
import { LEVEL } from '@domain/entities/user.entity';

dayjs.extend(utc);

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
        platform: EPlatform.FACEBOOK,
      },
    });
  }

  getPostStarted(type: VpsType): Promise<LinkEntity[]> {
    const condition =
      type === VpsType.Post
        ? `link.page_id is null AND link.user_id != 122 AND u.level != ${LEVEL.USER_PRIVATE}`
        : type === VpsType.Livestream
          ? `link.page_id is not null AND u.level != ${LEVEL.USER_PRIVATE}`
          : type === VpsType.UserPrivate
            ? `u.level = ${LEVEL.USER_PRIVATE}`
            : `link.user_id = 122 AND u.level != ${LEVEL.USER_PRIVATE}`;
    let condition2 = '';
    if (!LEVEL.USER_PRIVATE) {
      condition2 = `and link.type = 'public'`;
    }

    return this.conenction.query(`
     SELECT 
              link.id,
              link.post_id AS "postId",
              link.post_id_v1 AS "postIdV1", 
              link.delay_time AS "delayTime",
              link.link_url AS "linkUrl",
              link.user_id AS "userId",
              link.type,
              page.id AS "pageId",
              page.is_active AS "pageIsActive"
            FROM links link
            LEFT JOIN page page ON page.page_id = link.page_id and link.user_id =page.user_id 
            join users u on u.id= link.user_id and u.is_active =true
            WHERE link.status IN ('started', 'pending')
              AND link.type NOT IN ('die', 'undefined')
              AND link.delay_time >= 0  
              AND link.platform = 'facebook'
              AND link.is_deleted = false
              AND ${condition}
              AND (
                link.page_id IS NULL 
                OR (link.page_id IS NOT NULL AND page.is_active = true AND link.created_at >= (NOW() AT TIME ZONE 'UTC')  - INTERVAL '5 hours')
              )
              ${condition2}
      `);
  }

  getLinksWithoutProfile() {
    return this.repo.find({
      relations: ['user'],
      where: {
        process: false,
        postId: IsNull(),
        type: LinkType.UNDEFINED,
        platform: EPlatform.FACEBOOK,
        user: {
          isActive: true,
        },
      },
    });
  }

  getLinkByUser(postId: string, userId: number) {
    return this.repo.findOne({
      where: {
        postId,
        userId,
        isDelete: true,
        platform: EPlatform.FACEBOOK,
      },
    });
  }

  getAllLinkCrawlPostIdV1Null() {
    return this.repo.find({
      where: {
        status: In([LinkStatus.Started, LinkStatus.Pending]),
        type: In([LinkType.PUBLIC, LinkType.PRIVATE]),
        // type: In([LinkType.PUBLIC]),
        pageId: IsNull(),
        postIdV1: IsNull(),
        platform: EPlatform.FACEBOOK,
      },
    });
  }

  getAllPublicFacebookLinks() {
    return this.repo.find({
      where: {
        type: LinkType.PUBLIC,
        platform: EPlatform.FACEBOOK,
        isDelete: false,
        postId: IsNull(),
      },
    });
  }

  getAllLinkUpdateInfo() {
    return this.repo
      .createQueryBuilder('l')
      .where('l.isLinkGroup = :isLinkGroup', { isLinkGroup: false })
      .andWhere('l.type NOT IN (:...types)', { types: [LinkType.DIE] })
      .andWhere('l.platform = :platform', { platform: EPlatform.FACEBOOK })
      .andWhere(
        "(l.linkName IS NULL OR l.linkName = '') AND (l.content IS NULL OR l.content = '')",
      )
      .getMany();
  }

  deleteLinkById(id: number) {
    return this.repo.delete(id);
  }

  save(link: DeepPartial<LinkEntity[]>) {
    return this.repo.save(link);
  }

  saveOne(link: DeepPartial<LinkEntity>) {
    return this.repo.save(link);
  }

  updateProfile(
    id: number,
    userId: number,
    profile: Partial<
      Pick<
        LinkEntity,
        'linkName' | 'type' | 'process' | 'postId' | 'content' | 'postIdV1'
      >
    >,
  ) {
    return this.repo.update({ id, userId }, profile);
  }

  getByPostId(postId: string, userId: number) {
    return this.repo.findOne({
      where: {
        postId,
        userId,
      },
    });
  }

  getById(linkId: number) {
    return this.repo.findOne({
      where: {
        id: linkId,
      },
    });
  }

  async getAllLinkGetOldCmt() {
    const currentDay = dayjs().utc().format('YYYY-MM-DD 00:00:00');

    const arr1 = await this.repo.find({
      where: {
        // userId: Not(In([102, 1, 2, 4, 81, 82])),
        // isGetOldComment: false,
        // createdAt: MoreThanOrEqual(currentDay) as any,
        // type: In([LinkType.PUBLIC]),
        // platform: EPlatform.FACEBOOK,
        // user: {
        //   isActive: true,
        // },
        id: 8213407,
      },
    });

    const arr2 = await this.repo.find({
      where: {
        userId: In([102]),
        isGetOldComment: false,
        type: In([LinkType.PUBLIC]),
        platform: EPlatform.FACEBOOK,
        user: {
          isActive: true,
        },
      },
    });

    return [...arr1, ...arr2];
  }
}
