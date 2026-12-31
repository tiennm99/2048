package com.miti99.twopoweleven.ui.game

import android.os.SystemClock
import androidx.activity.compose.PredictiveBackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.systemGestureExclusion
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.data.Achievement
import com.miti99.twopoweleven.data.GamesRepository
import com.miti99.twopoweleven.data.SharedPictures
import com.miti99.twopoweleven.data.Slot
import com.miti99.twopoweleven.feedback.Sound
import com.miti99.twopoweleven.feedback.mergeSound
import com.miti99.twopoweleven.game.Action
import com.miti99.twopoweleven.game.Direction
import com.miti99.twopoweleven.game.GameMode
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.Modes
import com.miti99.twopoweleven.play.GameUi
import com.miti99.twopoweleven.play.GameViewModel
import com.miti99.twopoweleven.play.Outcome
import com.miti99.twopoweleven.play.dateText
import com.miti99.twopoweleven.play.groupDigits
import com.miti99.twopoweleven.ui.common.IconButton
import com.miti99.twopoweleven.ui.common.LocalFeedback
import com.miti99.twopoweleven.ui.common.TextButton
import com.miti99.twopoweleven.ui.common.Tones
import com.miti99.twopoweleven.ui.common.coveredBy
import com.miti99.twopoweleven.ui.common.rememberToday
import com.miti99.twopoweleven.ui.home.ConfirmToday
import com.miti99.twopoweleven.ui.label
import com.miti99.twopoweleven.ui.rules.RulesOverlay
import com.miti99.twopoweleven.ui.texts
import com.miti99.twopoweleven.ui.theme.LocalReducedMotion
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first

/** Larger text than this would push the board aside; the texts in the dialogs scroll and have no such limit. */
private const val LARGEST_FONT_SCALE = 1.3f
private val LARGEST_TILE = 150.dp

/** The system gives an app at most this much of each edge back from its own gestures. */
private val EXCLUSION = 200.dp

/** The rest between the last movement on the board and a dialog about it. */
private const val OUTCOME_PAUSE_MILLIS = 420L
private const val NOTICE_MILLIS = 4_000L

/**
 * A move can be taken back from a dialog, which hides the board from screen readers. They only speak up when a
 * text changes that they already know, so the board needs this long to be back before anything is said.
 */
private const val UNCOVER_MILLIS = 300L

/**
 * One mode being played, or the challenge of a day.
 *
 * @param onToday Opens the challenge of today in place of an earlier one.
 * @param generation Grows when all data is deleted, which calls for new state.
 * @param covered Whether something else lies on top of the screen.
 * @param onBackGesture Follows a back gesture from 0 to 1; null when it is called off.
 */
