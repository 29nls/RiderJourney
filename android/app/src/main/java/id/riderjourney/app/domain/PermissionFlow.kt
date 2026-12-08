package id.riderjourney.app.domain

enum class LocationPermissionStep { FOREGROUND, BACKGROUND, DONE }

/**
 * Foreground location is requested first; background location only after, and
 * only when the session actually needs it, behind an in-app disclosure. Pure so
 * the ordering and graceful-denial behaviour are unit-tested.
 */
object PermissionFlow {
    fun next(
        foregroundGranted: Boolean,
        backgroundGranted: Boolean,
        backgroundRequired: Boolean,
    ): LocationPermissionStep = when {
        !foregroundGranted -> LocationPermissionStep.FOREGROUND
        backgroundRequired && !backgroundGranted -> LocationPermissionStep.BACKGROUND
        else -> LocationPermissionStep.DONE
    }
}