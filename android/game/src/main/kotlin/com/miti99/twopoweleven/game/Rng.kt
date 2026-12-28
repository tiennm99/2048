package com.miti99.twopoweleven.game

/** Largest whole number that is exact in the web version. Scores stop here and tiles stay below it. */
internal const val MAX_EXACT = (1L shl 53) - 1

/** Largest tile value there can be, 2^52. */
internal const val MAX_VALUE = 1L shl 52

/** The generator of a game (mulberry32). [state] is what a game saves between two draws. */
internal class Rng(state: Int) {
    var state = state
        private set

    /** Draws a number from 0 to below 1. */
    fun next(): Double {
        state += 0x6d2b79f5
        var t = (state xor (state ushr 15)) * (state or 1)
        t = t xor (t + (t xor (t ushr 7)) * (t or 61))
        return (t xor (t ushr 14)).toUInt().toDouble() / 4294967296.0
    }

    /** Draws a whole number from 0 to below [bound]. */
    fun below(bound: Int): Int = (next() * bound).toInt()
}
