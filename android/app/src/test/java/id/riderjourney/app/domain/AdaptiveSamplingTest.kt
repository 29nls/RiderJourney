package id.riderjourney.app.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AdaptiveSamplingTest {
    @Test
    fun movingUsesTightCadence() {
        assertTrue(AdaptiveSampling.isMoving(8.0))
        assertEquals(AdaptiveSampling.MOVING_INTERVAL_MS, AdaptiveSampling.intervalMs(8.0))
        assertEquals(AdaptiveSampling.MOVING_DISTANCE_M, AdaptiveSampling.minDistanceM(8.0))
    }

    @Test
    fun idleBacksOff() {
        assertFalse(AdaptiveSampling.isMoving(0.0))
        assertEquals(AdaptiveSampling.IDLE_INTERVAL_MS, AdaptiveSampling.intervalMs(0.0))
        assertEquals(AdaptiveSampling.IDLE_DISTANCE_M, AdaptiveSampling.minDistanceM(0.0))
    }

    @Test
    fun unknownSpeedIsTreatedAsIdle() {
        assertFalse(AdaptiveSampling.isMoving(null))
        assertEquals(AdaptiveSampling.IDLE_INTERVAL_MS, AdaptiveSampling.intervalMs(null))
    }
}