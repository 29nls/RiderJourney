package id.riderjourney.app.domain

/** Coverage indicator for a convoy realtime session. */
enum class ConvoyConnectionState { CONNECTING, LIVE, STALE, OFFLINE }

/**
 * Pure state for the connection/coverage badge.
 *
 * Socket liveness and data freshness are separate: a socket can be LIVE while the
 * last position update is old, which is STALE, not LIVE. Kept free of Android
 * APIs so it is unit-testable without a device.
 */
class ConvoyConnectionTracker(private val staleAfterMs: Long = 20_000L) {
    private var socketState = ConvoyConnectionState.CONNECTING
    private var lastUpdateMs: Long? = null

    fun onStatus(status: String) {
        socketState = fromStatus(status)
        if (socketState == ConvoyConnectionState.LIVE) lastUpdateMs = null
    }

    fun onData(nowMs: Long) {
        lastUpdateMs = nowMs
    }

    fun state(nowMs: Long): ConvoyConnectionState {
        if (socketState != ConvoyConnectionState.LIVE) return socketState
        val last = lastUpdateMs ?: return ConvoyConnectionState.STALE
        return if (nowMs - last > staleAfterMs) ConvoyConnectionState.STALE else ConvoyConnectionState.LIVE
    }

    companion object {
        fun fromStatus(status: String): ConvoyConnectionState = when (status) {
            "connected" -> ConvoyConnectionState.LIVE
            "offline", "error", "denied", "disconnected" -> ConvoyConnectionState.OFFLINE
            else -> ConvoyConnectionState.CONNECTING
        }
    }
}