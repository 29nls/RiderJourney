import { ConflictException, HttpException, HttpStatus, Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { DATABASE, type Database } from '../db/database.js';
import { REALTIME_STORE, type RealtimeStore } from '../realtime/realtime.store.js';
import { requireLiveConvoyMember } from '../convoys/convoy-access.js';
import { LIVEKIT_ADMIN, type VoiceRoomAdmin } from './livekit-admin.js';

/**
 * Voice is authorized per convoy membership, not per community role. The room
 * name is derived server-side from the convoy id and the token subject is the
 * internal user id, so a token cannot be replayed into another room and cannot
 * impersonate another member.
 */
@Injectable()
export class VoiceService {
  private readonly logger = new Logger(VoiceService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(DATABASE) private readonly db: Database,
    @Inject(REALTIME_STORE) private readonly store: RealtimeStore,
    @Inject(LIVEKIT_ADMIN) private readonly admin: VoiceRoomAdmin,
  ) {}

  private configured(): boolean {
    return Boolean(this.config.livekitUrl && this.config.livekitApiKey && this.config.livekitApiSecret);
  }

  private assertConfigured(): void {
    if (!this.configured()) {
      throw new ServiceUnavailableException({
        code: 'VOICE_UNAVAILABLE',
        title: 'Voice belum dikonfigurasi',
        detail: 'LIVEKIT_URL, LIVEKIT_API_KEY, dan LIVEKIT_API_SECRET harus diisi di server.',
      });
    }
  }

  private room(convoyId: string): string {
    return `convoy-${convoyId}`;
  }

  async token(userId: string, convoyId: string) {
    const member = await requireLiveConvoyMember(this.db, convoyId, userId, 'Voice room tidak tersedia');
    this.assertConfigured();

    const limit = await this.store.incrementRateLimit(`voice-token:${userId}`, 60);
    if (limit > this.config.voiceTokenRateLimitPerMinute) {
      throw new HttpException(
        { code: 'VOICE_RATE_LIMITED', title: 'Terlalu banyak permintaan token', detail: 'Tunggu satu menit sebelum meminta token suara lagi.', retryAfterSeconds: 60 },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const roomName = this.room(convoyId);
    // Cap is best-effort: if LiveKit is unreachable the join is not blocked, but
    // a reachable server must not exceed the configured member ceiling.
    const count = await this.admin.participantCount(roomName).catch((error) => {
      this.logger.warn(`participant count failed: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    });
    if (count !== null && count >= this.config.livekitMaxParticipants) {
      throw new ConflictException({
        code: 'VOICE_ROOM_FULL',
        title: 'Ruang suara penuh',
        detail: `Batas peserta ruang suara adalah ${this.config.livekitMaxParticipants}.`,
      });
    }

    const now = Math.floor(Date.now() / 1000);
    const ttl = this.config.voiceTokenTtlSeconds;
    const token = this.sign({
      iss: this.config.livekitApiKey,
      sub: userId,
      iat: now,
      nbf: now - 5,
      exp: now + ttl,
      name: member.display_name,
      metadata: JSON.stringify({ convoyId, role: member.role }),
      // Grants are limited to join + publish/subscribe; no room admin, no data.
      video: { roomJoin: true, room: roomName, canPublish: true, canSubscribe: true, canPublishData: false },
    });
    return {
      token,
      url: this.config.livekitUrl,
      roomName,
      role: member.role,
      expiresIn: ttl,
      audio: { microphoneDefault: false },
    };
  }

  /** Explicit leave: drop the participant from the room if it exists. */
  async leave(convoyId: string, userId: string) {
    await requireLiveConvoyMember(this.db, convoyId, userId, 'Voice room tidak tersedia');
    await this.removeParticipant(convoyId, userId);
    return { left: true };
  }

  /** Best-effort removal; never throws, so a membership change is not blocked. */
  async removeParticipant(convoyId: string, userId: string): Promise<void> {
    if (!this.configured()) return;
    await this.admin.removeParticipant(this.room(convoyId), userId).catch((error) => {
      this.logger.warn(`removeParticipant failed: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  /** Best-effort room close on a terminal convoy; never throws. */
  async closeRoom(convoyId: string): Promise<void> {
    if (!this.configured()) return;
    await this.admin.deleteRoom(this.room(convoyId)).catch((error) => {
      this.logger.warn(`deleteRoom failed: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  private sign(payload: Record<string, unknown>): string {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = createHmac('sha256', this.config.livekitApiSecret).update(`${header}.${body}`).digest('base64url');
    return `${header}.${body}.${signature}`;
  }
}