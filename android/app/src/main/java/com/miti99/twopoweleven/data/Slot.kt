package com.miti99.twopoweleven.data

import com.miti99.twopoweleven.game.DailyChallenge
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.dailyChallenge

/**
 * Where a game is kept. Every mode has a slot for its game and its numbers, and the daily challenge has another one,
 * so that neither touches the other.
 *
 * @property key Part of the keys on the disk.
 * @property id Tells apart whatever can be played; two days share a [key] but not an [id].
 */
sealed interface Slot {
    val mode: ModeId
    val key: String
    val id: String

    data class Mode(override val mode: ModeId) : Slot {
        override val key get() = mode.key
        override val id get() = mode.key
    }

    data class Daily(val challenge: DailyChallenge) : Slot {
        constructor(day: Long) : this(dailyChallenge(day))

        override val mode get() = challenge.mode
        override val key get() = DAILY
        override val id get() = "$DAILY/${challenge.day}"
    }

    companion object {
        const val DAILY = "daily"

        /** Finds a slot by its [Slot.id]. */
        fun of(id: String?): Slot? {
            val day = id?.substringAfter("$DAILY/", "")?.toLongOrNull()
            return if (day != null) Daily(day) else ModeId.entries.find { it.key == id }?.let(::Mode)
        }
    }
}
