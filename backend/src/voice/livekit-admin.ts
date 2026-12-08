import { Inject, Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../config/env.js';

export const LIVEKIT_ADMIN = Symbol('LIVEKIT_ADMIN');

/**
 * Server-side room administration used to enforce the participant cap and to
 * remove or close a room on leave/kick/end. Kept as an interface so tests can
 * drive cap and cleanup without a running LiveKit server.
 */
export interface VoiceRoomAdmin {
  participantCount(room: string): Promise<number>;
  removeParticipant(room: string, identity: string): Promise<void>;
  deleteRoom(room: string): Promise<void>;
}

/** Minimal LiveKit RoomService client over Twirp, signed with the server key. */
@Injectable()
export class LiveKitRoomAdminService implements VoiceRoomAdmin {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  private httpBase(): string {
    return this.config.livekitUrl.replace(/^ws/, 'http').replace(/\/+$/, '');
  }

  private adminToken(room: string): string {
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(
      JSON.stringify({
        iss: this.config.livekitApiKey,
        sub: 'riderjourney-server',
        iat: now,
        exp: now + 60,
        video: { roomAdmin: true, roomCreate: true, room },
      }),
    ).toString('base64url');
    const signature = createHmac('sha256', this.config.livekitApiSecret).update(`${header}.${body}`).digest('base64url');
    return `${header}.${body}.${signature}`;
  }

  private async call(method: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const response = await fetch(`${this.httpBase()}/twirp/livekit.RoomService/${method}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.adminToken(String(payload.room ?? ''))}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`LiveKit ${method} HTTP ${response.status}`);
    return (await response.json().catch(() => ({}))) as Record<string, unknown>;
  }

  async participantCount(room: string): Promise<number> {
    const body = await this.call('ListParticipants', { room });
    return Array.isArray(body.participants) ? body.participants.length : 0;
  }

  async removeParticipant(room: string, identity: string): Promise<void> {
    await this.call('RemoveParticipant', { room, identity });
  }

  async deleteRoom(room: string): Promise<void> {
    await this.call('DeleteRoom', { room });
  }
}