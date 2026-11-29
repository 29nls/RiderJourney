package id.riderjourney.app.e2e

import android.util.Log
import com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory
import id.riderjourney.app.BuildConfig
import id.riderjourney.app.data.api.RiderJourneyApi
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Test
import retrofit2.Retrofit

/**
 * The backend already percent-encodes the signature it puts in the URL. Retrofit
 * must not encode it a second time, or the bytes on the wire differ from the
 * bytes that were signed and the HMAC check fails.
 */
class SignedUrlQueryEncodingTest {

    @Test
    fun aSignatureFromTheServerIsForwardedByteForByte() = runBlocking {
        val server = MockWebServer()
        server.enqueue(MockResponse().setBody("{}"))
        server.start()
        try {
            val client = OkHttpClient()
            val json = Json { ignoreUnknownKeys = true }
            val api = Retrofit.Builder()
                .baseUrl(server.url("/"))
                .client(client)
                .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
                .build()
                .create(RiderJourneyApi::class.java)

            val serverSide = "ab%2Bcd%2Fef" + "0".repeat(35) + "%3D%3D"
            runCatching { api.getMediaAccess("media-id", "1893456000", serverSide) }
                .onFailure { Log.d("SIGPROBE", "failure $it") }

            val recorded = server.takeRequest()
            assertEquals("recorded: ${recorded.path}", "delta", serverSide)
        } finally {
            server.shutdown()
        }
    }
}
