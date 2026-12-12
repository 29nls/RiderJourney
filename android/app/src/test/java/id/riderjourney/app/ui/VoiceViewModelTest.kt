package id.riderjourney.app.ui

import id.riderjourney.app.data.VoiceRepository
import id.riderjourney.app.data.api.VoiceApi
import id.riderjourney.app.data.api.VoiceLeaveDto
import id.riderjourney.app.data.api.VoiceTokenDto
import id.riderjourney.app.data.voice.VoiceSession
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import kotlinx.serialization.json.Json
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class VoiceViewModelTest {
    private val dispatcher = UnconfinedTestDispatcher()

    @Before
    fun setUp() {
        Dispatchers.setMain(dispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun joinWithoutMicrophonePermissionDoesNotFetchTokenOrConnect() = runTest {
        val api = FakeVoiceApi(token())
        val session = FakeVoiceSession()
        val viewModel = viewModel(api, session)

        viewModel.join("c1", microphoneGranted = false)

        assertEquals(0, api.tokenCalls)
        assertEquals(0, session.connectCalls)
        assertEquals("Izin mikrofon diperlukan untuk voice.", viewModel.state.value.error)
    }

    @Test
    fun grantedPermissionConnectsVoiceSessionWithServerCredentials() = runTest {
        val token = token()
        val session = FakeVoiceSession()
        val viewModel = viewModel(FakeVoiceApi(token), session)

        viewModel.join("c1", microphoneGranted = true)

        val state = viewModel.state.value
        assertTrue(state.isReady)
        assertFalse(state.isConnecting)
        assertEquals(token, state.token)
        assertEquals(1, session.connectCalls)
        assertEquals(token.url, session.lastUrl)
        assertEquals(token.token, session.lastToken)
        assertNull(state.error)
    }

    @Test
    fun connectFailureSurfacesErrorAndDoesNotMarkRoomReady() = runTest {
        val session = FakeVoiceSession(connectError = RuntimeException("voice unavailable"))
        val viewModel = viewModel(FakeVoiceApi(token()), session)

        viewModel.join("c1", microphoneGranted = true)

        val state = viewModel.state.value
        assertFalse(state.isReady)
        assertFalse(state.isConnecting)
        assertEquals("voice unavailable", state.error)
    }

    @Test
    fun leaveDisconnectsVoiceSessionAndClearsState() = runTest {
        val api = FakeVoiceApi(token())
        val session = FakeVoiceSession()
        val viewModel = viewModel(api, session)
        viewModel.join("c1", microphoneGranted = true)
        assertTrue(viewModel.state.value.isReady)

        viewModel.leave()

        val state = viewModel.state.value
        assertFalse(state.isReady)
        assertNull(state.token)
        assertNull(state.error)
        assertEquals(1, session.disconnectCalls)
        assertEquals(1, api.leaveCalls)
    }

    @Test
    fun joinSurfacesServerError() = runTest {
        val api = FakeVoiceApi(token(), tokenError = RuntimeException("server down"))
        val viewModel = viewModel(api, FakeVoiceSession())

        viewModel.join("c1", microphoneGranted = true)

        val state = viewModel.state.value
        assertFalse(state.isReady)
        assertFalse(state.isConnecting)
        assertEquals("server down", state.error)
    }

    private fun token() = VoiceTokenDto("jwt", "wss://voice.test", "convoy-c1", "member", 300)

    private fun viewModel(
        api: FakeVoiceApi,
        session: FakeVoiceSession,
    ): VoiceViewModel = VoiceViewModel(
        VoiceRepository(api, Json { ignoreUnknownKeys = true }),
        session,
    )

    private class FakeVoiceApi(
        private val token: VoiceTokenDto,
        private val tokenError: Throwable? = null,
    ) : VoiceApi {
        var tokenCalls: Int = 0
            private set
        var leaveCalls: Int = 0
            private set

        override suspend fun voiceToken(id: String): VoiceTokenDto {
            tokenCalls++
            tokenError?.let { throw it }
            return token
        }

        override suspend fun voiceLeave(id: String): VoiceLeaveDto {
            leaveCalls++
            return VoiceLeaveDto(true)
        }
    }

    private class FakeVoiceSession(
        private val connectError: Throwable? = null,
    ) : VoiceSession {
        var connectCalls: Int = 0
            private set
        var disconnectCalls: Int = 0
            private set
        var lastUrl: String? = null
            private set
        var lastToken: String? = null
            private set

        override suspend fun connect(url: String, token: String) {
            connectCalls++
            lastUrl = url
            lastToken = token
            connectError?.let { throw it }
        }

        override suspend fun setMuted(muted: Boolean) {
            // No-op for the fake; the real session toggles the LiveKit mic.
        }

        override suspend fun disconnect() {
            disconnectCalls++
        }
    }
}
