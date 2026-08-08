import { LoadResource } from '@application/auto-load-resource/auto-load-resource-usecase.i';
import { CommentEntity } from '@domain/entities/comment.entity';
import { EPlatform, LinkStatus, LinkType } from '@domain/entities/links.entity';
import { ProxyType } from '@domain/entities/proxy.entity';
import { KEY_HANDLE_QUEUE, KEY_QUEUE } from '@infrastructure/queue/queue.i';
import { LinkRepository } from '@infrastructure/repositories/link-repository';
import { ProxyRepository } from '@infrastructure/repositories/proxy-repository/proxy-repository';
import { InjectQueue } from '@nestjs/bull';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bull';
import * as dayjs from 'dayjs';
import * as utc from 'dayjs/plugin/utc';
import { HttpProxyAgent, HttpsProxyAgent } from 'hpagent';

import {
  ControlEvent,
  TikTokLiveConnection,
  UserOfflineError,
  WebcastEvent,
} from 'tiktok-live-connector';
import { DataSource } from 'typeorm';

dayjs.extend(utc);

interface TikTokUser {
  id: number;
  nickname: string;
  name: string;
  isOnline: boolean;
  userId: number;
}

interface ProxyConfig {
  url: string;
}

interface ConnectionMetadata {
  interval: NodeJS.Timeout;
  cleanup: () => Promise<void>;
}

@Injectable()
export class SyncLiveStreamTikTokUseCase {
  private readonly logger = new Logger(SyncLiveStreamTikTokUseCase.name);
  private isRunning = false;
  private readonly connections = new Map<number, TikTokLiveConnection>();
  private readonly connectionMetadata = new Map<number, ConnectionMetadata>();

  constructor(
    private connection: DataSource,
    private linkRepository: LinkRepository,
    private proxyRepository: ProxyRepository,
    @InjectQueue(KEY_QUEUE.COMMENT) private queue: Queue,
  ) {
    this.init();
  }

  /**
   * Parses and validates proxy address format: host:port:username:password
   */
  private parseProxyConfig(proxyAddress: string): ProxyConfig {
    const parts = proxyAddress.split(':');

    if (parts.length !== 4) {
      throw new Error(
        `Invalid proxy format: ${proxyAddress}. Expected format: host:port:username:password`,
      );
    }

    const [host, portStr, username, password] = parts;

    if (!host || !portStr || !username || !password) {
      throw new Error(`Proxy config contains empty values: ${proxyAddress}`);
    }

    const port = parseInt(portStr, 10);
    if (isNaN(port) || port <= 0 || port > 65535) {
      throw new Error(
        `Invalid proxy port: ${portStr}. Must be a number between 1-65535`,
      );
    }

    // Build proxy URL for hpagent
    const proxyUrl = `http://${username}:${password}@${host}:${port}`;
    return { url: proxyUrl };
  }

  /**
   * Creates proxy agents (HTTP and HTTPS) from proxy config
   */
  private createProxyAgents(proxyConfig: ProxyConfig): {
    http: HttpProxyAgent;
    https: HttpsProxyAgent;
  } {
    return {
      http: new HttpProxyAgent({ proxy: proxyConfig.url, keepAlive: true }),
      https: new HttpsProxyAgent({ proxy: proxyConfig.url, keepAlive: true }),
    };
  }

