package com.miti99.twopoweleven.data

/**
 * The dates on which the daily challenge was done, in days since 1970.
 *
 * All of them are kept, not just the length of the streak: then the order in which they come does not matter, and a
 * clock that is wrong for a while neither breaks a streak nor lets a date count twice.
 *
 * @property runs Dates in a row, the earliest first, with at least one date missing between two runs.
 */
data class DoneDays(val runs: List<LongRange> = emptyList()) {
    val count: Long get() = runs.sumOf { it.length }

    /** The longest streak ever. */
    val longest: Long get() = runs.maxOfOrNull { it.length } ?: 0

    operator fun contains(day: Long) = runs.any { day in it }

    operator fun plus(day: Long): DoneDays {
        if (day in this) return this
        val (touching, others) = runs.partition { day == it.first - 1 || day == it.last + 1 }
        val joined = minOf(day, touching.minOfOrNull { it.first } ?: day)..maxOf(day, touching.maxOfOrNull { it.last } ?: day)
        return DoneDays((others + listOf(joined)).sortedBy { it.first })
    }

    /** The streak on a date. It lasts through the day after its last date, on which it can still go on. */
    fun streak(today: Long): Long = (runs.find { today in it } ?: runs.find { today - 1 in it })?.length ?: 0

    fun encode(): String = runs.joinToString(",") { "${it.first}:${it.last}" }

    companion object {
        /** Reads what [encode] wrote and leaves out what makes no sense. */
        fun decode(text: String?): DoneDays = DoneDays(
            text.orEmpty().split(',').mapNotNull { run ->
                val ends = run.split(':').map { it.toLongOrNull() ?: return@mapNotNull null }
                if (ends.size == 2 && ends[0] <= ends[1]) ends[0]..ends[1] else null
            },
        )
    }
}

private val LongRange.length: Long get() = last - first + 1
