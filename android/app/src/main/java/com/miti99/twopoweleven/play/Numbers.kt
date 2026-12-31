package com.miti99.twopoweleven.play

import kotlin.math.ceil

/** Writes a number the Vietnamese way, such as 12.345. */
fun groupDigits(number: Long): String {
    val digits = number.toString()
    if (digits.length <= 3) return digits
    return buildString(digits.length + digits.length / 3) {
        digits.forEachIndexed { index, digit ->
            if (index > 0 && (digits.length - index) % 3 == 0) append('.')
            append(digit)
        }
    }
}

private const val UNITS = "KMGTPE"

/** Writes a tile in at most four characters: 8192, then 16K, 512K, 1M... */
fun tileText(value: Long): String {
    if (value < 16384) return value.toString()
    var short = value / 1024
    var unit = 0
    while (short >= 1024) {
        short /= 1024
        unit += 1
    }
    return "$short${UNITS[unit]}"
}

/** The clock turns to tenths of a second below this. */
const val CLOCK_WARNING_MILLIS = 10_000L

/** Writes the time left: 1:00, 0:42, and 9,3 in the last ten seconds. */
fun clockText(millis: Long): String {
    if (millis < CLOCK_WARNING_MILLIS) return "${millis / 1000},${millis % 1000 / 100}"
    val seconds = ceil(millis / 1000.0).toLong()
    return "${seconds / 60}:${(seconds % 60).toString().padStart(2, '0')}"
}

/** Writes a share such as 33%, null when there is nothing to share. Only none is 0% and only all is 100%. */
fun shareText(part: Long, whole: Long): String? {
    if (whole <= 0) return null
    val percent = (part * 100 + whole / 2) / whole
    return when {
        part <= 0 -> "0%"
        part >= whole -> "100%"
        else -> "${percent.coerceIn(1, 99)}%"
    }
}