  async execute(): Promise<void> {
    if (this.isRunning) return;

    this.isRunning = true;

    try {
      const tiktoks = [
        {
          id: '57',
          nickname: 'chituu43',
          name: 'bé hân',
          isOnline: false,
          userId: '67',
        },
      ] as any;
      console.log(tiktoks);
      this.logger.debug(
        `Found ${tiktoks.length} offline TikTok accounts to sync`,
      );

      for (const tiktok of tiktoks) {
        if (this.connections.has(tiktok.id)) {
          this.logger.debug(
            `TikTok ${tiktok.nickname} already connected, skipping`,
          );
          continue;
        }

        try {
          await this.connectAndRegisterTikTok(tiktok);
        } catch (error) {
          await this.handleConnectionError(tiktok, error);
        } finally {
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }
    } catch (error) {
      this.logger.error('Fatal error in execute', error);
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Connects to a TikTok account and registers event listeners
   */
  private async connectAndRegisterTikTok(tiktok: TikTokUser): Promise<void> {
    // Get proxy
    const proxyEntity = await this.proxyRepository.getRandomProxy(
      ProxyType.GET_CMT,
      LoadResource.PROXY_CMT,
    );

    // Parse and validate proxy
    const proxyConfig = this.parseProxyConfig(
      'zl47182.ipv4dancu.com:18440:hgo6k:xfqn6',
    );
    const proxyAgents = this.createProxyAgents(proxyConfig);

    // Create connection with correct v2.4.3 API
    // Proxy must be passed to both webClientOptions (for HTTP requests) and wsClientOptions (for WebSocket)
    const conn = new TikTokLiveConnection(tiktok.nickname, {
      // HTTP client options (used for API requests with 'got')
      webClientOptions: {
        agent: proxyAgents,
      } as any,
      // WebSocket client options (used for wss:// connections with 'ws')
      wsClientOptions: {
        agent: proxyAgents.https,
        handshakeTimeout: 10000,
      },
      // Fetch room info to detect if streamer is offline
      fetchRoomInfoOnConnect: true,
      // Process historical messages
      processInitialData: true,
    });

    // Connect to live chat
    const state = await conn.connect();
    this.logger.log(
      `Successfully connected to ${tiktok.nickname}, roomId: ${state.roomId}`,
    );

    // Update online status
    await this.updateOnline(tiktok.id, true);

    // Create/get link record
    const link = await this.insertLinks(
      state.roomId,
      tiktok.id,
      tiktok.nickname,
      tiktok.userId,
    );

    if (!link) {
      this.logger.warn(`Failed to create link for ${tiktok.nickname}`);
      await conn.disconnect();
      return;
    }

    // Store connection and register event listeners
    this.connections.set(tiktok.id, conn);
    this.registerEvents(conn, tiktok.id, state.roomId, link.id);
  }

  /**
   * Handles connection errors with proper error categorization
   */
  private async handleConnectionError(
    tiktok: TikTokUser,
    error: any,
  ): Promise<void> {
    const errorMessage = error?.message || String(error);

    // Streamer is not currently live
    if (
      error instanceof UserOfflineError ||
      errorMessage.includes("isn't online") ||
      errorMessage.includes('User is not live')
    ) {
      this.logger.debug(`${tiktok.nickname} is not online`);
      await this.handleDisconnect(tiktok.id);
      return;
    }

    // Network/proxy related errors
    if (
      errorMessage.includes('ECONNREFUSED') ||
      errorMessage.includes('ETIMEDOUT') ||
      errorMessage.includes('EHOSTUNREACH') ||
      errorMessage.includes('proxy')
    ) {
      this.logger.warn(
        `Network error connecting to ${tiktok.nickname}: ${errorMessage}`,
      );
      return;
    }

    // Rate limit errors
    if (errorMessage.includes('429') || errorMessage.includes('rate limit')) {
      this.logger.warn(`Rate limited for ${tiktok.nickname}, will retry later`);
      return;
    }

    // Authentication errors
    if (
      errorMessage.includes('401') ||
      errorMessage.includes('403') ||
      errorMessage.includes('Unauthorized')
    ) {
      this.logger.error(
        `Authentication error for ${tiktok.nickname}: ${errorMessage}`,
      );
      return;
    }

    // Generic error logging
    this.logger.error(
      `Error connecting to ${tiktok.nickname}: ${errorMessage}`,
      error?.stack,
    );
  }

  /**
   * Registers event listeners for TikTok connection
   * Handles chat messages, stream end, disconnection, and errors
   */
  private registerEvents(
    conn: TikTokLiveConnection,
    tiktokId: number,
    roomId: string,
    linkId: number,
  ): void {
    let cleaned = false;
    const cleanupLock = { inProgress: false };

    /**
     * Performs cleanup with mutex to prevent race conditions
     * Multiple events might trigger cleanup simultaneously
     */
    const performCleanup = async (): Promise<void> => {
      // Prevent concurrent cleanups
      if (cleaned || cleanupLock.inProgress) {
        return;
      }

      cleaned = true;
      cleanupLock.inProgress = true;

      try {
        clearInterval(interval);
        await this.handleDisconnect(tiktokId);
        this.connectionMetadata.delete(tiktokId);
      } catch (error) {
        this.logger.error(`Cleanup error for TikTok ${tiktokId}`, error);
      } finally {
        cleanupLock.inProgress = false;
      }
    };

    // Periodic check if link still exists in database
    const interval = setInterval(async () => {
      try {
        const link = await this.linkRepository.getById(linkId);

        if (!link) {
          this.logger.log(
            `Link ${linkId} was deleted, disconnecting TikTok ${tiktokId}`,
          );
          await performCleanup();
        }
      } catch (error) {
        this.logger.error(`Error checking link ${linkId}`, error);
      }
    }, 10000); // Check every 10 seconds

    // Store cleanup function for manual cleanup if needed
    this.connectionMetadata.set(tiktokId, {
      interval,
      cleanup: performCleanup,
    });

    // Handle incoming chat messages
    conn.on(WebcastEvent.CHAT, async (data) => {
      try {
        // Validate required fields
        if (!data?.user?.id || !data?.content) {
          this.logger.warn(`Received invalid chat data for link ${linkId}`);
          return;
        }

        // Parse timestamp - TikTok sends createTime in milliseconds
        const timestamp = dayjs(Number(data.common?.createTime) || Date.now())
          .utc()
          .format('YYYY-MM-DD HH:mm:ss');

        const entity: Partial<CommentEntity> = {
          message: data.content,
          userUid: String(data.user.id),
          linkId: linkId,
          username: data.user.nickname || data.user.uniqueId || 'Unknown',
          cmtId: String(data.common?.msgId || ''),
          createdAt: timestamp as any,
          postId: roomId,
        };

        // Add to queue for processing
        await this.queue.addBulk([
          {
            name: KEY_HANDLE_QUEUE.ADD_COMMENT,
            data: entity,
            opts: {
              removeOnComplete: true,
              removeOnFail: true,
              attempts: 3,
            },
          },
        ]);
      } catch (error) {
        this.logger.error(
          `Error processing chat message for link ${linkId}`,
          error,
        );
      }
    });

    // Stream ended (streamer stopped broadcasting)
    conn.on(WebcastEvent.STREAM_END, async () => {
      this.logger.log(`Stream ended for TikTok ${tiktokId}`);
      await performCleanup();
    });

    // Connection disconnected
    conn.on(ControlEvent.DISCONNECTED, async () => {
      this.logger.log(`TikTok ${tiktokId} disconnected`);
      await performCleanup();
    });

    // Connection error occurred
    conn.on(ControlEvent.ERROR, async (error) => {
      this.logger.error(`TikTok ${tiktokId} connection error`, error);
      await performCleanup();
    });
  }

  /**
   * Handles proper disconnection and cleanup of a TikTok connection
   */
  private async handleDisconnect(tiktokId: number): Promise<void> {
    const conn = this.connections.get(tiktokId);
    const metadata = this.connectionMetadata.get(tiktokId);

    try {
      // Clear interval if metadata exists
      if (metadata?.interval) {
        clearInterval(metadata.interval);
      }

      // Disconnect the TikTok connection
      if (conn) {
        try {
          await conn.disconnect();
        } catch (error) {
          this.logger.debug(`Error disconnecting TikTok ${tiktokId}`, error);
        }
      }

      // Remove from maps
      this.connections.delete(tiktokId);
      this.connectionMetadata.delete(tiktokId);

      // Update database status
      await this.updateOnline(tiktokId, false);

      this.logger.log(`TikTok ${tiktokId} fully disconnected and cleaned up`);
    } catch (error) {
      this.logger.error(`Error in handleDisconnect for ${tiktokId}`, error);
      // Force cleanup anyway
      this.connections.delete(tiktokId);
      this.connectionMetadata.delete(tiktokId);
    }
  }

  /**
   * Fetches all offline TikTok accounts for current active users
   */
  private async getAllTiktokLive(): Promise<TikTokUser[]> {
    return this.connection.query(
      `SELECT 
        tu.id, 
        tu.nickname, 
        tu.name, 
        tu.is_online as "isOnline", 
        tu.user_id as "userId"
      FROM tiktok_users tu
      JOIN users u ON u.id = tu.user_id AND u.is_active = true
      WHERE tu.is_online = false`,
    );
  }

  /**
   * Updates the online status of a TikTok account
   */
  private async updateOnline(id: number, status: boolean): Promise<void> {
    try {
      await this.connection.query(
        `UPDATE tiktok_users SET is_online = $1 WHERE id = $2`,
        [status, id],
      );
    } catch (error) {
      this.logger.error(`Error updating online status for TikTok ${id}`, error);
    }
  }

  /**
   * Inserts a new link record or returns existing one for a stream
   */
  private async insertLinks(
    roomId: string,
    tiktokId: number,
    nickname: string,
    userId: number,
  ) {
    try {
      // Check if link already exists
      const existingLink = await this.linkRepository.getByPostId(
        roomId,
        userId,
      );

      if (existingLink) {
        this.logger.debug(`Link already exists for room ${roomId}`);
        return existingLink;
      }

      // Create new link record
      const link = {
        linkUrl: `https://www.tiktok.com/@${nickname}`,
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

      const savedLink = await this.linkRepository.saveOne(link);
      this.logger.log(`Created new link ${savedLink.id} for room ${roomId}`);
      return savedLink;
    } catch (error) {
      this.logger.error(`Error inserting link for room ${roomId}`, error);
      return null;
    }
  }

  /**
   * Initializes the service by marking all TikTok accounts as offline
   */
  private async init(): Promise<void> {
    try {
      await this.connection.query(`UPDATE tiktok_users SET is_online = false`);
      this.logger.log('Initialized: marked all TikTok accounts as offline');
    } catch (error) {
      this.logger.error('Error during initialization', error);
    }
  }
}