@Composable
fun GameScreen(
    slot: Slot,
    games: GamesRepository,
    shared: SharedPictures,
    generation: Int,
    covered: Boolean,
    onHome: () -> Unit,
    onToday: () -> Unit,
    onBackGesture: (Float?) -> Unit,
    onSettings: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val id = slot.mode
    val mode = Modes.of(id)
    val challenge = (slot as? Slot.Daily)?.challenge
    val model = viewModel<GameViewModel>(
        key = "${slot.id}/$generation",
        factory = viewModelFactory { initializer { GameViewModel(mode, games, SystemClock::elapsedRealtime, daily = challenge) } },
    )
    val ui by model.ui.collectAsStateWithLifecycle()
    val feedback = LocalFeedback.current
    val quick = LocalReducedMotion.current

    val coveredNow by rememberUpdatedState(covered)
    var showRules by rememberSaveable { mutableStateOf(false) }
    var askNew by rememberSaveable { mutableStateOf(false) }
    var showOutcome by rememberSaveable { mutableStateOf(false) }

    val animator = remember(model) {
        BoardAnimator(mode.layout) { gains, chain ->
            val largest = gains.maxOfOrNull { it.points }
            if (largest == null) {
                feedback.sounds.play(Sound.SPAWN)
            } else {
                feedback.sounds.play(mergeSound(largest, chain))
                feedback.haptics.merge(largest)
            }
        }
    }
    animator.reducedMotion = quick
    LaunchedEffect(animator) { animator.run() }

    // The board that the animator has been given; a turn must not start from another one.
    val shownEpoch = remember(animator) { intArrayOf(0) }
    fun showBoard(now: GameUi) {
        if (!now.ready || shownEpoch[0] == now.epoch) return
        shownEpoch[0] = now.epoch
        animator.show(now.tiles, now.status, now.fresh)
    }
    LaunchedEffect(animator, ui.epoch) { showBoard(model.ui.value) }

    LaunchedEffect(animator, ui.outcome) {
        if (ui.outcome == null) showOutcome = false
        // It may still be open after the screen was turned.
        if (ui.outcome == null || showOutcome) return@LaunchedEffect
        snapshotFlow { animator.settled }.first { it }
        delay(OUTCOME_PAUSE_MILLIS)
        // The settings may have been opened meanwhile.
        snapshotFlow { coveredNow }.first { !it }
        showOutcome = true
        val over = ui.outcome as? Outcome.Over
        if (over == null || over.isGood) {
            feedback.sounds.play(Sound.WIN)
            feedback.haptics.win()
        } else {
            feedback.sounds.play(Sound.OVER)
        }
    }

    val rules = showRules || (ui.ready && ui.rulesUnseen)
    val dialog = rules || askNew || (showOutcome && ui.outcome != null)
    var resumed by remember { mutableStateOf(false) }
    var resumes by remember { mutableIntStateOf(0) }
    LifecycleResumeEffect(Unit) {
        resumed = true
        resumes += 1
        onPauseOrDispose {
            resumed = false
            model.setAttended(false)
        }
    }
    val attended = resumed && !covered && !dialog
    // Counted, because a pause can be too short for the screen to be composed in between.
    LaunchedEffect(model, attended, resumes) { model.setAttended(attended) }

    LaunchedEffect(model, ui.expired) {
        if (!ui.expired) return@LaunchedEffect
        model.dismissExpired()
        onToday()
    }

    fun act(action: Action) {
        if (!ui.ready || dialog || covered) return
        showBoard(model.ui.value)
        val turn = model.play(action)
        if (turn == null) {
            animator.nudge((action as? Action.Slide)?.direction)
            feedback.haptics.refuse()
            return
        }
        feedback.sounds.play(if (action is Action.Shoot) Sound.SHOOT else Sound.SLIDE)
        animator.play(turn.frames, model.ui.value.status, (action as? Action.Shoot)?.lane)
    }

    fun undo() {
        if (!ui.ready || rules || askNew || covered) return
        model.undo()
        // At once, so that what was still moving never shows up on the earlier board.
        showBoard(model.ui.value)
    }

    // A result names the new achievements itself, once the board has come to rest.
    val told = ui.newAchievements.firstOrNull().takeIf { attended && ui.outcome == null && !ui.recordNotice }
    LaunchedEffect(model, told) {
        if (told == null) return@LaunchedEffect
        delay(NOTICE_MILLIS)
        model.dismissAchievements(listOf(told))
    }

    LaunchedEffect(model, ui.recordNotice) {
        if (!ui.recordNotice) return@LaunchedEffect
        delay(NOTICE_MILLIS)
        model.dismissRecordNotice()
    }

    fun home() {
        model.leave()
        onHome()
    }

    // The dialogs below come later and so take the back gesture first.
    PredictiveBackHandler(enabled = !covered) { progress ->
        try {
            progress.collect { onBackGesture(it.progress) }
        } catch (cancelled: CancellationException) {
            onBackGesture(null)
            throw cancelled
        }
        home()
    }

    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, minOf(density.fontScale, LARGEST_FONT_SCALE))) {
        GameLayout(
            mode = mode,
            ui = ui,
            animator = animator,
            header = {
                val notice = when {
                    ui.recordNotice -> stringResource(R.string.record_off)
                    told != null -> describeAchievements(listOf(told))
                    else -> null
                }
                Header(id, model.goal, challenge?.day, notice, onBack = ::home, onRules = { showRules = true }, onSettings = onSettings)
            },
            clock = mode.clockMillis?.let {
                {
                    val total = remember(mode) { mode.status(mode.newGame(0)).timeLeftMillis ?: 1 }
                    ClockBar(model.timeLeft.collectAsStateWithLifecycle(), total, attended && ui.inProgress)
                }
            },
            onUndo = if (model.hasUndo) ::undo else null,
            onNew = { if (ui.inProgress) askNew = true else model.newGame() },
            onAction = ::act,
            onAim = { lane -> animator.aim(lane.takeUnless { ui.over }, lane in ui.openLanes) },
            modifier = modifier.coveredBy(dialog || covered),
        )
    }

    // Under the settings they would take the back gesture away from them, unseen.
    RulesOverlay(id, model.goal, challenge != null, rules && !covered, first = ui.rulesUnseen) {
        showRules = false
        model.markRulesSeen()
    }
    // Midnight can pass while a dialog is open.
    val today = rememberToday()
    val outdated = remember(model, askNew, showOutcome, resumes, today) { model.outdated }
    if (challenge != null) {
        ConfirmToday(
            visible = askNew && outdated && !covered,
            day = challenge.day,
            score = ui.score,
            onDismiss = { askNew = false },
            onKeep = { askNew = false },
            onToday = {
                askNew = false
                model.newGame()
            },
        )
    }
    ConfirmNewGame(
        visible = askNew && !outdated && !covered,
        score = ui.score,
        daily = challenge != null,
        onKeep = { askNew = false },
        onNew = {
            // The card still takes taps while the question about the new day replaces it.
            if (!model.outdated) {
                askNew = false
                model.newGame()
            }
        },
    )
    val share = rememberShareResult(shared)
    // The result has named them, so they are not told again after it.
    fun dismissTold() = model.dismissAchievements(model.ui.value.newAchievements)
    OutcomeOverlay(
        outcome = ui.outcome.takeIf { showOutcome && !rules && !askNew && !covered },
        id = id,
        goal = model.goal,
        ui = ui,
        onDismiss = model::dismissOutcome,
        // The card still takes taps while it goes away, and a second one must not take back another move.
        onUndo = {
            if (model.ui.value.outcome != null) {
                dismissTold()
                undo()
            }
        },
        onNew = {
            dismissTold()
            model.newGame()
        },
        onHome = {
            dismissTold()
            home()
        },
        // The card still takes taps while it goes away, and then the board may be another one.
        onShare = { model.ui.value.let { if (it.outcome != null) share(mode, it) } },
        outdated = outdated,
    )
}

