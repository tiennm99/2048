package com.miti99.twopoweleven.ui.game

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.FileProvider
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.data.SharedPictures
import com.miti99.twopoweleven.game.GameMode
import com.miti99.twopoweleven.play.GameUi
import com.miti99.twopoweleven.ui.common.LocalPictures
import com.miti99.twopoweleven.ui.common.Pictures
import java.io.File
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** The share sheet needs about this long to cover the button. */
private const val SHEET_MILLIS = 600L

/** Shares the picture of a game through the share sheet of the system. A second tap meanwhile does nothing. */
@Composable
fun rememberShareResult(shared: SharedPictures): (GameMode, GameUi) -> Unit {
    val context = LocalContext.current
    val pictures = LocalPictures.current
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val scope = rememberCoroutineScope()
    return remember(shared, context, pictures, lifecycle) {
        var job: Job? = null
        val share: (GameMode, GameUi) -> Unit = { mode, ui ->
            if (job?.isActive != true) {
                job = scope.launch {
                    try {
                        val picture = saveResult(context, pictures, shared, mode, ui)
                        // The player may have left the app meanwhile.
                        if (!lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) return@launch
                        context.startActivity(shareSheet(context, picture))
                        delay(SHEET_MILLIS)
                    } catch (_: IOException) {
                        Toast.makeText(context, R.string.share_failed, Toast.LENGTH_LONG).show()
                    } catch (_: ActivityNotFoundException) {
                        Toast.makeText(context, R.string.share_failed, Toast.LENGTH_LONG).show()
                    }
                }
            }
        }
        share
    }
}

private suspend fun saveResult(context: Context, pictures: Pictures, shared: SharedPictures, mode: GameMode, ui: GameUi): File {
    val picture = drawResult(context, pictures, mode, ui)
    return withContext(Dispatchers.IO) {
        shared.save { if (!picture.compress(Bitmap.CompressFormat.PNG, 100, it)) throw IOException("The picture was not written") }
    }
}

private fun shareSheet(context: Context, picture: File): Intent {
    val uri: Uri = FileProvider.getUriForFile(context, "${context.packageName}.shared", picture)
    val title = context.getString(R.string.share)
    val send = Intent(Intent.ACTION_SEND)
        .setType("image/png")
        .putExtra(Intent.EXTRA_STREAM, uri)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    // The right to read goes with the clip, which also lets the sheet show the picture.
    send.clipData = ClipData.newRawUri(title, uri)
    return Intent.createChooser(send, title)
}
