package com.miti99.twopoweleven.ui.common

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.miti99.twopoweleven.play.currentDay
import com.miti99.twopoweleven.play.millisToTomorrow
import kotlinx.coroutines.delay

/** The clock or the time zone can be changed while the app is open, so the date is looked at this often. */
private const val LONGEST_WAIT_MILLIS = 30_000L

/** The date of the device in days since 1970. It follows midnight, and whatever was changed while the app was away. */
@Composable
fun rememberToday(): Long {
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    var today by remember { mutableLongStateOf(currentDay()) }
    LaunchedEffect(lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while (true) {
                today = currentDay()
                delay(minOf(millisToTomorrow(), LONGEST_WAIT_MILLIS))
            }
        }
    }
    return today
}
