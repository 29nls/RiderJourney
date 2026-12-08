package id.riderjourney.app.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VoiceStateMachineTest {
    private fun state() = VoiceState()

    @Test
    fun joinMovesToConnecting() {
        val s = VoiceStateMachine.reduce(state(), VoiceEvent.Join)
        assertEquals(VoiceStatus.CONNECTING, s.status)
    }

    @Test
    fun pttStartsMutedAndOnlyTransmitsWhilePressed() {
        var s = VoiceStateMachine.reduce(state(), VoiceEvent.Join)
        s = VoiceStateMachine.reduce(s, VoiceEvent.Connected)
        assertEquals(VoiceStatus.CONNECTED, s.status)
        assertTrue(s.muted)
        assertFalse(s.transmitting)

        s = VoiceStateMachine.reduce(s, VoiceEvent.PressTalk)
        assertFalse(s.muted)
        assertTrue(s.transmitting)

        s = VoiceStateMachine.reduce(s, VoiceEvent.ReleaseTalk)
        assertTrue(s.muted)
        assertFalse(s.transmitting)
    }

    @Test
    fun openMicTransmitsUntilMuted() {
        var s = VoiceStateMachine.reduce(state(), VoiceEvent.Join)
        s = VoiceStateMachine.reduce(s, VoiceEvent.SetMode(VoiceMode.OPEN_MIC))
        s = VoiceStateMachine.reduce(s, VoiceEvent.Connected)
        assertFalse(s.muted)
        assertTrue(s.transmitting)

        s = VoiceStateMachine.reduce(s, VoiceEvent.ToggleMute)
        assertTrue(s.muted)
        assertFalse(s.transmitting)

        s = VoiceStateMachine.reduce(s, VoiceEvent.ToggleMute)
        assertFalse(s.muted)
        assertTrue(s.transmitting)
    }

    @Test
    fun kickedAndConvoyEndedReturnToIdleAndCloseMic() {
        var s = VoiceStateMachine.reduce(state(), VoiceEvent.Join)
        s = VoiceStateMachine.reduce(s, VoiceEvent.Connected)
        s = VoiceStateMachine.reduce(s, VoiceEvent.ToggleMute)
        val kicked = VoiceStateMachine.reduce(s, VoiceEvent.Kicked)
        assertEquals(VoiceStatus.IDLE, kicked.status)
        assertTrue(kicked.muted)
        assertFalse(kicked.transmitting)

        val ended = VoiceStateMachine.reduce(s, VoiceEvent.ConvoyEnded)
        assertEquals(VoiceStatus.IDLE, ended.status)
        assertFalse(ended.transmitting)
    }

    @Test
    fun tokenExpiryReconnectsWithoutTransmitting() {
        var s = VoiceStateMachine.reduce(state(), VoiceEvent.Join)
        s = VoiceStateMachine.reduce(s, VoiceEvent.Connected)
        s = VoiceStateMachine.reduce(s, VoiceEvent.PressTalk)
        val refreshed = VoiceStateMachine.reduce(s, VoiceEvent.TokenExpired)
        assertEquals(VoiceStatus.RECONNECTING, refreshed.status)
        assertFalse(refreshed.transmitting)
    }

    @Test
    fun failureSurfacesError() {
        val s = VoiceStateMachine.reduce(state(), VoiceEvent.Failed("boom"))
        assertEquals(VoiceStatus.ERROR, s.status)
        assertEquals("boom", s.error)
    }
}