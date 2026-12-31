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
 * What is known of a slot when its screen opens. A game of another day does not belong to the slot.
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

/**
 * The daily challenge so far.
 *
 * @property day Date of the last game, null before the first one. The record, the score and whether a game is in
 * progress in [progress] belong to it; the statistics there are those of all days.
 * @property bests The best score of every date played. All of them are kept, because the clock can go back to a date.
 */
data class DailyProgress(
    val day: Long? = null,
    val progress: Progress = Progress(best = 0, playing = false, score = 0),
    val done: DoneDays = DoneDays(),
    val bests: Map<Long, Long> = emptyMap(),
) {
    /** The best score of a date, 0 when it is not known. */
    fun bestOn(date: Long): Long = bests[date] ?: 0

    fun isPlaying(date: Long): Boolean = day == date && progress.playing

    /** Date of a game in progress that is not the one of [today]. */
    fun unfinishedBesides(today: Long): Long? = day.takeIf { it != today && progress.playing }
}

/** @property last Mode of the last game that is still in progress, the daily challenge left out. */
data class Overview(
    val modes: Map<ModeId, Progress>,
    val last: ModeId?,
    val achievements: Set<Achievement> = emptySet(),
    val daily: DailyProgress = DailyProgress(),
)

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

    /** [board] writes the game, which the next save of the [slot] replaces. The record and the statistics add up. */
    private class Save(val slot: Slot, val best: Long, val tally: Tally, val board: (MutablePreferences) -> Unit) : Write

    private val queue = Channel<Write>(Channel.UNLIMITED)

    val overview: Flow<Overview> = store.data.retryReads(TAG).map { data ->
        val modes = ModeId.entries.associateWith { progress(data, it.key) }
        val recent = data[RECENT].orEmpty().split(',').mapNotNull { key -> ModeId.entries.find { it.key == key } }
        val bests = data.asMap().entries.mapNotNull { (key, score) ->
            val day = (Slot.of(key.name.removePrefix(BEST)) as? Slot.Daily)?.challenge?.day
            if (day != null && score is Long) day to score else null
        }.toMap()
        val day = data[DAY]
        val daily = DailyProgress(
            day,
            progress(data, Slot.DAILY).copy(best = bests[day] ?: 0),
            DoneDays.decode(data[DONE]),
            bests,
        )
        Overview(modes, recent.firstOrNull { modes.getValue(it).playing }, achievements(data), daily)
    }

    private fun progress(data: Preferences, slot: String) = Progress(
        best = data[best(slot)] ?: 0,
        playing = data[playing(slot)] ?: false,
        score = data[score(slot)] ?: 0,
        played = data[played(slot)] ?: 0,
        won = data[won(slot)] ?: 0,
        largest = data[largest(slot)] ?: 0,
    )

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
                    val older = kept.filterIsInstance<Save>().find { it.slot == write.slot }
                    if (older == null) {
                        kept += write
                    } else {
                        kept -= older
                        kept += Save(write.slot, maxOf(older.best, write.best), older.tally + write.tally, write.board)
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
                val slot = write.slot
                write.board(data)
                if (slot is Slot.Daily) data[DAY] = slot.challenge.day
                data[best(slot.id)] = maxOf(write.best, data[best(slot.id)] ?: 0)
                add(data, slot, write.tally)
            }
        }
    }

    /** Whether the game on the disk is that of a slot. All days share one place for it, but each has its own record. */
    private fun isHeldBy(data: Preferences, slot: Slot) = slot !is Slot.Daily || data[DAY] == slot.challenge.day

    /** Reads a slot after everything queued so far has been written. */
    suspend fun load(slot: Slot): Saved {
        flush()
        val data = try {
            store.data.retryReads(TAG, LOAD_RETRIES).first()
        } catch (error: IOException) {
            Log.w(TAG, "Cannot read the games", error)
            return Saved(text = null, bestBefore = 0, best = 0, rulesSeen = false, known = false)
        }
        val seen = keysOfRules(slot).all { data[it] == true }
        val best = data[best(slot.id)] ?: 0
        if (!isHeldBy(data, slot)) {
            return Saved(text = null, bestBefore = best, best = best, rulesSeen = seen, achievements = achievements(data))
        }
        val key = slot.key
        return Saved(
            text = data[game(key)],
            bestBefore = data[bestBefore(key)] ?: 0,
            best = best,
            rulesSeen = seen,
            history = data[history(key)]?.split('\n').orEmpty(),
            usedUndo = data[usedUndo(key)] ?: false,
            counted = data[counted(key)]?.let { key -> Counted.entries.find { it.key == key } },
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
        slot: Slot,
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
            Save(slot, best, tally) { data ->
                val key = slot.key
                data[game(key)] = encode()
                val states = history()
                if (states.isEmpty()) data.remove(history(key)) else data[history(key)] = states.joinToString("\n")
                data[usedUndo(key)] = usedUndo
                data[playing(key)] = playing
                data[score(key)] = score
                data[bestBefore(key)] = bestBefore
                if (playing && slot is Slot.Mode) {
                    val others = data[RECENT].orEmpty().split(',').filter { it.isNotEmpty() && it != key }
                    data[RECENT] = (listOf(key) + others).joinToString(",")
                }
            },
        )
    }

    private fun add(data: MutablePreferences, slot: Slot, tally: Tally) {
        val key = slot.key
        data[counted(key)] = tally.counted.key
        if (tally.played > 0) data[played(key)] = (data[played(key)] ?: 0) + tally.played
        if (tally.won > 0) data[won(key)] = (data[won(key)] ?: 0) + tally.won
        if (tally.largest > (data[largest(key)] ?: 0)) data[largest(key)] = tally.largest
        if (tally.won > 0 && slot is Slot.Daily) data[DONE] = (DoneDays.decode(data[DONE]) + slot.challenge.day).encode()
        if (tally.achievements.isNotEmpty()) {
            data[ACHIEVEMENTS] = data[ACHIEVEMENTS].orEmpty() + tally.achievements.map { it.key }
        }
    }

    private fun achievements(data: Preferences): Set<Achievement> {
        val keys = data[ACHIEVEMENTS].orEmpty()
        return Achievement.entries.filterTo(LinkedHashSet()) { it.key in keys }
    }

    /** The challenge also explains the mode of the day, so it counts as seen there too. */
    private fun keysOfRules(slot: Slot) = setOf(rulesSeen(slot.key), rulesSeen(slot.mode.key))

    fun markRulesSeen(slot: Slot) {
        queue.trySend(Change { data -> keysOfRules(slot).forEach { data[it] = true } })
    }

    /** Forgets every game, record, statistic, achievement, day done and seen rules. */
    fun clear() {
        queue.trySend(Clear)
    }

    private companion object {
        const val TAG = "Games"

        /** After these, a second and a half, the player gets a new game rather than wait any longer. */
        const val LOAD_RETRIES = 4L
        val RECENT = stringPreferencesKey("recent")
        val ACHIEVEMENTS = stringSetPreferencesKey("achievements")

        /** Date of the game of the daily challenge. */
        val DAY = longPreferencesKey("day_daily")
        val DONE = stringPreferencesKey("done_daily")
        const val BEST = "best_"
        fun game(slot: String) = stringPreferencesKey("game_$slot")
        fun history(slot: String) = stringPreferencesKey("history_$slot")
        fun usedUndo(slot: String) = booleanPreferencesKey("used_undo_$slot")
        fun playing(slot: String) = booleanPreferencesKey("playing_$slot")
        fun score(slot: String) = longPreferencesKey("score_$slot")

        /** Takes the [Slot.id], unlike the others, so that every date has its own. */
        fun best(id: String) = longPreferencesKey("$BEST$id")
        fun bestBefore(slot: String) = longPreferencesKey("best_before_$slot")
        fun counted(slot: String) = stringPreferencesKey("counted_$slot")
        fun played(slot: String) = longPreferencesKey("played_$slot")
        fun won(slot: String) = longPreferencesKey("won_$slot")
        fun largest(slot: String) = longPreferencesKey("largest_$slot")
        fun rulesSeen(slot: String) = booleanPreferencesKey("rules_seen_$slot")
    }
}
