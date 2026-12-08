package id.riderjourney.app.ui

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import id.riderjourney.app.domain.LocationPermissionStep
import id.riderjourney.app.domain.PermissionFlow

/**
 * In-app disclosure shown before requesting location. Foreground permission is
 * requested first; background location is a separate, later step and only when
 * the session needs it (PermissionFlow). Denial is graceful: the caller decides
 * what to do and the dialog can always be dismissed.
 *
 * Callers: the map "show my location" action and the session/covoy start action.
 */
@Composable
fun LocationDisclosureDialog(
    backgroundRequired: Boolean,
    onForegroundResult: (Boolean) -> Unit,
    onBackgroundResult: (Boolean) -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    var foregroundGranted by remember { mutableStateOf(hasPermission(context, Manifest.permission.ACCESS_FINE_LOCATION)) }
    var backgroundGranted by remember { mutableStateOf(hasBackgroundLocation(context)) }

    val foregroundLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        val granted = result[Manifest.permission.ACCESS_FINE_LOCATION] == true || result[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        foregroundGranted = granted
        onForegroundResult(granted)
    }
    val backgroundLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        backgroundGranted = granted
        onBackgroundResult(granted)
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Aktifkan lokasi") },
        text = {
            Text(
                "Lokasi dipakai untuk menampilkan posisi Anda di peta dan membaginya ke anggota konvoi. " +
                    "Berbagi hanya selama sesi aktif, dapat dijeda atau dihentikan kapan saja dari notifikasi. " +
                    "Lokasi latar belakang diminta terpisah agar tracking tetap jalan saat layar mati.",
            )
        },
        confirmButton = {
            TextButton(onClick = {
                when (PermissionFlow.next(foregroundGranted, backgroundGranted, backgroundRequired)) {
                    LocationPermissionStep.FOREGROUND ->
                        foregroundLauncher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
                    LocationPermissionStep.BACKGROUND ->
                        backgroundLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                    LocationPermissionStep.DONE -> onDismiss()
                }
            }) { Text("Lanjutkan") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Nanti") } },
    )
}

private fun hasPermission(context: Context, permission: String): Boolean =
    ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED

private fun hasBackgroundLocation(context: Context): Boolean =
    Build.VERSION.SDK_INT < 29 || hasPermission(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION)