package id.riderjourney.app.data.api

import kotlinx.serialization.Serializable

@Serializable
data class VoiceTokenDto(
    val token: String,
    val url: String,
    val roomName: String,
    val role: String,
    val expiresIn: Int,
)

@Serializable
data class VoiceLeaveDto(val left: Boolean = true)
