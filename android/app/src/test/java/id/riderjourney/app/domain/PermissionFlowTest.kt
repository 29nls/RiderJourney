package id.riderjourney.app.domain

import org.junit.Assert.assertEquals
import org.junit.Test

class PermissionFlowTest {
    @Test
    fun foregroundIsAlwaysRequestedFirst() {
        assertEquals(
            LocationPermissionStep.FOREGROUND,
            PermissionFlow.next(foregroundGranted = false, backgroundGranted = false, backgroundRequired = true),
        )
    }

    @Test
    fun backgroundOnlyAfterForegroundAndOnlyWhenRequired() {
        assertEquals(
            LocationPermissionStep.BACKGROUND,
            PermissionFlow.next(foregroundGranted = true, backgroundGranted = false, backgroundRequired = true),
        )
        assertEquals(
            LocationPermissionStep.DONE,
            PermissionFlow.next(foregroundGranted = true, backgroundGranted = false, backgroundRequired = false),
        )
    }

    @Test
    fun completeWhenEverythingGranted() {
        assertEquals(
            LocationPermissionStep.DONE,
            PermissionFlow.next(foregroundGranted = true, backgroundGranted = true, backgroundRequired = true),
        )
    }
}