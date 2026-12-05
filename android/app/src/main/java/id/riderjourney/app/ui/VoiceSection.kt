package id.riderjourney.app.ui

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import id.riderjourney.app.ui.components.MessageBanner
import id.riderjourney.app.ui.components.SectionCard

@Composable
fun VoiceSection(
    convoyId: String,
    enabled: Boolean,
    viewModel: VoiceViewModel = hiltViewModel(),
) {
    val context = LocalContext.current
    val state by viewModel.state.collectAsStateWithLifecycle()
    val microphoneLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted -> viewModel.join(convoyId, granted) }

    val joinVoice = {
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO,
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            viewModel.join(convoyId, microphoneGranted = true)
        } else {
            microphoneLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    SectionCard("Voice konvoi") {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Voice memakai mikrofon. Izin diminta saat gabung.")
            state.error?.let { MessageBanner(it, isError = true) }
            val token = state.token
            when {
                state.isReady && token != null -> {
                    Text("Room: ${token.roomName}", style = MaterialTheme.typography.bodyMedium)
                    Text(
                        "Peran: ${token.role}. Kredensial berlaku ${token.expiresIn} detik.",
                        style = MaterialTheme.typography.bodySmall,
                    )
                    Text("Audio tersambung.", style = MaterialTheme.typography.bodySmall)
                    OutlinedButton(
                        onClick = viewModel::leave,
                        enabled = !state.isConnecting,
                        modifier = Modifier.fillMaxWidth(),
                    ) { Text("Keluar voice") }
                }
                state.isConnecting -> {
                    Text("Menyambung voice...", style = MaterialTheme.typography.bodySmall)
                }
                else -> {
                    Button(
                        onClick = joinVoice,
                        enabled = enabled,
                        modifier = Modifier.fillMaxWidth(),
                    ) { Text("Gabung voice") }
                }
            }
        }
    }
}
