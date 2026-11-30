package id.riderjourney.app.data.api

import id.riderjourney.app.data.TokenSession
import kotlinx.serialization.json.Json
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import java.util.concurrent.atomic.AtomicInteger

class TokenAuthenticatorTest {
    private lateinit var server: MockWebServer
    private val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
    }

    @Before
    fun startServer() {
        server = MockWebServer()
        server.start()
    }

    @After
    fun stopServer() = server.shutdown()

    private class FakeSession(
        private var access: String?,
        private var refresh: String?,
    ) : TokenSession {
        override fun accessToken(): String? = access
        override fun refreshToken(): String? = refresh

        override fun save(accessToken: String, refreshToken: String) {
            access = accessToken
            refresh = refreshToken
        }

        override fun clear() {
            access = null
            refresh = null
        }
    }

    private fun call(path: String, session: TokenSession): Response {
        val client = OkHttpClient.Builder()
            .authenticator(TokenAuthenticator(session, json, server.url("/").toString()))
            .build()
        val request = Request.Builder()
            .url(server.url(path))
            .header("Authorization", "Bearer old-token")
            .build()
        return client.newCall(request).execute()
    }

    private fun refreshedBody(): String =
        """{"accessToken":"new-token","refreshToken":"new-refresh","expiresIn":3600}"""

    @Test
    fun `a 401 that survives the refresh is returned instead of retried forever`() {
        val refreshes = AtomicInteger()
        val attempts = AtomicInteger()
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse =
                if (request.path == "/v1/auth/refresh") {
                    refreshes.incrementAndGet()
                    MockResponse().setResponseCode(200).setBody(refreshedBody())
                } else {
                    attempts.incrementAndGet()
                    MockResponse().setResponseCode(401).setBody("""{"code":"UNAUTHENTICATED"}""")
                }
        }

        val session = FakeSession("old-token", "refresh-token")
        call("/v1/media/one/url", session).use { response ->
            assertEquals("the caller must see the 401, not an IOException", 401, response.code)
        }
        assertEquals("one refresh per request", 1, refreshes.get())
        assertEquals("the request itself is sent twice", 2, attempts.get())
        assertEquals("new-token", session.accessToken())
    }

    @Test
    fun `a 401 that the refresh fixes is retried with the new token`() {
        val refreshes = AtomicInteger()
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse = when {
                request.path == "/v1/auth/refresh" -> {
                    refreshes.incrementAndGet()
                    MockResponse().setResponseCode(200).setBody(refreshedBody())
                }
                request.getHeader("Authorization") == "Bearer new-token" ->
                    MockResponse().setResponseCode(200).setBody("{}")
                else -> MockResponse().setResponseCode(401)
            }
        }

        val session = FakeSession("old-token", "refresh-token")
        call("/v1/media/one/url", session).use { response ->
            assertEquals(200, response.code)
        }
        assertEquals(1, refreshes.get())
        assertEquals("new-token", session.accessToken())
    }
}
