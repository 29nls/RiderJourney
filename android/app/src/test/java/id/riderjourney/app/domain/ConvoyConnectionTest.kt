package id.riderjourney.app.domain

import org.junit.Assert.assertEquals
import org.junit.Test

class ConvoyConnectionTest {
    @Test
    fun startsConnecting() {
        val tracker = ConvoyConnectionTracker(staleAfterMs = 20_000)
        assertEquals(ConvoyConnectionState.CONNECTING, tracker.state(0))
    }

    @Test
    fun liveRequiresRecentData() {
        val tracker = ConvoyConnectionTracker(staleAfterMs = 20_000)
        tracker.onStatus("connected")
        tracker.onData(1_000)
        assertEquals(ConvoyConnectionState.LIVE, tracker.state(5_000))
    }

    @Test
    fun connectedWithoutAnyDataIsStale() {
        val tracker = ConvoyConnectionTracker(staleAfterMs = 20_000)
        tracker.onStatus("connected")
        assertEquals(ConvoyConnectionState.STALE, tracker.state(10_000))
    }

    @Test
    fun liveBecomesStaleAfterTheWindow() {
        val tracker = ConvoyConnectionTracker(staleAfterMs = 20_000)
        tracker.onStatus("connected")
        tracker.onData(1_000)
        assertEquals(ConvoyConnectionState.LIVE, tracker.state(21_000))
        assertEquals(ConvoyConnectionState.STALE, tracker.state(21_002))
    }

    @Test
    fun offlineAndDeniedMapToOffline() {
        val tracker = ConvoyConnectionTracker()
        tracker.onStatus("offline")
        assertEquals(ConvoyConnectionState.OFFLINE, tracker.state(0))
        tracker.onStatus("denied")
        assertEquals(ConvoyConnectionState.OFFLINE, tracker.state(0))
    }

    @Test
    fun reconnectingMapsToConnecting() {
        val tracker = ConvoyConnectionTracker()
        tracker.onStatus("reconnecting")
        assertEquals(ConvoyConnectionState.CONNECTING, tracker.state(0))
    }
}