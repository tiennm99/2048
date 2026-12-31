package com.miti99.twopoweleven.data

import android.util.Log
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.MutablePreferences
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import com.miti99.twopoweleven.game.ModeId
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

/** How far a game has got into the statistics. A game never goes back in here, whatever is taken back on its board. */
enum class Counted(val key: String) {
    /** Counts from its first move on. */
    NOT_YET("not-yet"),
    PLAYED("played"),
    WON("won"),

    /** Was already in progress before there were statistics, so it stays out of them until it ends. */
    NEVER("never"),
}

/**
 * What a save adds to the statistics.
 *
 * @property counted Where the game stands after it.
 * @property played Games to be added to those played.
 * @property won Games to be added to those won.
 * @property largest Largest tile of the game, 0 when it does not count.
 * @property achievements Every achievement known to be earned; those saved before stay.
 */
data class Tally(
    val counted: Counted = Counted.NEVER,
    val played: Int = 0,
    val won: Int = 0,
    val largest: Long = 0,
    val achievements: Set<Achievement> = emptySet(),
) {
    /** Both in one, with the game where [later] leaves it. */
    operator fun plus(later: Tally) = Tally(
        counted = later.counted,
        played = played + later.played,
        won = won + later.won,
        largest = maxOf(largest, later.largest),
        achievements = achievements + later.achievements,
    )
}

/**
 * What is known of a mode when its screen opens.
 *
 * @property text The saved game, null when there is none.
 * @property known Whether the file could be read. If not, there may be a game that [text] does not tell of.
 * @property bestBefore Record when that game began, so that beating it is still noticed after a restart.
 * @property history The states before the last moves of that game, the oldest first.
 * @property usedUndo Whether a move of that game was ever taken back.
 * @property counted Where that game stands in the statistics, null when it was saved before there were any.
 * @property achievements Those earned so far, in any mode.
 */
data class Saved(
    val text: String?,
    val bestBefore: Long,
    val best: Long,
    val rulesSeen: Boolean,
    val known: Boolean = true,
    val history: List<String> = emptyList(),
    val usedUndo: Boolean = false,
    val counted: Counted? = null,
    val achievements: Set<Achievement> = emptySet(),
)

/**
 * How far the player got in a mode. [score] belongs to the game in progress.
 *
 * @property played Games with at least one move.
 * @property won Games in which the goal was reached.
 * @property largest Largest tile ever, 0 when there is none yet.
 */
data class Progress(
    val best: Long,
    val playing: Boolean,
    val score: Long,
    val played: Long = 0,
    val won: Long = 0,
    val largest: Long = 0,
)

/** @property last Mode of the last game that is still in progress. */
data class Overview(val modes: Map<ModeId, Progress>, val last: ModeId?, val achievements: Set<Achievement> = emptySet())

/**
 * Games and records on disk. Changes are queued and written one after the other by a coroutine of [scope],
 * so callers never wait and a later change can never be overwritten by an earlier one.
 */
class GamesRepository(private val store: DataStore<Preferences>, scope: CoroutineScope) {

    private sealed interface Write

    /** Writes nothing, but tells when everything before it has had its turn. */
    private class Flush(val done: CompletableDeferred<Unit>) : Write

    private class Change(val change: (MutablePreferences) -> Unit) : Write

    private data object Clear : Write

    /** [board] writes the game, which the next save of the [mode] replaces. The record and the statistics add up. */
    private class Save(val mode: ModeId, val best: Long, val tally: Tally, val board: (MutablePreferences) -> Unit) : Write

    private val queue = Channel<Write>(Channel.UNLIMITED)

    val overview: Flow<Overview> = store.data.retryReads(TAG).map { data ->
        val modes = ModeId.entries.associateWith { mode ->
            Progress(
                best = data[best(mode)] ?: 0,
                playing = data[playing(mode)] ?: false,
                score = data[score(mode)] ?: 0,
                played = data[played(mode)] ?: 0,
                won = data[won(mode)] ?: 0,
                largest = data[largest(mode)] ?: 0,
            )
        }
        val recent = data[RECENT].orEmpty().split(',').mapNotNull { key -> ModeId.entries.find { it.key == key } }
        Overview(modes, recent.firstOrNull { modes.getValue(it).playing }, achievements(data))
    }

    init {
        scope.launch {
            // A failed write goes out again with the next one: a game must not be left out of the statistics.
            var unsaved = emptyList<Write>()
            for (first in queue) {
                // Moves that came while the disk was busy go out together.
                val batch = generateSequence(first) { queue.tryReceive().getOrNull() }.toList()
                unsaved = compact(unsaved + batch)
                try {
                    store.edit { data -> unsaved.forEach { apply(it, data) } }
                    unsaved = emptyList()
                } catch (error: IOException) {
                    Log.w(TAG, "Cannot save the games", error)
                }
                batch.forEach { if (it is Flush) it.done.complete(Unit) }
            }
        }
    }

    /** Leaves out what a later write makes useless, so that a full disk does not let the list grow with every move. */
    private fun compact(writes: List<Write>): List<Write> {
        val kept = mutableListOf<Write>()
        for (write in writes) {
            when (write) {
                is Flush -> Unit
                is Change -> kept += write
                Clear -> {
                    kept.clear()
                    kept += write
                }
                is Save -> {
                    val older = kept.filterIsInstance<Save>().find { it.mode == write.mode }
                    if (older == null) {
                        kept += write
                    } else {
                        kept -= older
                        kept += Save(write.mode, maxOf(older.best, write.best), older.tally + write.tally, write.board)
                    }
                }
            }
        }
        return kept
    }

