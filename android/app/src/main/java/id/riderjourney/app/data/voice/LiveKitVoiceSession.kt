package id.riderjourney.app.data.voice

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import io.livekit.android.LiveKit
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class LiveKitVoiceSession @Inject constructor(
    @ApplicationContext context: Context,
) : VoiceSession {
    private val room = LiveKit.create(context.applicationContext)

    override suspend fun connect(url: String, token: String) {
        room.connect(url, token)
        // Never open the mic implicitly: the caller enables it only for an
        // explicit mode (open-mic) or a physical push-to-talk press.
        room.localParticipant.setMicrophoneEnabled(false)
    }

    override suspend fun setMuted(muted: Boolean) {
        room.localParticipant.setMicrophoneEnabled(!muted)
    }

    override suspend fun disconnect() {
        room.localParticipant.setMicrophoneEnabled(false)
        room.disconnect()
    }
}