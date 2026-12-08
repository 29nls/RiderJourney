package id.riderjourney.app.domain

enum class VoiceStatus { IDLE, CONNECTING, CONNECTED, RECONNECTING, ERROR }

enum class VoiceMode { PUSH_TO_TALK, OPEN_MIC }

data class VoiceState(
    val status: VoiceStatus = VoiceStatus.IDLE,
    val mode: VoiceMode = VoiceMode.PUSH_TO_TALK,
    val muted: Boolean = true,
    val transmitting: Boolean = false,
    val error: String? = null,
)

sealed interface VoiceEvent {
    data object Join : VoiceEvent
    data object Connected : VoiceEvent
    data object Reconnecting : VoiceEvent
    data object TokenExpired : VoiceEvent
    data object Left : VoiceEvent
    data object Kicked : VoiceEvent
    data object ConvoyEnded : VoiceEvent
    data object ToggleMute : VoiceEvent
    data object PressTalk : VoiceEvent
    data object ReleaseTalk : VoiceEvent
    data class SetMode(val mode: VoiceMode) : VoiceEvent
    data class Failed(val message: String) : VoiceEvent
}

/**
 * Pure voice state machine. The microphone is only "transmitting" in OPEN_MIC
 * (and not muted) or while PUSH_TO_TALK is physically pressed, so no code path
 * opens the mic without a user action. Android-independent for unit testing.
 */
object VoiceStateMachine {
    fun reduce(state: VoiceState, event: VoiceEvent): VoiceState = when (event) {
        VoiceEvent.Join -> state.copy(status = VoiceStatus.CONNECTING, error = null)
        VoiceEvent.Connected -> state.copy(
            status = VoiceStatus.CONNECTED,
            error = null,
            muted = state.mode == VoiceMode.PUSH_TO_TALK,
            transmitting = state.mode == VoiceMode.OPEN_MIC,
        )
        VoiceEvent.Reconnecting, VoiceEvent.TokenExpired ->
            if (state.status == VoiceStatus.IDLE) state else state.copy(status = VoiceStatus.RECONNECTING, transmitting = false)
        VoiceEvent.Left, VoiceEvent.Kicked, VoiceEvent.ConvoyEnded ->
            state.copy(status = VoiceStatus.IDLE, muted = true, transmitting = false, error = null)
        VoiceEvent.ToggleMute -> when (state.status) {
            VoiceStatus.CONNECTED -> {
                val muted = !state.muted
                state.copy(muted = muted, transmitting = !muted && state.mode == VoiceMode.OPEN_MIC)
            }
            else -> state
        }
        VoiceEvent.PressTalk -> if (state.status == VoiceStatus.CONNECTED && state.mode == VoiceMode.PUSH_TO_TALK) {
            state.copy(muted = false, transmitting = true)
        } else state
        VoiceEvent.ReleaseTalk -> if (state.mode == VoiceMode.PUSH_TO_TALK) {
            state.copy(muted = true, transmitting = false)
        } else state
        is VoiceEvent.SetMode -> when (state.status) {
            VoiceStatus.CONNECTED -> state.copy(mode = event.mode, muted = event.mode == VoiceMode.PUSH_TO_TALK, transmitting = event.mode == VoiceMode.OPEN_MIC)
            else -> state.copy(mode = event.mode)
        }
        is VoiceEvent.Failed -> state.copy(status = VoiceStatus.ERROR, transmitting = false, error = event.message)
    }
}