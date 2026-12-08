import { HttpException, HttpStatus } from '@nestjs/common';
import { ProviderFailure } from './types.js';

/**
 * Maps an HTTP 429 from a provider (Stadia quota exhaustion) to PROVIDER_RATE_LIMITED,
 * carrying Retry-After when present. Returns normally for any other status.
 */
export function throwIfRateLimited(response: Response, message: string): void {
  if (response.status !== 429) return;
  const retryAfter = Number(response.headers.get('retry-after'));
  throw new ProviderFailure(
    'PROVIDER_RATE_LIMITED',
    message,
    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
  );
}

export function throwProviderError(error: unknown): never {
  if (error instanceof ProviderFailure) {
    // A rate-limited provider is not a dead provider: quota exhaustion returns
    // 429 (Stadia) until the next billing cycle, so surface it as 429 rather
    // than a misleading 503 "provider down".
    const rateLimited = error.code === 'PROVIDER_RATE_LIMITED';
    const status = rateLimited
      ? HttpStatus.TOO_MANY_REQUESTS
      : HttpStatus.SERVICE_UNAVAILABLE;
    const title = rateLimited
      ? 'Provider sedang membatasi permintaan'
      : error.code === 'PROVIDER_NOT_CONFIGURED'
        ? 'Provider belum dikonfigurasi'
        : 'Provider tidak tersedia';
    throw new HttpException(
      { statusCode: status, code: error.code, title, detail: error.message, retryAfterSeconds: error.retryAfterSeconds ?? 30 },
      status,
    );
  }
  throw error;
}
