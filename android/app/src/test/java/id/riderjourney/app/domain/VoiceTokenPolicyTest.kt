package id.riderjourney.app.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VoiceTokenPolicyTest {
    @Test
    fun notDueBeforeMargin() {
        val expiresAt = VoiceTokenPolicy.expiresAtMs(issuedAtMs = 1_000, expiresInSeconds = 300)
        assertFalse(VoiceTokenPolicy.shouldRefresh(expiresAt, nowMs = 1_000))
    }

    @Test
    fun dueInsideTheRefreshMargin() {
        val expiresAt = VoiceTokenPolicy.expiresAtMs(issuedAtMs = 0, expiresInSeconds = 300)
        assertTrue(VoiceTokenPolicy.shouldRefresh(expiresAt, nowMs = 270_000))
    }

    @Test
    fun delayIsZeroOnceDue() {
        val expiresAt = 300_000L
        assertEquals(0L, VoiceTokenPolicy.refreshDelayMs(expiresAt, nowMs = 280_000))
    }

    @Test
    fun delayCountsDownBeforeDue() {
        val expiresAt = 300_000L
        assertEquals(200_000L, VoiceTokenPolicy.refreshDelayMs(expiresAt, nowMs = 70_000))
    }
}