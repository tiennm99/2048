package com.miti99.twopoweleven.play

import com.miti99.twopoweleven.data.Achievement
import com.miti99.twopoweleven.game.ModeId

const val RUSH_SCORE = 1_000L

/**
 * What reaching the goal of a mode earns. Together they earn [Achievement.ALL_WINS], whose text names these modes: a mode
 * added here would take it out of reach of players who are close to it.
 */
private val WINS = mapOf(
    ModeId.CLASSIC to Achievement.WIN_CLASSIC,
    ModeId.LARGE to Achievement.WIN_LARGE,
    ModeId.HEX to Achievement.WIN_HEX,
    ModeId.CUBE to Achievement.WIN_CUBE,
    ModeId.SHOOTER to Achievement.WIN_SHOOTER,
)

/**
 * The achievements that a move earns on top of those the player already [had].
 *
 * @param merged The blocks that the move made. New blocks do not count, or a lucky draw could earn something.
 * @param score Points of the game after the move.
 * @param won Whether the goal has been reached in the game.
 */
fun newAchievements(mode: ModeId, merged: List<Long>, score: Long, won: Boolean, had: Set<Achievement>): List<Achievement> {
    val made = merged.maxOrNull() ?: 0
    val reached = buildSet {
        if (made >= 128) add(Achievement.TILE_128)
        if (made >= 512) add(Achievement.TILE_512)
        if (won) WINS[mode]?.let(::add)
        when (mode) {
            ModeId.CLASSIC -> {
                if (merged.size >= 4) add(Achievement.FOUR_PAIRS)
                if (made >= 4096) add(Achievement.CLASSIC_4096)
            }
            ModeId.RUSH -> if (score >= RUSH_SCORE) add(Achievement.RUSH_SCORE)
            ModeId.SHOOTER -> if (merged.size >= 3) add(Achievement.SHOT_CHAIN)
            else -> Unit
        }
        if ((had + this).containsAll(WINS.values)) add(Achievement.ALL_WINS)
    }
    return (reached - had).sorted()
}
