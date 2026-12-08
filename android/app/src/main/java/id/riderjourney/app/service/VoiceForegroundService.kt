package id.riderjourney.app.service

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import dagger.hilt.android.AndroidEntryPoint
import id.riderjourney.app.MainActivity
import id.riderjourney.app.data.ConvoyRepository
import id.riderjourney.app.data.VoiceRepository
import id.riderjourney.app.data.voice.VoiceSession
import id.riderjourney.app.domain.VoiceEvent
import id.riderjourney.app.domain.VoiceMode
import id.riderjourney.app.domain.VoiceState
import id.riderjourney.app.domain.VoiceStateMachine
import id.riderjourney.app.domain.VoiceStatus
import id.riderjourney.app.domain.VoiceTokenPolicy
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import javax.inject.Inject

/**
 * Voice intercom foreground service (type microphone).
 *
 * Started only from an explicit foreground UI action. Android 12+ throws
 * ForegroundServiceStartNotAllowedException when a background start is attempted;
 * Android 14+ also verifies RECORD_AUDIO at creation for a microphone FGS
 * (SecurityException). Both failure paths are handled: start() returns false and
 * the service stops itself instead of crashing.
 *
 * The microphone is opened only for open-mic mode or a physical push-to-talk
 * press (VoiceStateMachine). Open-mic uses the SDK/server VAD; noise suppression
 * is configured on the LiveKit RoomOptions processor per LiveKit's docs.
 */
@AndroidEntryPoint
class VoiceForegroundService : Service() {
    @Inject lateinit var repository: VoiceRepository
    @Inject lateinit var convoys: ConvoyRepository
    @Inject lateinit var session: VoiceSession

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var state = VoiceState()
    private var convoyId: String? = null
    private var audioManager: AudioManager? = null
    private var focusRequest: AudioFocusRequest? = null
    private var refreshJob: Job? = null
    private var watchJob: Job? = null

