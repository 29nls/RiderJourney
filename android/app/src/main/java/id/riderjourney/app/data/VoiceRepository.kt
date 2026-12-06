package id.riderjourney.app.data

import id.riderjourney.app.data.api.VoiceApi
import id.riderjourney.app.data.api.VoiceLeaveDto
import id.riderjourney.app.data.api.VoiceTokenDto
import kotlinx.serialization.json.Json
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class VoiceRepository @Inject constructor(
    private val api: VoiceApi,
    private val json: Json,
) {
    suspend fun token(convoyId: String): Result<VoiceTokenDto> = apiCall(json) { api.voiceToken(convoyId) }

    suspend fun leave(convoyId: String): Result<VoiceLeaveDto> = apiCall(json) { api.voiceLeave(convoyId) }
}
