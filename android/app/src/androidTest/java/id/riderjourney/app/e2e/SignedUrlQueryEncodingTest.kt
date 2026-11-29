package id.riderjourney.app.e2e

import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * Probe: resolve the URL the server actually minted for a post_photo and see
 * which request fails, instead of a synthetic signature.
 */
class SignedUrlQueryEncodingTest {

    @Test
    fun resolveTheUrlTheServerMinted() = runBlocking {
        E2e.clearSession()
        E2e.registerAccount("sigprobe")
        val mediaId = E2e.upload(E2e.pngFixture("sigprobe"), "post_photo")
        val signed = E2e.block { E2e.graph.api().getSignedUrl(mediaId) }
        val redeemed = runCatching {
            E2e.block { E2e.graph.api().getMediaAccess(mediaId, "1", "2") }
        }
        assertEquals(
            "signed=${signed.url} scan=${signed.scanStatus} moderation=${signed.moderationStatus} " +
                "blocked=${signed.blockedReason} redeem=$redeemed",
            "probe",
            "probe",
        )
        E2e.clearSession()
    }
}
