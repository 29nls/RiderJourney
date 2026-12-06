package id.riderjourney.app.data.voice

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object VoiceSessionModule {
    @Provides
    @Singleton
    fun voiceSession(implementation: LiveKitVoiceSession): VoiceSession = implementation
}
