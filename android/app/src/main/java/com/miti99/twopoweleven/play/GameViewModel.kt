package com.miti99.twopoweleven.play

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.miti99.twopoweleven.data.Achievement
import com.miti99.twopoweleven.data.Counted
import com.miti99.twopoweleven.data.DoneDays
import com.miti99.twopoweleven.data.GamesRepository
import com.miti99.twopoweleven.data.Slot
import com.miti99.twopoweleven.data.Tally
import com.miti99.twopoweleven.game.Action
import com.miti99.twopoweleven.game.DAILY_GOAL
import com.miti99.twopoweleven.game.DailyChallenge
import com.miti99.twopoweleven.game.GameMode
import com.miti99.twopoweleven.game.GameState
import com.miti99.twopoweleven.game.Status
import com.miti99.twopoweleven.game.TileView
import com.miti99.twopoweleven.game.Turn
import kotlin.random.Random
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** What the player has to be told once the board has come to rest. */
sealed interface Outcome {
    /** The goal was reached for the first time; the game goes on. */
    data object Won : Outcome

    /** @property completed Whether the game has completed the challenge of its day, with this move or an earlier one. */
    data class Over(val record: Boolean, val timeUp: Boolean, val completed: Boolean = false) : Outcome {
        val isGood: Boolean get() = record || completed
    }
}

/**
 * What the last action did, for the score panel and for screen readers. [id] tells two alike apart.
 * [undone] marks a move taken back. [achievements] are those it earned.
 */
data class Move(
    val id: Int,
    val gained: Long = 0,
    val merged: List<Long> = emptyList(),
    val added: List<Long> = emptyList(),
    val refused: Boolean = false,
    val undone: Boolean = false,
    val achievements: List<Achievement> = emptyList(),
)

/**
 * @property ready Whether the saved game has been read.
 * @property epoch Grows whenever the board is replaced instead of played on.
 * @property fresh Whether that board belongs to a game that has just begun.
 * @property openLanes Lanes that take the current block, for the shooter.
 * @property canUndo Whether there is a move to take back.
 * @property recordNotice Whether the player is to be told that this game no longer counts for the record.
 * @property newAchievements Those the player is still to be told of.
 * @property day Date of the game when it is a daily challenge.
 * @property streak Days in a row with the challenge done, up to [day] or the day before.
 * @property expired Whether the challenge of another day has to take the place of this one.
 */
data class GameUi(
    val ready: Boolean = false,
    val epoch: Int = 0,
    val fresh: Boolean = false,
    val tiles: List<TileView> = emptyList(),
    val status: Status = Status(),
    val score: Long = 0,
    val best: Long = 0,
    val largest: Long = 0,
    val started: Boolean = false,
    val over: Boolean = false,
    val openLanes: Set<Int> = emptySet(),
    val move: Move = Move(0),
    val rulesUnseen: Boolean = false,
    val outcome: Outcome? = null,
    val canUndo: Boolean = false,
    val recordNotice: Boolean = false,
    val newAchievements: List<Achievement> = emptyList(),
    val day: Long? = null,
    val streak: Long = 0,
    val expired: Boolean = false,
) {
    /** Whether a new game would throw something away. */
    val inProgress: Boolean get() = started && !over
}

/**
 * One mode being played, or the challenge of one day. Every change goes through here, on the main thread, and is saved
 * at once.
 *
 * @param daily The challenge; its [mode] is the one of the day. A game of it counts for that day however late it ends,
 * but none begins on another day.
 * @param today The date on the clock of the device, in days since 1970.
 */
