package id.riderjourney.app.e2e

import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Media ownership is enforced by the backend, and these tests prove the app
 * cannot widen it: another signed-in account cannot mint a URL for my media,
 * cannot delete it, cannot replay my capability against a different media id,
 * and a signed-out client cannot mint one at all.
 */
@RunWith(AndroidJUnit4::class)
class MediaSecurityE2ETest {

    @Before
    fun clearStoredSession() = E2e.clearSession()

    @After
    fun leaveNoSession() = E2e.clearSession()

    private fun mediaOwnedBy(prefix: String, purpose: String = "post_photo"): String {
        E2e.registerAccount(prefix)
        return E2e.upload(E2e.pngFixture("$prefix-media"), purpose)
    }

    @Test
    fun anotherAccountCannotMintASignedUrlForMyMedia() {
        val mediaId = mediaOwnedBy("sec-sign")
        E2e.registerAccount("sec-sign-other")

        val result = E2e.block { E2e.graph.mediaRepository().getSignedUrl(mediaId) }
        assertTrue("a different account must not get a capability URL", result.isFailure)
    }

    @Test
    fun anotherAccountCannotDeleteMyMedia() {
        val mediaId = mediaOwnedBy("sec-delete")
        E2e.registerAccount("sec-delete-other")

        val result = E2e.block { E2e.graph.mediaRepository().deleteMedia(mediaId) }
        assertTrue("a different account must not delete my media", result.isFailure)
    }

    @Test
    fun aSignedCapabilityIsBoundToItsMediaId() {
        // A shared purpose is serveable as soon as the scan clears it, so this
        // account holds a capability it can actually redeem.
        E2e.registerAccount("sec-binding")
        val first = E2e.upload(E2e.pngFixture("sec-binding-a"), "avatar")
        val second = E2e.upload(E2e.pngFixture("sec-binding-b"), "avatar")
        val (expires, signature) = E2e.signUrlParts(E2e.awaitOwnerUrl(first))

        val moved = E2e.redeemAnonymous(second, expires, signature)
        assertEquals("a signature minted for $first must not redeem $second", 401, moved)
        assertTrue(
            "the media id is part of the signature, so the foreign one is invalid: ${E2e.lastBody}",
            E2e.lastBody.orEmpty().contains("SIGNED_URL_INVALID"),
        )

        val own = E2e.redeemAnonymous(first, expires, signature)
        assertEquals("the signature must grant its own media: ${E2e.lastBody}", 200, own)

        // post_photo waits in review, and review withholds the mint: no URL is
        // handed out that the anonymous redemption would always refuse.
        val review = E2e.upload(E2e.pngFixture("sec-binding-c"), "post_photo")
        val state = E2e.block { E2e.graph.mediaRepository().getSignedUrl(review) }.getOrThrow()
        assertNull("a row in review must not mint a capability", state.url)
        assertEquals("MEDIA_NOT_READY", state.blockedReason)
        assertTrue("the caller must learn the row is under review", state.pendingReview)
    }

    @Test
    fun signedOutClientCannotMintASignedUrl() {
        val mediaId = mediaOwnedBy("sec-anon")
        E2e.clearSession()

        val result = E2e.block { E2e.graph.mediaRepository().getSignedUrl(mediaId) }
        assertTrue("no token means no capability URL", result.isFailure)
    }
}
