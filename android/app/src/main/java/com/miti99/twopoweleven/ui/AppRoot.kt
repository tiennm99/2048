package com.miti99.twopoweleven.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalView
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.miti99.twopoweleven.GameApplication
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.data.Settings
import com.miti99.twopoweleven.data.Slot
import com.miti99.twopoweleven.feedback.Haptics
import com.miti99.twopoweleven.play.currentDay
import com.miti99.twopoweleven.ui.common.Feedback
import com.miti99.twopoweleven.ui.common.LocalFeedback
import com.miti99.twopoweleven.ui.common.LocalPictures
import com.miti99.twopoweleven.ui.common.Picture
import com.miti99.twopoweleven.ui.common.coveredBy
import com.miti99.twopoweleven.ui.common.ignoreTouchesWhile
import com.miti99.twopoweleven.ui.common.rememberSystemReducedMotion
import com.miti99.twopoweleven.ui.common.rememberToday
import com.miti99.twopoweleven.ui.game.GameScreen
import com.miti99.twopoweleven.ui.home.ConfirmToday
import com.miti99.twopoweleven.ui.home.HomeScreen
import com.miti99.twopoweleven.ui.settings.SettingsOverlay
import com.miti99.twopoweleven.ui.stats.StatsScreen
import com.miti99.twopoweleven.ui.theme.LocalReducedMotion
import kotlinx.coroutines.launch

/** Counts how often all data was deleted. The games of an earlier count are never shown again. */
class Generation : ViewModel() {
    var count by mutableIntStateOf(0)
}

/** The screens: home below, at most one game or the statistics above it, and the settings on top of all. */
@Composable
fun AppRoot(app: GameApplication) {
    val settings by app.settings.settings.collectAsStateWithLifecycle()
    val overview by app.overview.collectAsStateWithLifecycle()
    val generation = viewModel { Generation() }
    val current = settings ?: Settings()
    val reducedMotion = current.reducedMotion ?: rememberSystemReducedMotion()
    val view = LocalView.current
    val feedback = remember(view) { Feedback(app.sounds, Haptics(view) { app.currentSettings.vibration }) }

    var openKey by rememberSaveable { mutableStateOf<String?>(null) }
    val open = Slot.of(openKey)
    var showSettings by rememberSaveable { mutableStateOf(false) }
    var showStats by rememberSaveable { mutableStateOf(false) }
    // Date of the unfinished challenge that is being asked about.
    var askedDay by rememberSaveable { mutableStateOf<Long?>(null) }
    val today = rememberToday()
    val scroll = rememberScrollState()
    val scope = rememberCoroutineScope()

    // 0 is the game in full, 1 is home; in between both are there, as during the back gesture.
    val away = remember { Animatable(if (openKey == null) 1f else 0f) }
    val homeInView by remember { derivedStateOf { away.value > 0f } }
    val duration = if (reducedMotion) 0 else 220

    fun openSlot(slot: Slot) {
        openKey = slot.id
        scope.launch { away.animateTo(0f, tween(duration)) }
    }

    /** All days share one place on the disk, so a game of another day must not be replaced without asking. */
    fun openDaily() {
        val other = overview?.daily?.unfinishedBesides(currentDay())
        if (other != null) askedDay = other else openSlot(Slot.Daily(currentDay()))
    }

    fun goHome() {
        scope.launch {
            away.animateTo(1f, tween(duration))
            openKey = null
        }
    }

    /** Lets home shine through as far as the back gesture has gone. */
    fun followBack(progress: Float?) {
        scope.launch { if (progress == null) away.animateTo(0f, tween(duration)) else away.snapTo(progress * .5f) }
    }

    CompositionLocalProvider(
        LocalFeedback provides feedback,
        LocalPictures provides app.pictures,
        LocalReducedMotion provides reducedMotion,
    ) {
        Box(Modifier.fillMaxSize()) {
            Picture(R.drawable.bg_home, Modifier.fillMaxSize(), ContentScale.Crop)
            if (open == null || homeInView) {
                HomeScreen(
                    overview = overview,
                    today = today,
                    scroll = scroll,
                    onOpen = { openSlot(Slot.Mode(it)) },
                    onDaily = ::openDaily,
                    onStats = { showStats = true },
                    onSettings = { showSettings = true },
                    modifier = Modifier
                        .graphicsLayer { alpha = away.value }
                        .coveredBy(open != null || showStats || showSettings || askedDay != null),
                )
            }
            if (open != null) {
                Box(
                    // The second tap of a quick pair on a card must not play a move.
                    Modifier.ignoreTouchesWhile { away.value > 0f }.graphicsLayer {
                        alpha = 1 - away.value
                        val scale = if (reducedMotion) 1f else 1 - .1f * away.value
                        scaleX = scale
                        scaleY = scale
                    },
                ) {
                    // At midnight one challenge follows the other without a way over home.
                    key(open.id) {
                        GameScreen(
                            slot = open,
                            games = app.games,
                            generation = generation.count,
                            covered = showStats || showSettings,
                            onHome = ::goHome,
                            onToday = { openKey = Slot.Daily(currentDay()).id },
                            onBackGesture = ::followBack,
                            onSettings = { showSettings = true },
                        )
                    }
                }
            }
            // The card shows them while it goes away, too.
            var shownDay by remember { mutableLongStateOf(today) }
            askedDay?.let { shownDay = it }
            ConfirmToday(
                visible = askedDay != null,
                day = shownDay,
                score = overview?.daily?.progress?.score ?: 0,
                onDismiss = { askedDay = null },
                onKeep = {
                    askedDay = null
                    openSlot(Slot.Daily(shownDay))
                },
                onToday = {
                    askedDay = null
                    openSlot(Slot.Daily(currentDay()))
                },
            )
            StatsScreen(showStats, overview, today, onClose = { showStats = false })
            SettingsOverlay(
                visible = showSettings,
                settings = current,
                onChange = app.settings::update,
                onWipe = {
                    app.games.clear()
                    app.settings.update { Settings() }
                    generation.count += 1
                    openKey = null
                    askedDay = null
                    showSettings = false
                    scope.launch { away.snapTo(1f) }
                },
                onClose = { showSettings = false },
            )
        }
    }
}