    private fun apply(write: Write, data: MutablePreferences) {
        when (write) {
            is Flush -> Unit
            is Change -> write.change(data)
            Clear -> data.clear()
            is Save -> {
                write.board(data)
                data[best(write.mode)] = maxOf(write.best, data[best(write.mode)] ?: 0)
                add(data, write.mode, write.tally)
            }
        }
    }

    /** Reads a mode after everything queued so far has been written. */
    suspend fun load(mode: ModeId): Saved {
        flush()
        val data = try {
            store.data.retryReads(TAG, LOAD_RETRIES).first()
        } catch (error: IOException) {
            Log.w(TAG, "Cannot read the games", error)
            return Saved(text = null, bestBefore = 0, best = 0, rulesSeen = false, known = false)
        }
        return Saved(
            text = data[game(mode)],
            bestBefore = data[bestBefore(mode)] ?: 0,
            best = data[best(mode)] ?: 0,
            rulesSeen = data[rulesSeen(mode)] ?: false,
            history = data[history(mode)]?.split('\n').orEmpty(),
            usedUndo = data[usedUndo(mode)] ?: false,
            counted = data[counted(mode)]?.let { key -> Counted.entries.find { it.key == key } },
            achievements = achievements(data),
        )
    }

    /** Waits until everything queued so far is on disk. */
    suspend fun flush() {
        val done = CompletableDeferred<Unit>()
        queue.trySend(Flush(done))
        done.await()
    }

    /**
     * Saves a game with its history, the record and the statistics in one step, so that they always agree.
     * [history] and [encode] run off the main thread. An encoded state is a single line, so the history is kept as lines.
     */
    fun save(
        mode: ModeId,
        playing: Boolean,
        score: Long,
        bestBefore: Long,
        best: Long,
        usedUndo: Boolean = false,
        tally: Tally = Tally(),
        history: () -> List<String> = { emptyList() },
        encode: () -> String,
    ) {
        queue.trySend(
            Save(mode, best, tally) { data ->
                data[game(mode)] = encode()
                val states = history()
                if (states.isEmpty()) data.remove(history(mode)) else data[history(mode)] = states.joinToString("\n")
                data[usedUndo(mode)] = usedUndo
                data[playing(mode)] = playing
                data[score(mode)] = score
                data[bestBefore(mode)] = bestBefore
                if (playing) {
                    val others = data[RECENT].orEmpty().split(',').filter { it.isNotEmpty() && it != mode.key }
                    data[RECENT] = (listOf(mode.key) + others).joinToString(",")
                }
            },
        )
    }

    private fun add(data: MutablePreferences, mode: ModeId, tally: Tally) {
        data[counted(mode)] = tally.counted.key
        if (tally.played > 0) data[played(mode)] = (data[played(mode)] ?: 0) + tally.played
        if (tally.won > 0) data[won(mode)] = (data[won(mode)] ?: 0) + tally.won
        if (tally.largest > (data[largest(mode)] ?: 0)) data[largest(mode)] = tally.largest
        if (tally.achievements.isNotEmpty()) {
            data[ACHIEVEMENTS] = data[ACHIEVEMENTS].orEmpty() + tally.achievements.map { it.key }
        }
    }

    private fun achievements(data: Preferences): Set<Achievement> {
        val keys = data[ACHIEVEMENTS].orEmpty()
        return Achievement.entries.filterTo(LinkedHashSet()) { it.key in keys }
    }

    fun markRulesSeen(mode: ModeId) {
        queue.trySend(Change { it[rulesSeen(mode)] = true })
    }

    /** Forgets every game, record, statistic, achievement and seen rules. */
    fun clear() {
        queue.trySend(Clear)
    }

    private companion object {
        const val TAG = "Games"

        /** After these, a second and a half, the player gets a new game rather than wait any longer. */
        const val LOAD_RETRIES = 4L
        val RECENT = stringPreferencesKey("recent")
        val ACHIEVEMENTS = stringSetPreferencesKey("achievements")
        fun game(mode: ModeId) = stringPreferencesKey("game_${mode.key}")
        fun history(mode: ModeId) = stringPreferencesKey("history_${mode.key}")
        fun usedUndo(mode: ModeId) = booleanPreferencesKey("used_undo_${mode.key}")
        fun playing(mode: ModeId) = booleanPreferencesKey("playing_${mode.key}")
        fun score(mode: ModeId) = longPreferencesKey("score_${mode.key}")
        fun best(mode: ModeId) = longPreferencesKey("best_${mode.key}")
        fun bestBefore(mode: ModeId) = longPreferencesKey("best_before_${mode.key}")
        fun counted(mode: ModeId) = stringPreferencesKey("counted_${mode.key}")
        fun played(mode: ModeId) = longPreferencesKey("played_${mode.key}")
        fun won(mode: ModeId) = longPreferencesKey("won_${mode.key}")
        fun largest(mode: ModeId) = longPreferencesKey("largest_${mode.key}")
        fun rulesSeen(mode: ModeId) = booleanPreferencesKey("rules_seen_${mode.key}")
    }
}
