package com.miti99.twopoweleven

import android.app.Application
import android.content.Context
import androidx.datastore.core.handlers.ReplaceFileCorruptionHandler
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.preferencesDataStore
import com.miti99.twopoweleven.data.GamesRepository
import com.miti99.twopoweleven.data.Overview
import com.miti99.twopoweleven.data.Settings
import com.miti99.twopoweleven.data.SettingsRepository
import com.miti99.twopoweleven.data.SharedPictures
import com.miti99.twopoweleven.feedback.Sounds
import com.miti99.twopoweleven.ui.common.Pictures
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

// A damaged file is replaced by an empty one: losing it beats not starting at all.
private val Context.settingsStore by preferencesDataStore(
    name = "settings",
    corruptionHandler = ReplaceFileCorruptionHandler { emptyPreferences() },
)
private val Context.gamesStore by preferencesDataStore(
    name = "games",
    corruptionHandler = ReplaceFileCorruptionHandler { emptyPreferences() },
)

/** Holds what lives as long as the process. */
class GameApplication : Application() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    val settings: SettingsRepository by lazy { SettingsRepository(settingsStore, scope) }
    val games: GamesRepository by lazy { GamesRepository(gamesStore, scope) }

    /** Null until the first read is done. */
    val overview: StateFlow<Overview?> by lazy { games.overview.stateIn(scope, SharingStarted.Eagerly, null) }

    val sounds: Sounds by lazy { Sounds(this) { currentSettings.sound } }
    val pictures: Pictures by lazy { Pictures(resources) }

    val sharedPictures: SharedPictures by lazy { SharedPictures(File(cacheDir, "shared")) }

    val currentSettings: Settings get() = settings.settings.value ?: Settings()

    override fun onCreate() {
        super.onCreate()
        // Starts the first reads before the first screen needs them.
        overview
        settings
        sounds
    }

    fun removeOldPictures() {
        scope.launch(Dispatchers.IO) { sharedPictures.removeOld() }
    }

    /** Deletes all that the app keeps. */
    fun wipe() {
        games.clear()
        settings.update { Settings() }
        scope.launch(Dispatchers.IO) { sharedPictures.clear() }
    }
}
