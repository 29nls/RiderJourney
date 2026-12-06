package id.riderjourney.app.data.api

import retrofit2.http.POST
import retrofit2.http.Path

interface VoiceApi {
    @POST("v1/convoys/{id}/voice/token")
    suspend fun voiceToken(@Path("id") id: String): VoiceTokenDto

    @POST("v1/convoys/{id}/voice/leave")
    suspend fun voiceLeave(@Path("id") id: String): VoiceLeaveDto
}
