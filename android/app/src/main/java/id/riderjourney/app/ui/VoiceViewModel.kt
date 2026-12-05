package id.riderjourney.app.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import id.riderjourney.app.data.VoiceRepository
import id.riderjourney.app.data.api.VoiceTokenDto
import id.riderjourney.app.data.voice.VoiceSession
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class VoiceUiState(
    val isReady: Boolean = false,
    val isConnecting: Boolean = false,
    val token: VoiceTokenDto? = null,
    val error: String? = null,
)

@HiltViewModel
class VoiceViewModel @Inject constructor(
    private val repository: VoiceRepository,
    private val session: VoiceSession,
) : ViewModel() {
    private val _state = MutableStateFlow(VoiceUiState())
    val state: StateFlow<VoiceUiState> = _state.asStateFlow()
    private var joinedConvoyId: String? = null

    fun join(convoyId: String, microphoneGranted: Boolean) {
        if (!microphoneGranted) {
            _state.value = VoiceUiState(error = "Izin mikrofon diperlukan untuk voice.")
            return
        }
        joinedConvoyId = convoyId
        viewModelScope.launch {
            _state.update { it.copy(isConnecting = true, error = null) }
            repository.token(convoyId).fold(
                onSuccess = { token ->
                    runCatching { session.connect(token.url, token.token) }
                        .onSuccess {
                            _state.update {
                                it.copy(
                                    isReady = true,
                                    isConnecting = false,
                                    token = token,
                                    error = null,
                                )
                            }
                        }
                        .onFailure { error ->
                            _state.update {
                                it.copy(
                                    isConnecting = false,
                                    error = error.message ?: "Gagal menyambung voice.",
                                )
                            }
                        }
                },
                onFailure = { error ->
                    _state.update { it.copy(isConnecting = false, error = error.message) }
                },
            )
        }
    }

    fun leave() {
        val convoyId = joinedConvoyId ?: return
        joinedConvoyId = null
        viewModelScope.launch {
            _state.update { it.copy(isConnecting = true) }
            runCatching { session.disconnect() }
            repository.leave(convoyId).fold(
                onSuccess = { _state.value = VoiceUiState() },
                onFailure = { error -> _state.value = VoiceUiState(error = error.message) },
            )
        }
    }
}
