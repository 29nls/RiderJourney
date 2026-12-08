package id.riderjourney.app.domain

/**
 * Chooses the GPS cadence from speed so a stopped rider does not drain the
 * battery. Moving uses a tight cadence; idle backs off. Pure and unit-testable.
 */
object AdaptiveSampling {
    const val MOVING_INTERVAL_MS = 5_000L
    const val IDLE_INTERVAL_MS = 30_000L
    const val MOVING_SPEED_MPS = 1.4 // about 5 km/h
    const val MOVING_DISTANCE_M = 3f
    const val IDLE_DISTANCE_M = 10f

    fun isMoving(speedMps: Double?): Boolean = (speedMps ?: 0.0) >= MOVING_SPEED_MPS

    fun intervalMs(speedMps: Double?): Long = if (isMoving(speedMps)) MOVING_INTERVAL_MS else IDLE_INTERVAL_MS

    fun minDistanceM(speedMps: Double?): Float = if (isMoving(speedMps)) MOVING_DISTANCE_M else IDLE_DISTANCE_M

    fun intervalForMoving(moving: Boolean): Long = if (moving) MOVING_INTERVAL_MS else IDLE_INTERVAL_MS

    fun minDistanceForMoving(moving: Boolean): Float = if (moving) MOVING_DISTANCE_M else IDLE_DISTANCE_M
}