package id.riderjourney.app.data.voice

interface VoiceSession {
    suspend fun connect(url: String, token: String)
    suspend fun disconnect()
    suspend fun setMuted(muted: Boolean)
}