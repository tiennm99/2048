package com.miti99.twopoweleven.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DoneDaysTest {
    private fun done(vararg days: Long) = days.fold(DoneDays()) { done, day -> done + day }

    @Test
    fun nothingIsDoneAtFirst() {
        assertEquals(0, DoneDays().streak(100))
        assertEquals(0, DoneDays().longest)
        assertEquals(0, DoneDays().count)
    }

    @Test
    fun aStreakLastsThroughTheNextDay() {
        val done = done(98, 99, 100)
        assertEquals(3, done.streak(100))
        assertEquals(3, done.streak(101))
        assertEquals(0, done.streak(102))
        assertEquals(3, done.longest)
    }

    @Test
    fun aMissedDayStartsANewStreak() {
        val done = done(1, 2, 3, 5)
        assertEquals(1, done.streak(5))
        assertEquals(3, done.longest)
        assertEquals(4, done.count)
        assertFalse(4L in done)
        assertTrue(5L in done)
    }

    @Test
    fun theOrderDoesNotMatter() {
        assertEquals(done(1, 2, 3, 5, 6), done(6, 2, 5, 1, 3))
        assertEquals("the gap closes", listOf(1L..5L), done(1, 2, 4, 5, 3).runs)
    }

    @Test
    fun aClockSetBackNeitherBreaksNorGrowsAStreak() {
        val before = done(98, 99, 100)
        assertEquals(3, before.streak(99))
        val again = before + 99 + 100
        assertEquals(before, again)
        assertEquals(3, again.streak(100))
    }

    @Test
    fun aClockThatWasAheadDoesNotHoldUpTheStreak() {
        val done = done(99, 100, 465, 101)
        assertEquals(3, done.streak(101))
        assertEquals(4, (done + 102).streak(102))
    }

    @Test
    fun survivesTheDisk() {
        val done = done(-1, 0, 5, 20_818)
        assertEquals(done, DoneDays.decode(done.encode()))
        assertEquals(DoneDays(), DoneDays.decode(null))
        assertEquals(DoneDays(), DoneDays.decode(""))
        assertEquals(done(7), DoneDays.decode("x,3:1,7:7,4,1:2:3"))
    }
}
