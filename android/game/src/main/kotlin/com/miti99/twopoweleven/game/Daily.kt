package com.miti99.twopoweleven.game

import java.time.LocalDate

/** Tile that completes the challenge of a day. */
const val DAILY_GOAL = 512L

/** The modes of the challenge, which take turns from day to day. */
private val DAILY_MODES = listOf(ModeId.CLASSIC, ModeId.HEX, ModeId.CUBE, ModeId.SHOOTER)

/**
 * The game that everyone gets on one date.
 *
 * @property day The date, in days since 1 January 1970.
 */
data class DailyChallenge(val day: Long, val mode: ModeId, val seed: Long)

/**
 * The challenge of a date. What a date gives may never change: players compare their games, and a saved game is
 * found again by its date alone. The seed is the date written as a number, such as 20261231.
 */
fun dailyChallenge(day: Long): DailyChallenge {
    val date = LocalDate.ofEpochDay(day)
    return DailyChallenge(
        day = day,
        mode = DAILY_MODES[Math.floorMod(day, DAILY_MODES.size.toLong()).toInt()],
        seed = date.year * 10_000L + date.monthValue * 100 + date.dayOfMonth,
    )
}
