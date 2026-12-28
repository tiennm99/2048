package com.miti99.twopoweleven.play

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.miti99.twopoweleven.data.GamesRepository
import com.miti99.twopoweleven.game.Action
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

    data class Over(val record: Boolean, val timeUp: Boolean) : Outcome
}

/** What the last action did, for the score panel and for screen readers. [id] tells two alike apart. */
data class Move(
    val id: Int,
    val gained: Long = 0,
    val merged: List<Long> = emptyList(),
    val added: List<Long> = emptyList(),
    val refused: Boolean = false,
)

/**
 * @property ready Whether the saved game has been read.
 * @property epoch Grows whenever the board is replaced instead of played on.
 * @property fresh Whether that board belongs to a game that has just begun.
 * @property openLanes Lanes that take the current block, for the shooter.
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
) {
    /** Whether a new game would throw something away. */
    val inProgress: Boolean get() = started && !over
}

/** One mode being played. Every change goes through here, on the main thread, and is saved at once. */
class GameViewModel(
    val mode: GameMode,
    private val games: GamesRepository,
    private val now: () -> Long,
    private val seed: () -> Long = { Random.nextLong() },
    private val background: CoroutineDispatcher = Dispatchers.Default,
) : ViewModel() {

    private val _ui = MutableStateFlow(GameUi())
    val ui: StateFlow<GameUi> = _ui.asStateFlow()

    private val _timeLeft = MutableStateFlow<Long?>(null)

    /** Apart from [ui], because it changes ten times a second. */
    val timeLeft: StateFlow<Long?> = _timeLeft.asStateFlow()

    private var game: GameState? = null
    private var best = 0L
    private var bestBefore = 0L

    private var attended = false
    private var clock: Job? = null

    /** Time up to which the clock has been counted, and what of it does not fill a tick yet. */
    private var countedTo = 0L
    private var rest = 0L
    private var unsavedTicks = 0

    init {
        viewModelScope.launch {
            val saved = games.load(mode.id)
            val restored = saved.text?.let { text ->
                withContext(background) { runCatching { mode.decode(text) }.getOrNull() }
            }
            best = maxOf(saved.best, restored?.score ?: 0)
            bestBefore = if (restored == null) best else saved.bestBefore
            _ui.update { it.copy(rulesUnseen = !saved.rulesSeen) }
            when {
                restored != null -> show(restored, fresh = false)
                saved.known -> startGame()
                // There may be a game on the disk, so nothing is written over it before the player plays.
                else -> show(mode.newGame(seed()), fresh = true)
            }
        }
    }

    /** Plays an action; null when it is not legal, and then the board stays as it is. */
    fun play(action: Action): Turn? {
        countTime()
        val before = game ?: return null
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
        accept(turn.state, moveOf(before, turn))
        save()
        if (isTicking && !wasTicking) startClock()
        return turn
    }

    private fun moveOf(before: GameState, turn: Turn): Move {
        val old = mode.tiles(before).mapTo(HashSet()) { it.key }
        mode.status(before).currentKey?.let(old::add)
        return Move(
            id = _ui.value.move.id + 1,
            gained = turn.state.score - before.score,
            merged = turn.frames.flatMap { frame -> frame.gains.map { it.points } },
            added = mode.tiles(turn.state).filter { it.key !in old }.map { it.value },
        )
    }

    fun newGame() {
        stopClock()
        bestBefore = best
        startGame()
    }

    /** Called when the player goes back to the list of modes: a finished game makes room for the next one. */
    fun leave() {
        if (game?.over == true) newGame()
    }

    fun dismissOutcome() = _ui.update { it.copy(outcome = null) }

    fun markRulesSeen() {
        if (!_ui.value.rulesUnseen) return
        _ui.update { it.copy(rulesUnseen = false) }
        games.markRulesSeen(mode.id)
    }

    /** Tells whether the player can see and play the board. The clock only runs meanwhile. */
    fun setAttended(value: Boolean) {
        if (value == attended) return
        if (value) {
            attended = true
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
        show(mode.newGame(seed()), fresh = true)
        save()
    }

    private fun show(state: GameState, fresh: Boolean) {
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
                move = Move(it.move.id + 1),
                rulesUnseen = it.rulesUnseen,
                outcome = if (state.over) overOutcome(state) else null,
            )
        }
        // The player may have been waiting for a saved game to be read.
        if (isTicking) startClock()
    }

    private fun accept(state: GameState, move: Move) {
        val won = mode.goal != null && state.won && game?.won == false
        game = state
        best = maxOf(best, state.score)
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
            )
        }
    }

    private fun overOutcome(state: GameState) = Outcome.Over(
        record = state.score > bestBefore,
        timeUp = mode.status(state).timeLeftMillis == 0L,
    )

    private fun openLanes(state: GameState): Set<Int> =
        if (mode.layout.launchCells.isEmpty()) emptySet()
        else mode.legalActions(state).filterIsInstance<Action.Shoot>().mapTo(HashSet()) { it.lane }

    private fun save() {
        val state = game ?: return
        unsavedTicks = 0
        games.save(
            mode = mode.id,
            playing = mode.isStarted(state) && !state.over,
            score = state.score,
            bestBefore = bestBefore,
            best = best,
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
    }
}