    override fun onCreate() {
        super.onCreate()
        audioManager = getSystemService(AudioManager::class.java)
        createChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_LEAVE -> { leaveAndStop(); return START_NOT_STICKY }
            ACTION_TOGGLE_MUTE -> { toggleMute(); return START_STICKY }
            ACTION_PTT_DOWN -> { setTalk(true); return START_STICKY }
            ACTION_PTT_UP -> { setTalk(false); return START_STICKY }
        }
        val id = intent?.getStringExtra(EXTRA_CONVOY_ID) ?: convoyId
        if (id == null) { stopSelf(); return START_NOT_STICKY }
        convoyId = id
        if (!startAsForeground()) return START_NOT_STICKY
        join(id)
        return START_STICKY
    }

    private fun startAsForeground(): Boolean = try {
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
        true
    } catch (_: SecurityException) {
        // Android 14+: microphone FGS requires RECORD_AUDIO and a visible app.
        stopSelf()
        false
    }

    private fun join(id: String) {
        scope.launch {
            state = VoiceStateMachine.reduce(state, VoiceEvent.Join)
            updateNotification()
            repository.token(id).fold(
                onSuccess = { token ->
                    runCatching { session.connect(token.url, token.token) }
                        .onSuccess {
                            state = VoiceStateMachine.reduce(state, VoiceEvent.Connected)
                            applyMic()
                            requestAudioFocus()
                            scheduleRefresh(id, token.expiresIn)
                            watchConvoy(id)
                            updateNotification()
                        }
                        .onFailure { fail(it) }
                },
                onFailure = { fail(it) },
            )
        }
    }

    private fun scheduleRefresh(id: String, expiresInSeconds: Int) {
        refreshJob?.cancel()
        val now = System.currentTimeMillis()
        val expiresAt = VoiceTokenPolicy.expiresAtMs(now, expiresInSeconds)
        val delayMs = VoiceTokenPolicy.refreshDelayMs(expiresAt, now)
        refreshJob = scope.launch {
            delay(delayMs)
            state = VoiceStateMachine.reduce(state, VoiceEvent.TokenExpired)
            updateNotification()
            repository.token(id).onSuccess { token ->
                runCatching { session.connect(token.url, token.token) }
                    .onSuccess {
                        state = VoiceStateMachine.reduce(state, VoiceEvent.Connected)
                        applyMic()
                        scheduleRefresh(id, token.expiresIn)
                        updateNotification()
                    }
                    .onFailure { fail(it) }
            }
        }
    }

    /** Auto-leave when the convoy ends or membership is lost (kick/leave). */
    private fun watchConvoy(id: String) {
        watchJob?.cancel()
        watchJob = scope.launch {
            while (isActive) {
                delay(15_000)
                convoys.active().fold(
                    onSuccess = { active ->
                        val ended = active == null || active.id != id || active.status in setOf("completed", "cancelled") || active.membershipStatus != "active"
                        if (ended) {
                            state = VoiceStateMachine.reduce(state, VoiceEvent.ConvoyEnded)
                            leaveAndStop()
                        }
                    },
                    onFailure = { /* transient network error: keep the call alive */ },
                )
            }
        }
    }

    private fun toggleMute() {
        state = VoiceStateMachine.reduce(state, VoiceEvent.ToggleMute)
        applyMic()
        updateNotification()
    }

    private fun setTalk(pressed: Boolean) {
        state = VoiceStateMachine.reduce(state, if (pressed) VoiceEvent.PressTalk else VoiceEvent.ReleaseTalk)
        applyMic()
        updateNotification()
    }

    private fun applyMic() {
        val muted = !state.transmitting
        scope.launch { runCatching { session.setMuted(muted) } }
    }

    private fun setMode(mode: VoiceMode) {
        state = VoiceStateMachine.reduce(state, VoiceEvent.SetMode(mode))
        applyMic()
        updateNotification()
    }

    private fun fail(error: Throwable) {
        state = VoiceStateMachine.reduce(state, VoiceEvent.Failed(error.message ?: "Gagal menyambung voice."))
        updateNotification()
    }

    private fun requestAudioFocus() {
        val am = audioManager ?: return
        am.mode = AudioManager.MODE_IN_COMMUNICATION
        val attributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(attributes)
            .setWillPauseWhenDucked(false)
            .setOnAudioFocusChangeListener { /* navigation/music duck around us; keep the call */ }
            .build()
        focusRequest = request
        am.requestAudioFocus(request)
        routeAudio(am)
    }

    private fun routeAudio(am: AudioManager) {
        val canUseBluetooth = Build.VERSION.SDK_INT < 31 ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED
        if (Build.VERSION.SDK_INT >= 31) {
            val devices = am.availableCommunicationDevices
            val target = (if (canUseBluetooth) devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO } else null)
                ?: devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
            if (target != null) am.setCommunicationDevice(target)
        } else {
            @Suppress("DEPRECATION")
            run {
                if (canUseBluetooth) {
                    am.startBluetoothSco()
                    am.isBluetoothScoOn = true
                } else {
                    am.isSpeakerphoneOn = true
                }
            }
        }
    }

    private fun abandonAudioFocus() {
        focusRequest?.let { audioManager?.abandonAudioFocusRequest(it) }
        focusRequest = null
        audioManager?.mode = AudioManager.MODE_NORMAL
    }

    private fun leaveAndStop() {
        val id = convoyId
        convoyId = null
        refreshJob?.cancel()
        watchJob?.cancel()
        scope.launch { runCatching { session.disconnect() } }
        if (id != null) scope.launch { repository.leave(id) }
        abandonAudioFocus()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun buildNotification(): Notification {
        val openApp = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val toggle = PendingIntent.getService(this, 1, Intent(this, VoiceForegroundService::class.java).setAction(ACTION_TOGGLE_MUTE), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val leave = PendingIntent.getService(this, 2, Intent(this, VoiceForegroundService::class.java).setAction(ACTION_LEAVE), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val title = when (state.status) {
            VoiceStatus.CONNECTED -> if (state.transmitting) "Voice konvoi: menyala" else "Voice konvoi: senyap"
            VoiceStatus.CONNECTING, VoiceStatus.RECONNECTING -> "Voice konvoi: menyambung"
            VoiceStatus.ERROR -> "Voice konvoi: gagal"
            VoiceStatus.IDLE -> "Voice konvoi"
        }
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(if (state.status == VoiceStatus.ERROR) state.error ?: "" else "Mikrofon hanya aktif saat Anda menekan bicara atau mode open-mic.")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(openApp)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .addAction(0, if (state.transmitting) "Senyapkan" else "Buka mic", toggle)
            .addAction(0, "Keluar", leave)
            .build()
    }

    private fun updateNotification() {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return
        NotificationManagerCompat.from(this).notify(NOTIFICATION_ID, buildNotification())
    }

    private fun createChannel() {
        val manager = getSystemService(NotificationManager::class.java)
        if (manager.getNotificationChannel(CHANNEL_ID) == null) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Voice konvoi", NotificationManager.IMPORTANCE_LOW),
            )
        }
    }

    override fun onDestroy() {
        refreshJob?.cancel()
        watchJob?.cancel()
        abandonAudioFocus()
        scope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        const val ACTION_LEAVE = "id.riderjourney.app.action.VOICE_LEAVE"
        const val ACTION_TOGGLE_MUTE = "id.riderjourney.app.action.VOICE_TOGGLE_MUTE"
        const val ACTION_PTT_DOWN = "id.riderjourney.app.action.VOICE_PTT_DOWN"
        const val ACTION_PTT_UP = "id.riderjourney.app.action.VOICE_PTT_UP"
        const val EXTRA_CONVOY_ID = "convoy_id"
        private const val CHANNEL_ID = "voice_intercom"
        private const val NOTIFICATION_ID = 42

        /**
         * Must be called from a visible, foreground UI action. Returns false when
         * the system refuses the start (Android 12+ background start restriction)
         * so the caller can fall back to an inline UI without crashing.
         */
        fun start(context: Context, convoyId: String): Boolean = try {
            val intent = Intent(context, VoiceForegroundService::class.java).putExtra(EXTRA_CONVOY_ID, convoyId)
            ContextCompat.startForegroundService(context, intent)
            true
        } catch (_: Exception) {
            false
        }
    }
}