@Composable
private fun GameLayout(
    mode: GameMode,
    ui: GameUi,
    animator: BoardAnimator,
    header: @Composable () -> Unit,
    clock: (@Composable () -> Unit)?,
    onUndo: (() -> Unit)?,
    onNew: () -> Unit,
    onAction: (Action) -> Unit,
    onAim: (Int?) -> Unit,
    modifier: Modifier,
) {
    val swipes = Modifier.swipes(mode.directions) { onAction(Action.Slide(it)) }
    BoxWithConstraints(modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
        if (maxWidth > maxHeight) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                modifier = Modifier.fillMaxSize().then(swipes).padding(horizontal = 16.dp, vertical = 8.dp),
            ) {
                Board(mode, ui, animator, onAction, onAim, Modifier.weight(1f).fillMaxHeight())
                Column(
                    verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically),
                    modifier = Modifier.width((this@BoxWithConstraints.maxWidth * .42f).coerceIn(272.dp, 360.dp)).fillMaxHeight(),
                ) {
                    header()
                    Scores(ui, onUndo, onNew)
                    clock?.invoke()
                    Controls(mode, ui, onAction)
                }
            }
        } else {
            Column(Modifier.fillMaxSize().padding(horizontal = 12.dp, vertical = 8.dp)) {
                header()
                Column(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f).fillMaxWidth().then(swipes).padding(top = 10.dp),
                ) {
                    Scores(ui, onUndo, onNew)
                    clock?.invoke()
                    Board(mode, ui, animator, onAction, onAim, Modifier.weight(1f).fillMaxWidth())
                    Controls(mode, ui, onAction)
                }
            }
        }
    }
}

