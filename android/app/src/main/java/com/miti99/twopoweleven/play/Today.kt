package com.miti99.twopoweleven.play

import java.time.Duration
import java.time.LocalDate
import java.time.ZonedDateTime

/** The date on the clock of the device, in days since 1970. */
fun currentDay(): Long = LocalDate.now().toEpochDay()

/** Time until the next date begins in the time zone of [now]; a day does not always have 24 hours. */
fun millisToTomorrow(now: ZonedDateTime = ZonedDateTime.now()): Long =
    Duration.between(now, now.toLocalDate().plusDays(1).atStartOfDay(now.zone)).toMillis().coerceAtLeast(1)

/** Writes a date such as 31/12. */
fun dateText(day: Long): String = LocalDate.ofEpochDay(day).let { "${it.dayOfMonth}/${it.monthValue}" }