class GameViewModel(
    val mode: GameMode,
    private val games: GamesRepository,
    private val now: () -> Long,
    private val seed: () -> Long = { Random.nextLong() },
    private val background: CoroutineDispatcher = Dispatchers.Default,
    private val daily: DailyChallenge? = null,
    private val today: () -> Long = ::currentDay,
) : ViewModel() {
    private val slot = daily?.let(Slot::Daily) ?: Slot.Mode(mode.id)

    /** Tile to reach, null when there is no goal. */
    val goal: Long? = if (daily == null) mode.goal else DAILY_GOAL

    private val _ui = MutableStateFlow(GameUi())
    val ui: StateFlow<GameUi> = _ui.asStateFlow()

    private val _timeLeft = MutableStateFlow<Long?>(null)

    /** Apart from [ui], because it changes ten times a second. */
    val timeLeft: StateFlow<Long?> = _timeLeft.asStateFlow()

    private var game: GameState? = null
    private var best = 0L
    private var bestBefore = 0L

    /** Whether moves can be taken back here. Against a clock that would win back time; the challenge is the same for all. */
    val hasUndo: Boolean = mode.clockMillis == null && daily == null

    /** Whether a new game would be the challenge of another day. */
    val outdated: Boolean get() = daily != null && daily.day != today()

    /** The states before the last moves, the oldest first. */
    private var history = emptyList<GameState>()

    /** Once a move has been taken back, the game sets no record and earns no achievement until it ends. */
    private var usedUndo = false

    /** Where the game stands in the statistics, and what of that has been handed over to be saved. */
    private var counted = Counted.NOT_YET
    private var countedInSave = Counted.NOT_YET

    /** Those earned in any mode. */
    private var achievements = emptySet<Achievement>()

    private var doneDays = DoneDays()

    private var attended = false
    private var clock: Job? = null

    /** Time up to which the clock has been counted, and what of it does not fill a tick yet. */
    private var countedTo = 0L
    private var rest = 0L
    private var unsavedTicks = 0

    init {
        viewModelScope.launch {
            val saved = games.load(slot)
            // Taken back to its first board, a game is as good as left: going on with it would silently set no record.
            val restored = saved.text?.let { decode(it) }?.takeUnless { saved.usedUndo && !mode.isStarted(it) }
            if (restored != null) {
                usedUndo = saved.usedUndo
                history = restoreHistory(saved.history)
                counted = saved.counted ?: if (mode.isStarted(restored)) Counted.NEVER else Counted.NOT_YET
                countedInSave = counted
            }
            achievements = saved.achievements
            best = if (restored == null || usedUndo) saved.best else maxOf(saved.best, restored.score)
            bestBefore = if (restored == null) best else saved.bestBefore
            _ui.update { it.copy(rulesUnseen = !saved.rulesSeen) }
            when {
                restored != null -> show(restored, fresh = false)
                outdated -> show(newBoard(), fresh = true)
                saved.known -> startGame()
                // There may be a game on the disk, so nothing is written over it before the player plays.
                else -> show(newBoard(), fresh = true)
            }
            if (attended) expireUnplayed()
            // The games of the other modes stay open too and earn some of them.
            games.overview.collect { overview ->
                achievements = achievements + overview.achievements
                doneDays = overview.daily.done
                _ui.update { it.copy(streak = streak()) }
            }
        }
    }

    /** Every attempt at a challenge is the same game. */
    private fun newBoard() = mode.newGame(daily?.seed ?: seed())

    private fun reachedGoal(state: GameState) = if (daily == null) mode.goal != null && state.won else state.largest >= DAILY_GOAL

    /** What this game has just done may not be on the disk yet. */
    private fun streak(): Long {
        val day = daily?.day ?: return 0
        return (if (counted == Counted.WON) doneDays + day else doneDays).streak(day)
    }

    /** A board that nobody has played makes room for the challenge of the new day. */
    private fun expireUnplayed(): Boolean {
        val state = game ?: return false
        if (!outdated || mode.isStarted(state)) return false
        _ui.update { it.copy(expired = true) }
        return true
    }

    fun dismissExpired() = _ui.update { it.copy(expired = false) }

    private suspend fun decode(text: String): GameState? =
        withContext(background) { runCatching { mode.decode(text) }.getOrNull() }

    /** All or nothing: with a state missing in between, one undo would take back two moves. */
    private suspend fun restoreHistory(texts: List<String>): List<GameState> {
        if (!hasUndo) return emptyList()
        val states = texts.takeLast(UNDO_LIMIT).map { decode(it) }
        return if (null in states) emptyList() else states.filterNotNull()
    }

    /** Plays an action; null when it is not legal, and then the board stays as it is. */
    fun play(action: Action): Turn? {
        countTime()
        val before = game ?: return null
        if (expireUnplayed()) return null
        if (before.over) {
            // The result was put away to look at the board; trying to go on brings it back.
            _ui.update { it.copy(outcome = overOutcome(before)) }
            return null
        }
        val turn = mode.play(before, action)
        if (turn == null) {
            _ui.update { it.copy(move = Move(it.move.id + 1, refused = true)) }
            return null
        }
        val wasTicking = isTicking
        if (hasUndo) history = (history + before).takeLast(UNDO_LIMIT)
        count(turn.state)
        accept(turn.state, moveOf(before, turn))
        save()
        if (isTicking && !wasTicking) startClock()
        return turn
    }

    /** A goal can be reached, taken back and reached again; [counted] only ever goes forward. */
    private fun count(state: GameState) {
        if (counted == Counted.NOT_YET) counted = Counted.PLAYED
        if (counted == Counted.PLAYED && reachedGoal(state)) counted = Counted.WON
    }

    private fun moveOf(before: GameState, turn: Turn): Move {
        val old = mode.tiles(before).mapTo(HashSet()) { it.key }
        mode.status(before).currentKey?.let(old::add)
        val merged = turn.frames.flatMap { frame -> frame.gains.map { it.points } }
        val earned = if (usedUndo || counted == Counted.NEVER) emptyList()
        else newAchievements(mode.id, merged, turn.state.score, turn.state.won, achievements)
        achievements = achievements + earned
        return Move(
            id = _ui.value.move.id + 1,
            gained = turn.state.score - before.score,
            merged = merged,
            added = mode.tiles(turn.state).filter { it.key !in old }.map { it.value },
            achievements = earned,
        )
    }

    /**
     * Takes the last move back, also the one that ended the game. The random generator goes back too, so the
     * same move brings the same tile again.
     */
    fun undo() {
        val before = history.lastOrNull() ?: return
        val first = !usedUndo
        history = history.dropLast(1)
        usedUndo = true
        show(before, fresh = false, undone = true)
        if (first) _ui.update { it.copy(recordNotice = true) }
        save()
    }

    fun dismissRecordNotice() = _ui.update { it.copy(recordNotice = false) }

    fun dismissAchievements(told: Collection<Achievement>) = _ui.update { it.copy(newAchievements = it.newAchievements - told.toSet()) }

    fun newGame() {
        if (outdated) _ui.update { it.copy(expired = true) } else replaceGame()
    }

    private fun replaceGame() {
        stopClock()
        bestBefore = best
        startGame()
    }

    /**
     * Called when the player goes back to the list of modes: a finished game makes room for the next one, and so
     * does one that was taken back to its first board, which looks new but would set no record.
     */
    fun leave() {
        val state = game ?: return
        if (state.over || (usedUndo && !mode.isStarted(state))) replaceGame()
    }

    /** The result also names the new achievements, so they are not told again. */
    fun dismissOutcome() = _ui.update { it.copy(outcome = null, newAchievements = emptyList()) }

    fun markRulesSeen() {
        if (!_ui.value.rulesUnseen) return
        _ui.update { it.copy(rulesUnseen = false) }
        games.markRulesSeen(slot)
    }

    /** Tells whether the player can see and play the board. The clock only runs meanwhile. */
    fun setAttended(value: Boolean) {
        if (value == attended) return
        if (value) {
            attended = true
            expireUnplayed()
            if (isTicking) startClock()
        } else {
            countTime()
            val wasTicking = isTicking
            attended = false
            stopClock()
            if (wasTicking) save()
        }
    }

    private fun startGame() {
        rest = 0
        history = emptyList()
        usedUndo = false
        counted = Counted.NOT_YET
        countedInSave = Counted.NOT_YET
        show(newBoard(), fresh = true)
        save()
    }

    private fun show(state: GameState, fresh: Boolean, undone: Boolean = false) {
        game = state
        val status = mode.status(state)
        _timeLeft.value = status.timeLeftMillis
        _ui.update {
            GameUi(
                ready = true,
                epoch = it.epoch + 1,
                fresh = fresh,
                tiles = mode.tiles(state),
                status = status,
                score = state.score,
                best = best,
                largest = state.largest,
                started = mode.isStarted(state),
                over = state.over,
                openLanes = openLanes(state),
                move = Move(it.move.id + 1, undone = undone),
                rulesUnseen = it.rulesUnseen,
                outcome = when {
                    state.over -> overOutcome(state)
                    // Won before the move taken back, and not shown yet.
                    undone && state.won -> it.outcome.takeIf { waiting -> waiting == Outcome.Won }
                    else -> null
                },
                canUndo = history.isNotEmpty(),
                recordNotice = undone && it.recordNotice,
                // They are saved, but the player may have moved on before being told.
                newAchievements = it.newAchievements,
                day = daily?.day,
                streak = streak(),
            )
        }
        // The player may have been waiting for a saved game to be read.
        if (isTicking) startClock()
    }

    private fun accept(state: GameState, move: Move) {
        val won = reachedGoal(state) && game?.let(::reachedGoal) == false
        game = state
        if (!usedUndo) best = maxOf(best, state.score)
        val status = mode.status(state)
        _timeLeft.value = status.timeLeftMillis
        _ui.update {
            it.copy(
                fresh = false,
                tiles = mode.tiles(state),
                status = status,
                score = state.score,
                best = best,
                largest = state.largest,
                started = mode.isStarted(state),
                over = state.over,
                openLanes = openLanes(state),
                move = move,
                outcome = when {
                    state.over -> overOutcome(state)
                    won -> Outcome.Won
                    // A win that has not been shown yet still waits for the board to come to rest.
                    else -> it.outcome
                },
                canUndo = history.isNotEmpty(),
                // The clock ends the game after a move that has already been told.
                newAchievements = if (move.id == it.move.id) it.newAchievements else it.newAchievements + move.achievements,
                streak = streak(),
            )
        }
    }

    private fun overOutcome(state: GameState) = Outcome.Over(
        // The first game of a day has no score to beat.
        record = !usedUndo && state.score > bestBefore && (daily == null || bestBefore > 0),
        timeUp = mode.status(state).timeLeftMillis == 0L,
        completed = daily != null && reachedGoal(state),
    )

    private fun openLanes(state: GameState): Set<Int> =
        if (mode.layout.launchCells.isEmpty()) emptySet()
        else mode.legalActions(state).filterIsInstance<Action.Shoot>().mapTo(HashSet()) { it.lane }

    private fun save() {
        val state = game ?: return
        val earlier = history
        val tally = Tally(
            counted = counted,
            played = if (countedInSave == Counted.NOT_YET && counted != Counted.NOT_YET) 1 else 0,
            won = if (countedInSave != Counted.WON && counted == Counted.WON) 1 else 0,
            largest = if (counted == Counted.PLAYED || counted == Counted.WON) state.largest else 0,
            achievements = achievements,
        )
        countedInSave = counted
        unsavedTicks = 0
        games.save(
            slot = slot,
            playing = mode.isStarted(state) && !state.over,
            score = state.score,
            bestBefore = bestBefore,
            best = best,
            usedUndo = usedUndo,
            tally = tally,
            history = { earlier.map(mode::encode) },
        ) { mode.encode(state) }
    }

    private val isTicking: Boolean
        get() = attended && mode.clockMillis != null && game?.let { mode.isStarted(it) && !it.over } == true

    private fun startClock() {
        val tick = mode.clockMillis ?: return
        clock?.cancel()
        countedTo = now()
        clock = viewModelScope.launch {
            while (isTicking) {
                delay((tick - rest).coerceAtLeast(1))
                countTime()
            }
        }
    }

    private fun stopClock() {
        clock?.cancel()
        clock = null
    }

    /** Plays the ticks of the time that has passed. Late wake-ups are made up for, so the clock never drifts. */
    private fun countTime() {
        val tick = mode.clockMillis ?: return
        if (!isTicking || clock == null) return
        val time = now()
        rest += time - countedTo
        countedTo = time
        while (rest >= tick) {
            rest -= tick
            val state = game ?: return
            val next = mode.play(state, Action.Tick)?.state ?: return
            if (next.over) {
                accept(next, _ui.value.move)
                save()
                return
            }
            game = next
            _timeLeft.value = mode.status(next).timeLeftMillis
            unsavedTicks += 1
        }
        if (unsavedTicks * tick >= SAVE_CLOCK_MILLIS) save()
    }

    private companion object {
        /** Between two moves, the time on the clock is saved this often. */
        const val SAVE_CLOCK_MILLIS = 1000L

        /** So many moves can be taken back in a row. */
        const val UNDO_LIMIT = 5
    }
}