@Composable
private fun Header(
    id: ModeId,
    goal: Long?,
    day: Long?,
    notice: String?,
    onBack: () -> Unit,
    onRules: () -> Unit,
    onSettings: () -> Unit,
) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(R.drawable.ic_back, stringResource(R.string.back), onBack)
        Box(Modifier.weight(1f)) {
            Column {
                FittedText(
                    if (day != null) stringResource(R.string.daily_date, dateText(day)) else stringResource(id.texts.name),
                    Type.Title,
                    Modifier.semantics { heading() },
                )
                FittedText(
                    if (goal != null) stringResource(R.string.goal, goal.toString()) else stringResource(R.string.goal_score),
                    Type.Small.copy(color = Palette.Muted),
                )
            }
            // Here it hides neither a tile nor the score, whatever the shape of the screen.
            Notice(notice, Modifier.matchParentSize())
        }
        IconButton(R.drawable.ic_help, stringResource(R.string.rules), onRules)
        IconButton(R.drawable.ic_settings, stringResource(R.string.settings), onSettings)
    }
}

@Composable
private fun Scores(ui: GameUi, onUndo: (() -> Unit)?, onNew: () -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        ScorePanel(stringResource(R.string.score), ui.score, Modifier.weight(1f).testTag("score"), move = ui.move)
        ScorePanel(stringResource(ui.bestName), ui.best, Modifier.weight(1f), color = Palette.Gold)
        ui.status.next?.let { NextPanel(it, Modifier.weight(1f)) }
        if (onUndo != null) {
            IconButton(R.drawable.ic_undo, stringResource(R.string.undo), onUndo, tone = Tones.Violet, enabled = ui.canUndo)
        }
        IconButton(R.drawable.ic_new_game, stringResource(R.string.new_game), onNew, tone = Tones.Violet)
    }
}

/** What a mode needs below its board; the shooter leaves the room to its lanes. */
@Composable
private fun Controls(mode: GameMode, ui: GameUi, onAction: (Action) -> Unit) {
    when {
        Direction.FRONT in mode.directions -> Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            TextButton(
                stringResource(Direction.FRONT.label),
                { onAction(Action.Slide(Direction.FRONT)) },
                Modifier.weight(1f).testTag("front"),
                Tones.Violet,
                icon = R.drawable.ic_layer_front,
                oneLine = true,
            )
            TextButton(
                stringResource(Direction.BACK.label),
                { onAction(Action.Slide(Direction.BACK)) },
                Modifier.weight(1f).testTag("back"),
                Tones.Violet,
                icon = R.drawable.ic_layer_back,
                oneLine = true,
            )
        }
        mode.directions.isNotEmpty() -> Hint(
            text = stringResource(
                when (mode.id) {
                    ModeId.HEX, ModeId.HEX_LARGE -> R.string.hint_hex
                    ModeId.RUSH -> R.string.hint_rush
                    else -> R.string.hint_slide
                },
            ),
            visible = ui.ready && !ui.started,
            modifier = Modifier.heightIn(min = 40.dp),
        )
    }
}

