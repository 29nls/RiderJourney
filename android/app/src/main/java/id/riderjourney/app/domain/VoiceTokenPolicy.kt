package id.riderjourney.app.domain

/** Decides when a short-lived voice token must be re-minted before it expires. */
object VoiceTokenPolicy {
    const val REFRESH_MARGIN_MS = 30_000L

    fun expiresAtMs(issuedAtMs: Long, expiresInSeconds: Int): Long =
        issuedAtMs + expiresInSeconds.coerceAtLeast(0) * 1_000L

    fun shouldRefresh(expiresAtMs: Long, nowMs: Long, marginMs: Long = REFRESH_MARGIN_MS): Boolean =
        nowMs >= expiresAtMs - marginMs

    fun refreshDelayMs(expiresAtMs: Long, nowMs: Long, marginMs: Long = REFRESH_MARGIN_MS): Long =
        (expiresAtMs - marginMs - nowMs).coerceAtLeast(0L)
}