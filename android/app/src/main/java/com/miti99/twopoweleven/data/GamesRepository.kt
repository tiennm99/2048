package com.miti99.twopoweleven.data

import android.util.Log
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.MutablePreferences
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import com.miti99.twopoweleven.game.ModeId
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

/**
 * What is known of a mode when its screen opens.
 *
 * @property text The saved game, null when there is none.
 * @property known Whether the file could be read. If not, there may be a game that [text] does not tell of.
 * @property bestBefore Record when that game began, so that beating it is still noticed after a restart.
 * @property history The states before the last moves of that game, the oldest first.
 * @property usedUndo Whether a move of that game was ever taken back.
 */
data class Saved(
    val text: String?,
    val bestBefore: Long,
    val best: Long,
    val rulesSeen: Boolean,
    val known: Boolean = true,
    val history: List<String> = emptyList(),
    val usedUndo: Boolean = false,
)

/** How far the player got in a mode. [score] belongs to the game in progress. */
data class Progress(val best: Long, val playing: Boolean, val score: Long)

/** @property last Mode of the last game that is still in progress. */
data class Overview(val modes: Map<ModeId, Progress>, val last: ModeId?)

/**
 * Games and records on disk. Changes are queued and written one after the other by a coroutine of [scope],
 * so callers never wait and a later change can never be overwritten by an earlier one.
 */
class GamesRepository(private val store: DataStore<Preferences>, scope: CoroutineScope) {

    private class Write(val done: CompletableDeferred<Unit>? = null, val change: (MutablePreferences) -> Unit = {})

    private val queue = Channel<Write>(Channel.UNLIMITED)

    val overview: Flow<Overview> = store.data.retryReads(TAG).map { data ->
        val modes = ModeId.entries.associateWith { mode ->
            Progress(data[best(mode)] ?: 0, data[playing(mode)] ?: false, data[score(mode)] ?: 0)
        }
        val recent = data[RECENT].orEmpty().split(',').mapNotNull { key -> ModeId.entries.find { it.key == key } }
        Overview(modes, recent.firstOrNull { modes.getValue(it).playing })
    }

    init {
        scope.launch {
            for (first in queue) {
                // Moves that came while the disk was busy go out together.
                val batch = generateSequence(first) { queue.tryReceive().getOrNull() }.toList()
                try {
                    store.edit { data -> batch.forEach { it.change(data) } }
                } catch (error: IOException) {
                    Log.w(TAG, "Cannot save the games", error)
                }
                batch.forEach { it.done?.complete(Unit) }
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
        )
    }

    /** Waits until everything queued so far is on disk. */
    suspend fun flush() {
        val done = CompletableDeferred<Unit>()
        queue.trySend(Write(done))
        done.await()
    }

    /**
     * Saves a game with its history, and the record. [history] and [encode] run off the main thread.
     * An encoded state is a single line, so the history is kept as lines.
     */
    fun save(
        mode: ModeId,
        playing: Boolean,
        score: Long,
        bestBefore: Long,
        best: Long,
        usedUndo: Boolean = false,
        history: () -> List<String> = { emptyList() },
        encode: () -> String,
    ) {
        queue.trySend(
            Write { data ->
                data[game(mode)] = encode()
                val states = history()
                if (states.isEmpty()) data.remove(history(mode)) else data[history(mode)] = states.joinToString("\n")
                data[usedUndo(mode)] = usedUndo
                data[playing(mode)] = playing
                data[score(mode)] = score
                data[bestBefore(mode)] = bestBefore
                data[best(mode)] = maxOf(best, data[best(mode)] ?: 0)
                if (playing) {
                    val others = data[RECENT].orEmpty().split(',').filter { it.isNotEmpty() && it != mode.key }
                    data[RECENT] = (listOf(mode.key) + others).joinToString(",")
                }
            },
        )
    }

    fun markRulesSeen(mode: ModeId) {
        queue.trySend(Write { it[rulesSeen(mode)] = true })
    }

    /** Forgets every game, record and seen rules. */
    fun clear() {
        queue.trySend(Write { it.clear() })
    }

    private companion object {
        const val TAG = "Games"

        /** After these, a second and a half, the player gets a new game rather than wait any longer. */
        const val LOAD_RETRIES = 4L
        val RECENT = stringPreferencesKey("recent")
        fun game(mode: ModeId) = stringPreferencesKey("game_${mode.key}")
        fun history(mode: ModeId) = stringPreferencesKey("history_${mode.key}")
        fun usedUndo(mode: ModeId) = booleanPreferencesKey("used_undo_${mode.key}")
        fun playing(mode: ModeId) = booleanPreferencesKey("playing_${mode.key}")
        fun score(mode: ModeId) = longPreferencesKey("score_${mode.key}")
        fun best(mode: ModeId) = longPreferencesKey("best_${mode.key}")
        fun bestBefore(mode: ModeId) = longPreferencesKey("best_before_${mode.key}")
        fun rulesSeen(mode: ModeId) = booleanPreferencesKey("rules_seen_${mode.key}")
    }
}
