package id.riderjourney.app.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GeoTest {
    @Test
    fun oneDegreeOfLatitudeIsAbout111km() {
        val distance = Geo.distanceM(0.0, 0.0, 1.0, 0.0)
        assertTrue("was $distance", distance in 110_000.0..112_000.0)
    }

    @Test
    fun identicalPointsAreZero() {
        assertEquals(0.0, Geo.distanceM(-6.2, 106.8, -6.2, 106.8), 0.0001)
    }

    @Test
    fun bearingNorthIsZeroAndEastIsNinety() {
        assertEquals(0.0, Geo.bearingDeg(0.0, 0.0, 1.0, 0.0), 0.5)
        assertEquals(90.0, Geo.bearingDeg(0.0, 0.0, 0.0, 1.0), 0.5)
    }
}