@Composable
private fun Board(
    mode: GameMode,
    ui: GameUi,
    animator: BoardAnimator,
    onAction: (Action) -> Unit,
    onAim: (Int?) -> Unit,
    modifier: Modifier,
) {
    val density = LocalDensity.current
    val board = describeBoard(mode, ui)
    // Whether the notice has been said. A move right after the undo cuts it off, and then says it instead.
    var noticeSaid by rememberSaveable { mutableStateOf(false) }
    val news = describeMove(mode, ui, withNotice = ui.recordNotice && !noticeSaid)
    val actions = if (mode.directions.isEmpty()) {
        List(mode.layout.launchCells.size) { stringResource(R.string.shoot_lane, it + 1) to Action.Shoot(it) }
    } else {
        mode.directions.map { stringResource(it.label) to Action.Slide(it) }
    }
    BoxWithConstraints(modifier, contentAlignment = Alignment.Center) {
        val roomX = constraints.maxWidth.toFloat()
        val roomY = constraints.maxHeight.toFloat()
        val geometry = remember(mode, roomX, roomY, density.density) {
            boardGeometry(mode.layout, roomX, roomY, with(density) { LARGEST_TILE.toPx() })
        }
        // Lies around the board, so that the outer lanes also take touches beside it.
        if (mode.directions.isEmpty()) {
            Box(Modifier.fillMaxSize().lanes(geometry, mode.layout.launchCells.size, onAim) { onAction(Action.Shoot(it)) })
        }
        BoardView(
            mode.layout,
            geometry,
            animator,
            Modifier
                .testTag("board")
                .systemGestureExclusion { area ->
                    // The middle of the board, where slides begin; the edges further up and down still go back.
                    val height = minOf(area.size.height.toFloat(), with(density) { EXCLUSION.toPx() })
                    val top = (area.size.height - height) / 2
                    val margin = with(density) { 16.dp.toPx() }
                    Rect(-margin, top, area.size.width + margin, top + height)
                }
                .semantics {
                    contentDescription = board
                    customActions = actions.map { (name, action) ->
                        CustomAccessibilityAction(name) {
                            onAction(action)
                            true
                        }
                    }
                },
        )
        var said by remember { mutableStateOf(announcement(news, ui.move.id)) }
        LaunchedEffect(ui.move.id) {
            if (ui.move.undone) delay(UNCOVER_MILLIS)
            said = announcement(news, ui.move.id)
            noticeSaid = ui.recordNotice
        }
        // Apart from the moves, because the next one would replace it before it has been said.
        var earned by remember { mutableStateOf(emptyList<Achievement>()) }
        LaunchedEffect(ui.newAchievements) {
            // One that has been told only leaves the list, and the others are not said again.
            if (ui.newAchievements.isEmpty() || !earned.containsAll(ui.newAchievements)) earned = ui.newAchievements
        }
        val earnedText = if (earned.isEmpty()) "" else describeAchievements(earned)
        // Side by side: a node that another one covers is hidden from screen readers.
        Row {
            Box(
                Modifier.size(1.dp).semantics {
                    liveRegion = LiveRegionMode.Polite
                    contentDescription = said
                },
            )
            Box(
                Modifier.size(1.dp).testTag("earned").semantics {
                    liveRegion = LiveRegionMode.Polite
                    contentDescription = earnedText
                },
            )
        }
    }
}

@Composable
private fun describeBoard(mode: GameMode, ui: GameUi): String {
    val parts = mutableListOf(stringResource(R.string.spoken_board) + ".")
    val empty = stringResource(R.string.spoken_empty)
    if (mode.directions.isEmpty()) {
        boardLanes(mode.layout, ui.tiles).forEachIndexed { index, lane ->
            parts += stringResource(R.string.spoken_lane, index + 1, lane.joinToString().ifEmpty { empty })
        }
        parts += stringResource(R.string.spoken_launcher, ui.status.current.toString(), ui.status.next.toString())
    } else {
        val boards = boardRows(mode.layout, ui.tiles)
        boards.forEachIndexed { board, rows ->
            if (boards.size > 1) parts += stringResource(LAYER_NAMES[board]) + "."
            rows.forEachIndexed { index, row ->
                parts += stringResource(R.string.spoken_row, index + 1, row.joinToString { if (it == 0L) empty else it.toString() })
            }
        }
    }
    return parts.joinToString(" ")
}

/** The last move in a few words. The score is left out: it can be read any time and would be said too often. */
@Composable
private fun describeMove(mode: GameMode, ui: GameUi, withNotice: Boolean): String {
    val move = ui.move
    val parts = mutableListOf<String>()
    if (move.refused) parts += stringResource(if (mode.directions.isEmpty()) R.string.spoken_lane_full else R.string.spoken_blocked)
    if (move.undone) parts += stringResource(R.string.spoken_undone)
    if (move.merged.isNotEmpty()) parts += stringResource(R.string.spoken_merged, move.merged.joinToString())
    if (move.added.isNotEmpty()) parts += stringResource(R.string.spoken_added, move.added.joinToString())
    if (withNotice) parts += stringResource(R.string.record_off)
    return parts.joinToString(" ")
}
