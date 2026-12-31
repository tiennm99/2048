package com.miti99.twopoweleven.game

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DailyTest {
    private fun on(date: String) = dailyChallenge(LocalDate.parse(date).toEpochDay())

    /** These may never change: everyone has to get the same game, whatever version of the app they have. */
    @Test
    fun aDateAlwaysGivesTheSameGame() {
        val pinned = listOf(
            Triple("1970-01-01", ModeId.CLASSIC, 19700101L),
            Triple("2026-12-31", ModeId.CUBE, 20261231L),
            Triple("2027-01-01", ModeId.SHOOTER, 20270101L),
            Triple("2027-01-02", ModeId.CLASSIC, 20270102L),
            Triple("2027-01-03", ModeId.HEX, 20270103L),
            Triple("2027-01-04", ModeId.CUBE, 20270104L),
            Triple("2028-02-29", ModeId.SHOOTER, 20280229L),
            Triple("2050-06-15", ModeId.HEX, 20500615L),
        )
        for ((date, mode, seed) in pinned) {
            assertEquals(date, DailyChallenge(LocalDate.parse(date).toEpochDay(), mode, seed), on(date))
        }
    }

    @Test
    fun aDateAlwaysGivesTheSameFirstBoard() {
        fun board(date: String): String {
            val challenge = on(date)
            val mode = Modes.of(challenge.mode)
            val state = mode.newGame(challenge.seed)
            val status = mode.status(state)
            return (mode.tiles(state).map { "${it.cell}=${it.value}" } + listOfNotNull(status.current, status.next)).joinToString(" ")
        }
        assertEquals("8 4", board("2027-01-01"))
        assertEquals("2,1=2 3,2=2", board("2027-01-02"))
        assertEquals("2,0=2 1,-1=2", board("2027-01-03"))
        assertEquals("1,0,1=2 1,1,2=2", board("2027-01-04"))
    }

    @Test
    fun everyDayCanBePlayedAndHasNoClock() {
        val first = LocalDate.parse("2026-12-31").toEpochDay()
        for (day in first until first + 4_000) {
            val challenge = dailyChallenge(day)
            val mode = Modes.of(challenge.mode)
            assertTrue("$challenge", mode.clockMillis == null && mode.legalActions(mode.newGame(challenge.seed)).isNotEmpty())
        }
    }

    @Test
    fun aDateBefore1970StillHasAGame() = assertEquals(ModeId.SHOOTER, dailyChallenge(-1).mode)
}
