package com.miti99.twopoweleven

import android.graphics.Color
import android.os.Bundle
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.miti99.twopoweleven.ui.AppRoot

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))
        val app = application as GameApplication
        // The first frame should already show the records. Capped, so that slow storage cannot look like a hang.
        val latest = SystemClock.uptimeMillis() + LONGEST_SPLASH_MILLIS
        splash.setKeepOnScreenCondition {
            SystemClock.uptimeMillis() < latest && (app.settings.settings.value == null || app.overview.value == null)
        }
        setContent { AppRoot(app) }
    }

    /** Also when the player comes back to a game that was still in memory, which may be days later. */
    override fun onStart() {
        super.onStart()
        (application as GameApplication).removeOldPictures()
    }

    private companion object {
        const val LONGEST_SPLASH_MILLIS = 1_500L
    }
}
