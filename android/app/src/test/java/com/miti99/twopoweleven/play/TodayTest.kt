package com.miti99.twopoweleven.play

import java.time.Duration
import java.time.LocalDate
import java.time.ZonedDateTime
import org.junit.Assert.assertEquals
import org.junit.Test

class TodayTest {
    @Test
    fun writesADateTheVietnameseWay() {
        assertEquals("31/12", dateText(LocalDate.parse("2026-12-31").toEpochDay()))
        assertEquals("2/1", dateText(LocalDate.parse("2027-01-02").toEpochDay()))
    }

    @Test
    fun tomorrowBeginsAtMidnight() {
        fun wait(now: String) = Duration.ofMillis(millisToTomorrow(ZonedDateTime.parse(now)))
        assertEquals(Duration.ofMinutes(1), wait("2026-12-31T23:59:00+07:00[Asia/Ho_Chi_Minh]"))
        assertEquals(Duration.ofHours(24), wait("2026-12-31T00:00:00+07:00[Asia/Ho_Chi_Minh]"))
        assertEquals("clocks go forward", Duration.ofHours(23), wait("2026-03-29T00:00:00+01:00[Europe/Berlin]"))
    }
}
