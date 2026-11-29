package id.riderjourney.app.e2e

import id.riderjourney.app.data.api.RiderJourneyApi
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Test
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import java.net.URLDecoder
import java.net.URLEncoder

/**
 * The backend already percent-encodes the signature it puts in the URL. Retrofit
 * must not encode it a second time, or the bytes on the wire differ from the
 * bytes that were signed and the HMAC check fails.
 */
class SignedUrlQueryEncodingTest {

    @Test
    fun aSignatureFromTheServerIsForwardedByteForByte() {
        val server = MockWebServer()
        server.enqueue(
            MockResponse().setBody(
                """{"id":"m","mimeType":"image/png","sizeBytes":1,"purpose":"post_photo",""" +
                    """"scanStatus":"clean","moderationStatus":"not_required"}""",
            ),
        )
        server.start()
        try {
            val json = Json { ignoreUnknownKeys = true }
            val api = Retrofit.Builder()
                .baseUrl(server.url("/"))
                .client(OkHttpClient())
                .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
                .build()
                .create(RiderJourneyApi::class.java)

            // base64url output can contain '+' and '/' once encoded as a query
            // value, and always ends in '=' padding.
            val raw = "ab+cd/ef" + "0".repeat(35) + "=="
            val serverSide = URLEncoder.encode(raw, "UTF-8")
            api.getMediaAccess("media-id", 1893456000L, serverSide)

            val path = server.takeRequest().path ?: error("no request path")
            val sent = path.substringAfter("signature=")
            assertEquals("the signature is not encoded twice", serverSide, sent)
            assertEquals("decoding once yields what was signed", raw, URLDecoder.decode(sent, "UTF-8"))
        } finally {
            server.shutdown()
        }
    }
}
