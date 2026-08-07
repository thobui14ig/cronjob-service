import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { CommentEntity } from '@domain/entities/comment.entity';
import { EPlatform, LinkStatus, LinkType } from '@domain/entities/links.entity';
import { ProxyType } from '@domain/entities/proxy.entity';
import { KEY_HANDLE_QUEUE, KEY_QUEUE } from '@infrastructure/queue/queue.i';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository/proxy-repository';
import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bull';
import * as dayjs from 'dayjs';
import * as utc from 'dayjs/plugin/utc';
import { HttpsProxyAgent } from 'https-proxy-agent';

import {
  ControlEvent,
  TikTokLiveConnection,
  WebcastEvent,
} from 'tiktok-live-connector';
import { DataSource } from 'typeorm';

dayjs.extend(utc);

@Injectable()
export class SyncLiveStreamTikTokUseCase {
  isRunning = false;
  private readonly connections = new Map<number, TikTokLiveConnection>();

  constructor(
    private connection: DataSource,
    private linkRepository: LinkRepository,
    private proxyRepository: ProxyRepository,
    @InjectQueue(KEY_QUEUE.COMMENT) private queue: Queue,
  ) {
    this.init();
  }

  async execute(): Promise<void> {
    if (this.isRunning) return;

    this.isRunning = true;

    const tiktoks = await this.getAllTiktokLive();
    console.log('tiktoks', tiktoks.length);
    for (const tiktok of tiktoks) {
      try {
        const p = await this.proxyRepository.getRandomProxy(
          ProxyType.GET_CMT,
          LoadResource.PROXY_CMT,
        );
        const proxy = p.proxyAddress.split(':');
        const proxyUser = proxy[2];
        const proxyPass = proxy[3];
        const proxyHost = proxy[0];
        const proxyPort = proxy[1];

        const proxyUrl = `http://${proxyUser}:${proxyPass}@${proxyHost}:${proxyPort}`;
        const httpsAgent = new HttpsProxyAgent(proxyUrl);

        const conn = new TikTokLiveConnection(tiktok.nickname, {
          // pass agent for websocket (wss) connections and https agent for axios requests
          websocketOptions: {
            agent: httpsAgent,
            timeout: 10000,
          },
          requestOptions: {
            httpsAgent,
            timeout: 10000,
          },
        } as any);
        const state = await conn.connect();

        console.log(`${tiktok.nickname} live`, state.roomId);

        await this.updateOnline(tiktok.id, true);
        const link = await this.insertLinks(
          state.roomId,
          tiktok.id,
          tiktok.nickname,
          tiktok.userId,
        );

        if (!this.connections.has(tiktok.id)) {
          this.connections.set(tiktok.id, conn);
          this.registerEvents(conn, tiktok.id, state.roomId, link.id);
        }
      } catch (e) {
        console.error(`Error connecting to ${tiktok.nickname}:`, e.message);
        if (e.message.includes(`The requested user isn't online`)) {
          await this.handleDisconnect(tiktok.id);
        }
        // Không live hoặc connect lỗi
      } finally {
        console.log('wait 2s before next tiktok');
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    this.isRunning = false;
  }

  private registerEvents(
    conn: TikTokLiveConnection,
    tiktokId: number,
    roomId: string,
    linkId: number,
  ) {
    const interval = setInterval(async () => {
      const link = await this.linkRepository.getById(linkId);

      if (!link) {
        console.log(`Link ${linkId} đã bị xóa, disconnect...`);

        clearInterval(interval);
        await conn.disconnect();
      }
    }, 10000); // 10 giây

    let cleaned = false;
    const cleanup = async () => {
      if (cleaned) return;
      cleaned = true;
      clearInterval(interval);
      try {
        await this.handleDisconnect(tiktokId);
      } catch (e) {
        console.error('cleanup error', e);
      }
    };

    conn.on(WebcastEvent.CHAT, async (data) => {
      const entity: Partial<CommentEntity> = {
        message: data.content,
        userUid: data.user.id,
        linkId: linkId,
        username: data.user.nickname,
        cmtId: data.common.msgId,
        createdAt: dayjs(Number(data.common.createTime))
          .utc()
          .format('YYYY-MM-DD HH:mm:ss') as any,
        postId: roomId,
      };
      await this.queue.addBulk(
        [entity].map((c) => ({
          name: KEY_HANDLE_QUEUE.ADD_COMMENT,
          data: c,
          opts: {
            removeOnComplete: true,
            removeOnFail: true,
            attempts: 3,
          },
        })),
      );
    });

    conn.on(WebcastEvent.STREAM_END, async () => {
      console.log('STREAM_END');
      await cleanup();
    });

    conn.on(ControlEvent.DISCONNECTED, async () => {
      console.log('DISCONNECTED');
      await cleanup();
    });

    conn.on(ControlEvent.ERROR, async (err) => {
      console.error(err);
      await cleanup();
    });

    // Fallback in case the connector emits a generic 'close' event
    try {
      (conn as any).on &&
        (conn as any).on('close', async () => {
          await cleanup();
        });
    } catch (e) {
      // ignore
    }
  }

  private async handleDisconnect(tiktokId: number) {
    const conn = this.connections.get(tiktokId);

    if (conn) {
      try {
        await conn.disconnect();
      } catch {}
    }

    this.connections.delete(tiktokId);

    await this.updateOnline(tiktokId, false);
  }

  getAllTiktokLive() {
    return this.connection.query(
      `select tu.id, tu.nickname , tu.name, tu.is_online as "isOnline", tu.user_id as "userId" from tiktok_users tu
        join users u on u.id = tu.user_id and u.is_active =true
        where tu.is_online = false`,
    );
  }

  updateOnline(id: number, status: boolean) {
    return this.connection.query(
      `update tiktok_users set is_online = ${status} where id = ${id}`,
    );
  }

  async insertLinks(
    roomId: string,
    tiktokId: number,
    nickname: string,
    userId: number,
  ) {
    try {
      const existingLink = await this.linkRepository.getByPostId(
        roomId,
        userId,
      );

      if (existingLink) {
        return existingLink;
      }
      const link = {
        linkUrl: `https://www.tiktok.com/${nickname}`,
        linkName: '',
        content: '',
        postId: roomId,
        type: LinkType.PUBLIC,
        status: LinkStatus.Started,
        delayTime: 10,
        userId,
        isLinkGroup: false,
        process: true,
        tiktokId: tiktokId,
        platform: EPlatform.TIKTOK,
      };

      return await this.linkRepository.saveOne(link);
    } catch (_) {}
  }

  init() {
    return this.connection.query(
      `update tiktok_users tu set is_online = false`,
    );
  }
}
