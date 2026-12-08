import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import { DATABASE, type Database } from '../db/database.js';
import { isUniqueViolation } from '../common/db-errors.js';
import type { TripPointDto, TripPointsDto, TripSharingDto, TripWaypointDto } from './trips.dto.js';
import { simplifyRdp } from './rdp.js';

type TripRow = {
  id: string;
  user_id: string;
  vehicle_id: string | null;
  route_id: string | null;
  status: string;
  started_at: Date;
  ended_at: Date | null;
  paused_at: Date | null;
  paused_seconds: number;
  distance_m: number;
  duration_s: number;
  moving_seconds: number;
  avg_speed_kph: string | number | null;
  max_speed_kph: string | number | null;
  point_count: number;
  data_quality: Record<string, number>;
  visibility: string;
  created_at: Date;
  start_lat: number | null;
  start_lng: number | null;
  end_lat: number | null;
  end_lng: number | null;
};

type StoredPoint = {
  seq: number;
  lat: number;
  lng: number;
  accuracy_m: number;
  recorded_at: Date;
  quality: string;
};

const EARTH_RADIUS_M = 6_371_000;

// start_point/end_point are geography columns, so they are projected back to
// plain latitude/longitude here instead of leaking WKB into the API.
const TRIP_COLUMNS = `id, user_id, vehicle_id, route_id, status, started_at, ended_at, paused_at,
  paused_seconds, distance_m, duration_s, moving_seconds, avg_speed_kph, max_speed_kph,
  point_count, data_quality, visibility, created_at,
  ST_Y(start_point::geometry) AS start_lat, ST_X(start_point::geometry) AS start_lng,
  ST_Y(end_point::geometry) AS end_lat, ST_X(end_point::geometry) AS end_lng`;

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function summary(row: TripRow) {
  return {
    id: row.id,
    vehicleId: row.vehicle_id,
    routeId: row.route_id,
    status: row.status,
    startedAt: new Date(row.started_at).toISOString(),
    endedAt: row.ended_at ? new Date(row.ended_at).toISOString() : null,
    durationS: row.duration_s,
    distanceM: row.distance_m,
    movingS: row.moving_seconds,
    avgSpeedKph: row.avg_speed_kph === null ? null : Number(row.avg_speed_kph),
    maxSpeedKph: row.max_speed_kph === null ? null : Number(row.max_speed_kph),
    startLocation:
      row.start_lat === null || row.start_lng === null ? null : { lat: row.start_lat, lng: row.start_lng },
    endLocation: row.end_lat === null || row.end_lng === null ? null : { lat: row.end_lat, lng: row.end_lng },
    pointCount: row.point_count,
    dataQuality: row.data_quality,
    visibility: row.visibility,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function encodeCursor(startedAt: Date): string {
  return Buffer.from(JSON.stringify({ startedAt: startedAt.toISOString() }), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string): Date {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { startedAt?: string };
    const date = new Date(parsed.startedAt ?? '');
    if (Number.isNaN(date.getTime())) throw new Error('invalid');
    return date;
  } catch {
    throw new BadRequestException({ code: 'INVALID_CURSOR', title: 'Cursor tidak valid', detail: 'Cursor pagination tidak valid.' });
  }
}

@Injectable()
export class TripsService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  private async trip(userId: string, id: string): Promise<TripRow> {
    const rows = await this.db.query<TripRow>(`SELECT ${TRIP_COLUMNS} FROM trips WHERE id = $1 AND user_id = $2`, [id, userId]);
    if (!rows[0]) {
      throw new NotFoundException({ code: 'NOT_FOUND', title: 'Perjalanan tidak ditemukan', detail: 'Perjalanan tidak ada.' });
    }
    return rows[0];
  }

  /**
   * Owner sees their trip; a viewer sees it only when the owner explicitly set
   * visibility='shared' and listed them. Trips are private by default.
   */
  private async tripForViewer(userId: string, id: string): Promise<TripRow> {
    const owner = await this.db.query<TripRow>(
      `SELECT ${TRIP_COLUMNS} FROM trips WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );
    if (owner[0]) return owner[0];
    const shared = await this.db.query<TripRow>(
      `SELECT ${TRIP_COLUMNS} FROM trips WHERE id = $1 AND visibility = 'shared' AND $2 = ANY(shared_with)`,
      [id, userId],
    );
    if (shared[0]) return shared[0];
    throw new NotFoundException({ code: 'NOT_FOUND', title: 'Perjalanan tidak ditemukan', detail: 'Perjalanan tidak ada.' });
  }

  async active(userId: string) {
    const rows = await this.db.query<TripRow>(
      `SELECT ${TRIP_COLUMNS} FROM trips WHERE user_id = $1 AND status IN ('active', 'paused') LIMIT 1`,
      [userId],
    );
    return { trip: rows[0] ? summary(rows[0]) : null };
  }

  async start(userId: string, vehicleId?: string, routeId?: string) {
    if (vehicleId) {
      const vehicle = await this.db.query<{ id: string }>(
        'SELECT id FROM vehicles WHERE id = $1 AND owner_id = $2 AND deleted_at IS NULL',
        [vehicleId, userId],
      );
      if (!vehicle[0]) {
        throw new NotFoundException({ code: 'NOT_FOUND', title: 'Kendaraan tidak ditemukan', detail: 'Kendaraan tidak tersedia untuk pengguna ini.' });
      }
    }
    if (routeId) {
      const route = await this.db.query<{ id: string }>('SELECT id FROM routes WHERE id = $1 AND owner_id = $2', [routeId, userId]);
      if (!route[0]) {
        throw new NotFoundException({ code: 'NOT_FOUND', title: 'Rute tidak ditemukan', detail: 'Rute tidak tersedia untuk pengguna ini.' });
      }
    }

    const id = uuidv7();
    try {
      await this.db.query(
        `INSERT INTO trips (id, user_id, vehicle_id, route_id, status) VALUES ($1, $2, $3, $4, 'active')`,
        [id, userId, vehicleId ?? null, routeId ?? null],
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        const open = await this.db.query<{ id: string }>(
          `SELECT id FROM trips WHERE user_id = $1 AND status IN ('active', 'paused') LIMIT 1`,
          [userId],
        );
        throw new ConflictException({
          code: 'ACTIVE_TRIP_EXISTS',
          title: 'Sesi aktif sudah ada',
          detail: 'Selesaikan sesi berjalan sebelum memulai sesi baru.',
          activeTripId: open[0]?.id ?? null,
        });
      }
      throw error;
    }
    return summary(await this.trip(userId, id));
  }

  async pause(userId: string, id: string) {
    const trip = await this.trip(userId, id);
    if (trip.status !== 'active') {
      throw new ConflictException({ code: 'INVALID_TRIP_STATE', title: 'Status tidak valid', detail: 'Hanya sesi aktif yang dapat dijeda.' });
    }
    await this.db.query(`UPDATE trips SET status = 'paused', paused_at = now(), updated_at = now() WHERE id = $1`, [id]);
    return summary(await this.trip(userId, id));
  }

  async resume(userId: string, id: string) {
    const trip = await this.trip(userId, id);
    if (trip.status !== 'paused' || !trip.paused_at) {
      throw new ConflictException({ code: 'INVALID_TRIP_STATE', title: 'Status tidak valid', detail: 'Hanya sesi yang dijeda yang dapat dilanjutkan.' });
    }
    const paused = Math.max(0, Math.floor((Date.now() - new Date(trip.paused_at).getTime()) / 1000));
    await this.db.query(
      `UPDATE trips SET status = 'active', paused_seconds = paused_seconds + $2, paused_at = NULL, updated_at = now() WHERE id = $1`,
      [id, paused],
    );
    return summary(await this.trip(userId, id));
  }

  async addPoints(userId: string, id: string, dto: TripPointsDto) {
    const trip = await this.trip(userId, id);
    if (trip.status !== 'active') {
      throw new ConflictException({ code: 'INVALID_TRIP_STATE', title: 'Status tidak valid', detail: 'Titik hanya dapat ditambahkan pada sesi aktif.' });
    }
    if (dto.points.length === 0) return { accepted: 0, duplicates: 0, rejected: [] };

    const previousRows = await this.db.query<StoredPoint>(
      `SELECT seq, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
              accuracy_m, recorded_at, quality
       FROM trip_points WHERE trip_id = $1 AND quality = 'ok' ORDER BY seq DESC LIMIT 1`,
      [id],
    );
    // Gap detection follows the previous accepted point of any quality; distance
    // and spike checks follow the last good point. Without that separation one
    // tunnel would mark every later point as a gap forever.
    const seenRows = await this.db.query<StoredPoint>(
      `SELECT seq, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
              accuracy_m, recorded_at, quality
       FROM trip_points WHERE trip_id = $1 ORDER BY seq DESC LIMIT 1`,
      [id],
    );
    let lastGood: StoredPoint | undefined = previousRows[0];
    let lastSeen: StoredPoint | undefined = seenRows[0] ?? lastGood;
    const rejected: Array<{ seq: number; code: string }> = [];
    const seen = new Set<number>();
    let accepted = 0;
    let duplicates = 0;

    for (const point of dto.points) {
      if (seen.has(point.seq)) {
        rejected.push({ seq: point.seq, code: 'DUPLICATE_IN_BATCH' });
        continue;
      }
      seen.add(point.seq);
      const recordedAt = new Date(point.recordedAt);
      if (Number.isNaN(recordedAt.getTime()) || recordedAt.getTime() > Date.now() + 5 * 60_000) {
        rejected.push({ seq: point.seq, code: 'INVALID_TIMESTAMP' });
        continue;
      }

      let quality: 'ok' | 'low_accuracy' | 'spike' | 'gap' = 'ok';
      if (point.accuracyM > 100) quality = 'low_accuracy';
      if (quality === 'ok' && lastSeen) {
        const sinceSeen = (recordedAt.getTime() - new Date(lastSeen.recorded_at).getTime()) / 1000;
        if (sinceSeen > 60) quality = 'gap';
      }
      if (quality === 'ok' && lastGood) {
        const dt = (recordedAt.getTime() - new Date(lastGood.recorded_at).getTime()) / 1000;
        if (dt > 0 && haversine(lastGood, point) / dt > 55.6) quality = 'spike';
      }

      const result = await this.db.query<{ seq: number }>(
        `INSERT INTO trip_points (trip_id, seq, location, accuracy_m, speed_mps, heading_deg, recorded_at, quality)
         VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5, $6, $7, $8, $9)
         ON CONFLICT (trip_id, seq) DO NOTHING RETURNING seq`,
        [
          id, point.seq, point.lng, point.lat, point.accuracyM,
          point.speedMps ?? null, point.headingDeg ?? null, recordedAt, quality,
        ],
      );
      if (result.length === 0) {
        duplicates += 1;
        continue;
      }
      accepted += 1;
      const stored: StoredPoint = { seq: point.seq, lat: point.lat, lng: point.lng, accuracy_m: point.accuracyM, recorded_at: recordedAt, quality };
      lastSeen = stored;
      if (quality === 'ok') lastGood = stored;
    }

    await this.recalculate(id);
    return { accepted, duplicates, rejected };
  }

  private async recalculate(id: string): Promise<void> {
    const rows = await this.db.query<StoredPoint & { speed_mps: number | null }>(
      `SELECT seq, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
              accuracy_m, speed_mps, recorded_at, quality
       FROM trip_points WHERE trip_id = $1 ORDER BY seq ASC`,
      [id],
    );
    let distance = 0;
    let movingSeconds = 0;
    let maxSpeedMps = 0;
    let hasSpeed = false;
    let gaps = 0;
    let spikes = 0;
    let lowAccuracy = 0;
    let previous: StoredPoint | undefined;
    let previousGoodAt: number | null = null;
    let firstGood: StoredPoint | undefined;
    let lastGood: StoredPoint | undefined;
    for (const point of rows) {
      if (point.quality === 'gap') gaps += 1;
      if (point.quality === 'spike') spikes += 1;
      if (point.quality === 'low_accuracy') lowAccuracy += 1;
      if (previous && point.quality === 'ok' && previous.quality === 'ok' && point.accuracy_m <= 100) {
        distance += haversine(previous, point);
      }
      if (point.quality === 'ok') {
        const at = new Date(point.recorded_at).getTime();
        firstGood ??= point;
        lastGood = point;
        if (point.speed_mps !== null && Number.isFinite(point.speed_mps)) {
          hasSpeed = true;
          maxSpeedMps = Math.max(maxSpeedMps, point.speed_mps);
        }
        // Moving time only counts short hops between good fixes. A longer gap
        // means the rider was untracked, so it must not inflate the duration.
        if (previousGoodAt !== null) {
          const dt = (at - previousGoodAt) / 1000;
          if (dt > 0 && dt <= 60) movingSeconds += dt;
        }
        previousGoodAt = at;
      }
      if (point.quality !== 'spike' && point.quality !== 'low_accuracy') previous = point;
    }
    const tripRows = await this.db.query<TripRow>(`SELECT ${TRIP_COLUMNS} FROM trips WHERE id = $1`, [id]);
    const trip = tripRows[0];
    if (!trip) return;
    const now = trip.status === 'finished' && trip.ended_at ? new Date(trip.ended_at) : new Date();
    let paused = trip.paused_seconds;
    if (trip.status === 'paused' && trip.paused_at) paused += Math.floor((Date.now() - new Date(trip.paused_at).getTime()) / 1000);
    const duration = Math.max(0, Math.floor((now.getTime() - new Date(trip.started_at).getTime()) / 1000) - paused);
    const distanceM = Math.round(distance);
    const avg = duration > 0 ? Math.round((distanceM / 1000 / (duration / 3600)) * 10) / 10 : null;
    const maxSpeedKph = hasSpeed ? Math.round(maxSpeedMps * 3.6 * 10) / 10 : null;
    await this.db.query(
      `UPDATE trips SET distance_m = $2, duration_s = $3, avg_speed_kph = $4,
        moving_seconds = $5, max_speed_kph = $6, point_count = $7, data_quality = $8::jsonb,
        start_point = CASE WHEN $9::float8 IS NULL THEN NULL
          ELSE ST_SetSRID(ST_MakePoint($10::float8, $9::float8), 4326)::geography END,
        end_point = CASE WHEN $11::float8 IS NULL THEN NULL
          ELSE ST_SetSRID(ST_MakePoint($12::float8, $11::float8), 4326)::geography END,
        updated_at = now()
       WHERE id = $1`,
      [
        id, distanceM, duration, avg, Math.round(movingSeconds), maxSpeedKph, rows.length,
        JSON.stringify({ gaps, spikes, lowAccuracy, rejected: 0 }),
        firstGood?.lat ?? null, firstGood?.lng ?? null, lastGood?.lat ?? null, lastGood?.lng ?? null,
      ],
    );
  }

  async finish(userId: string, id: string) {
    const trip = await this.trip(userId, id);
    if (!['active', 'paused'].includes(trip.status)) {
      throw new ConflictException({ code: 'INVALID_TRIP_STATE', title: 'Status tidak valid', detail: 'Sesi sudah selesai.' });
    }
    let paused = trip.paused_seconds;
    if (trip.status === 'paused' && trip.paused_at) {
      paused += Math.max(0, Math.floor((Date.now() - new Date(trip.paused_at).getTime()) / 1000));
    }
    await this.db.query(
      `UPDATE trips SET status = 'finished', ended_at = now(), paused_at = NULL,
         paused_seconds = $2, updated_at = now() WHERE id = $1`,
      [id, paused],
    );
    await this.recalculate(id);
    await this.simplifyTrack(id);
    return summary(await this.trip(userId, id));
  }

  /** Ramer-Douglas-Peucker over the accepted points, stored for replay/read. */
  private async simplifyTrack(id: string): Promise<void> {
    const rows = await this.db.query<{ lat: number; lng: number }>(
      `SELECT ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng
       FROM trip_points WHERE trip_id = $1 AND quality = 'ok' ORDER BY seq ASC`,
      [id],
    );
    const epsilon = 25;
    const simplified = simplifyRdp(rows, epsilon);
    await this.db.query(
      `UPDATE trips SET track_simplified = $2::jsonb, track_epsilon_m = $3 WHERE id = $1`,
      [id, JSON.stringify(simplified), epsilon],
    );
  }

  async list(userId: string, limit = 20, cursor?: string) {
    const before = cursor ? decodeCursor(cursor) : null;
    const rows = await this.db.query<TripRow>(
      `SELECT ${TRIP_COLUMNS} FROM trips WHERE user_id = $1 ${before ? 'AND started_at < $3' : ''}
       ORDER BY started_at DESC LIMIT $2`,
      before ? [userId, limit + 1, before] : [userId, limit + 1],
    );
    const page = rows.slice(0, limit);
    return {
      items: page.map(summary),
      nextCursor: rows.length > limit ? encodeCursor(new Date(page[page.length - 1].started_at)) : null,
    };
  }

  async get(userId: string, id: string) {
    const row = await this.tripForViewer(userId, id);
    const track = await this.db.query<{ track_simplified: unknown }>('SELECT track_simplified FROM trips WHERE id = $1', [id]);
    return {
      ...summary(row),
      ownedByMe: row.user_id === userId,
      trackSimplified: track[0]?.track_simplified ?? [],
    };
  }

  async setSharing(userId: string, id: string, dto: TripSharingDto) {
    await this.trip(userId, id);
    const recipients = [...new Set((dto.sharedWith ?? []).filter((recipient) => recipient !== userId))];
    if (dto.visibility === 'shared' && recipients.length === 0) {
      throw new BadRequestException({ code: 'SHARE_EMPTY', title: 'Penerima kosong', detail: 'Pilih minimal satu penerima untuk berbagi.' });
    }
    if (recipients.length > 0) {
      const found = await this.db.query<{ id: string }>('SELECT id FROM users WHERE id = ANY($1::uuid[])', [recipients]);
      if (found.length !== recipients.length) {
        throw new BadRequestException({ code: 'SHARE_UNKNOWN_USER', title: 'Penerima tidak valid', detail: 'Satu atau lebih penerima tidak ditemukan.' });
      }
    }
    await this.db.query(
      `UPDATE trips SET visibility = $2, shared_with = $3::uuid[], updated_at = now() WHERE id = $1`,
      [id, dto.visibility, recipients],
    );
    return this.get(userId, id);
  }

  async points(userId: string, id: string, limit = 200, cursor?: number) {
    await this.tripForViewer(userId, id);
    const rows = await this.db.query<StoredPoint & { speed_mps: number | null; heading_deg: number | null }>(
      `SELECT seq, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
              accuracy_m, speed_mps, heading_deg, recorded_at, quality
       FROM trip_points
       WHERE trip_id = $1 ${cursor !== undefined ? 'AND seq > $3' : ''}
       ORDER BY seq ASC LIMIT $2`,
      cursor !== undefined ? [id, limit, cursor] : [id, limit],
    );
    return {
      items: rows.map((r) => ({
        seq: r.seq,
        lat: r.lat,
        lng: r.lng,
        accuracyM: r.accuracy_m,
        speedMps: r.speed_mps,
        headingDeg: r.heading_deg,
        recordedAt: new Date(r.recorded_at).toISOString(),
        quality: r.quality,
      })),
      nextCursor: rows.length === limit ? rows[rows.length - 1].seq : null,
    };
  }

  private waypoint(row: { id: string; seq: number; note: string | null; media_id: string | null; lat: number | null; lng: number | null; created_at: Date }) {
    return {
      id: row.id,
      seq: row.seq,
      note: row.note,
      mediaId: row.media_id,
      location: row.lat === null || row.lng === null ? null : { lat: row.lat, lng: row.lng },
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  async waypoints(userId: string, id: string, limit = 100, cursor?: number) {
    await this.tripForViewer(userId, id);
    const rows = await this.db.query<{ id: string; seq: number; note: string | null; media_id: string | null; lat: number | null; lng: number | null; created_at: Date }>(
      `SELECT id, seq, note, media_id, lat, lng, created_at FROM trip_waypoints
       WHERE trip_id = $1 ${cursor !== undefined ? 'AND seq > $3' : ''}
       ORDER BY seq ASC LIMIT $2`,
      cursor !== undefined ? [id, limit, cursor] : [id, limit],
    );
    return { items: rows.map((row) => this.waypoint(row)), nextCursor: rows.length === limit ? rows[rows.length - 1].seq : null };
  }

  async addWaypoint(userId: string, id: string, dto: TripWaypointDto) {
    const trip = await this.trip(userId, id);
    if (!['active', 'paused', 'finished'].includes(trip.status)) {
      throw new ConflictException({ code: 'INVALID_TRIP_STATE', title: 'Status tidak valid', detail: 'Waypoint tidak dapat ditambahkan pada sesi ini.' });
    }
    if (dto.mediaId) {
      const media = await this.db.query<{ id: string }>(
        `SELECT id FROM media_assets WHERE id = $1 AND owner_id = $2 AND status = 'ready'`,
        [dto.mediaId, userId],
      );
      if (!media[0]) {
        throw new BadRequestException({ code: 'MEDIA_NOT_ATTACHABLE', title: 'Foto tidak dapat dilampirkan', detail: 'Foto harus milik Anda dan sudah selesai diproses.' });
      }
    }
    const rows = await this.db.query<{ id: string; seq: number; note: string | null; media_id: string | null; lat: number | null; lng: number | null; created_at: Date }>(
      `INSERT INTO trip_waypoints (id, trip_id, author_id, seq, note, media_id, lat, lng)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (trip_id, seq) DO UPDATE
         SET note = EXCLUDED.note, media_id = EXCLUDED.media_id, lat = EXCLUDED.lat, lng = EXCLUDED.lng
       RETURNING id, seq, note, media_id, lat, lng, created_at`,
      [uuidv7(), id, userId, dto.seq, dto.note ?? null, dto.mediaId ?? null, dto.lat ?? null, dto.lng ?? null],
    );
    return this.waypoint(rows[0]);
  }
}
