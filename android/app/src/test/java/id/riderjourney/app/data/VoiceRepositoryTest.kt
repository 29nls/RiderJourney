package id.riderjourney.app.data

import id.riderjourney.app.data.api.VoiceApi
import id.riderjourney.app.data.api.VoiceLeaveDto
import id.riderjourney.app.data.api.VoiceTokenDto
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Test

class VoiceRepositoryTest {
    private val json = Json { ignoreUnknownKeys = true }

    @Test
    fun tokenReturnsServerVoiceCredentials() = runTest {
        val token = VoiceTokenDto(
            token = "signed-jwt",
            url = "wss://voice.test",
            roomName = "convoy-c1",
            role = "member",
            expiresIn = 300,
        )
        val repository = VoiceRepository(FakeVoiceApi(token = token), json)

        val result = repository.token("c1")

        assertEquals(token, result.getOrNull())
    }

    @Test
    fun leaveCallsServerAndReturnsConfirmation() = runTest {
        val api = FakeVoiceApi(
            token = VoiceTokenDto("jwt", "wss://voice.test", "convoy-c1", "member", 300),
        )
        val repository = VoiceRepository(api, json)

        val result = repository.leave("c1")

        assertEquals(VoiceLeaveDto(true), result.getOrNull())
        assertEquals("c1", api.leftConvoyId)
    }

    private class FakeVoiceApi(private val token: VoiceTokenDto) : VoiceApi {
        var leftConvoyId: String? = null
            private set

        override suspend fun voiceToken(id: String): VoiceTokenDto = token
        override suspend fun voiceLeave(id: String): VoiceLeaveDto {
            leftConvoyId = id
            return VoiceLeaveDto(true)
        }
    }
}
