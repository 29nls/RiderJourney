package id.riderjourney.app.data.api

import id.riderjourney.app.data.TokenSession
import kotlinx.serialization.json.Json
import okhttp3.Authenticator
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.Route
import id.riderjourney.app.BuildConfig

/**
 * Refreshes an expired access token at most once per call: OkHttp asks again
 * after every 401, so a token the server keeps refusing would be refreshed and
 * retried until the follow-up cap and surface as `Too many follow-up requests:
 * 21` instead of the 401.
 */
class TokenAuthenticator(
    private val tokens: TokenSession,
    private val json: Json,
    private val refreshBaseUrl: String = BuildConfig.API_BASE_URL,
) : Authenticator {
    private val lock = Any()
    private val refreshClient = OkHttpClient()

    override fun authenticate(route: Route?, response: Response): Request? {
        if (response.request.url.encodedPath.contains("/v1/auth/")) return null
        // This response already follows an earlier exchange for the same call, so
        // a refresh has been tried once; a second one cannot fix the token.
        if (response.followUps() > 0) return null
        val sentToken = response.request.header("Authorization")?.removePrefix("Bearer ")
        synchronized(lock) {
            val current = tokens.accessToken()
            if (current != null && current != sentToken) {
                return response.request.newBuilder().header("Authorization", "Bearer $current").build()
            }
            val refresh = tokens.refreshToken() ?: return null
            val body = json.encodeToString(RefreshRequest.serializer(), RefreshRequest(refresh))
                .toRequestBody("application/json".toMediaType())
            val request = Request.Builder()
                .url(refreshBaseUrl.trimEnd('/') + "/v1/auth/refresh")
                .post(body)
                .build()
            return try {
                refreshClient.newCall(request).execute().use { refreshed ->
                    if (!refreshed.isSuccessful) {
                        tokens.clear()
                        null
                    } else {
                        val payload = json.decodeFromString(RefreshResponse.serializer(), refreshed.body?.string().orEmpty())
                        tokens.save(payload.accessToken, payload.refreshToken)
                        response.request.newBuilder().header("Authorization", "Bearer ${payload.accessToken}").build()
                    }
                }
            } catch (_: Exception) {
                null
            }
        }
    }

    /** Responses already exchanged for this call: a redirect or an auth retry. */
    private fun Response.followUps(): Int {
        var count = 0
        var prior = priorResponse
        while (prior != null) {
            count++
            prior = prior.priorResponse
        }
        return count
    }
}
