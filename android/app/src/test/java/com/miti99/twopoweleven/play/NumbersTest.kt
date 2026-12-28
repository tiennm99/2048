package com.miti99.twopoweleven.play

import org.junit.Assert.assertEquals
import org.junit.Test

class NumbersTest {
    @Test
    fun groupsDigitsTheVietnameseWay() {
        assertEquals(
            listOf("0", "999", "1.000", "12.345", "123.456", "1.234.567"),
            listOf(0L, 999, 1000, 12345, 123456, 1234567).map(::groupDigits),
        )
    }

    @Test
    fun shortensTilesOnlyFrom16384AndNeverPastFourCharacters() {
        assertEquals(
            listOf("2", "2048", "8192", "16K", "512K", "1M", "1G"),
            listOf(2L, 2048, 8192, 16384, 524288, 1L shl 20, 1L shl 30).map(::tileText),
        )
        for (step in 1..62) assert(tileText(1L shl step).length <= 4) { "2^$step" }
    }

    @Test
    fun showsTenthsInTheLastTenSeconds() {
        assertEquals(
            listOf("1:00", "1:00", "0:59", "0:10", "9,9", "0,1", "0,0"),
            listOf(60_000L, 59_900, 59_000, 10_000, 9_900, 100, 0).map(::clockText),
        )
    }
}
