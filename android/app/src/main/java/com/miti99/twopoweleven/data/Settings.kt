package com.miti99.twopoweleven.data

import android.util.Log
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import java.io.IOException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/** @property reducedMotion null follows the system. */
data class Settings(
    val sound: Boolean = true,
    val vibration: Boolean = true,
    val reducedMotion: Boolean? = null,
)

class SettingsRepository(private val store: DataStore<Preferences>, private val scope: CoroutineScope) {

    /** Null until the first read is done. */
    val settings: StateFlow<Settings?> = store.data
        .retryReads(TAG)
        .map { Settings(it[SOUND] ?: true, it[VIBRATION] ?: true, it[REDUCED_MOTION]) }
        .stateIn(scope, SharingStarted.Eagerly, null)

    fun update(change: (Settings) -> Settings) {
        scope.launch {
            try {
                store.edit { saved ->
                    val next = change(Settings(saved[SOUND] ?: true, saved[VIBRATION] ?: true, saved[REDUCED_MOTION]))
                    saved[SOUND] = next.sound
                    saved[VIBRATION] = next.vibration
                    if (next.reducedMotion == null) saved.remove(REDUCED_MOTION) else saved[REDUCED_MOTION] = next.reducedMotion
                }
            } catch (error: IOException) {
                Log.w(TAG, "Cannot save the settings", error)
            }
        }
    }

    private companion object {
        const val TAG = "Settings"
        val SOUND = booleanPreferencesKey("sound")
        val VIBRATION = booleanPreferencesKey("vibration")
        val REDUCED_MOTION = booleanPreferencesKey("reduced_motion")
    }
}
