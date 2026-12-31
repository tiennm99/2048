package com.miti99.twopoweleven.play

import com.miti99.twopoweleven.data.Achievement
import com.miti99.twopoweleven.game.ModeId
import org.junit.Assert.assertEquals
import org.junit.Test

class AchievementsTest {
    private fun earned(
        mode: ModeId = ModeId.CLASSIC,
        merged: List<Long> = emptyList(),
        score: Long = 0,
        won: Boolean = false,
        had: Set<Achievement> = emptySet(),
    ) = newAchievements(mode, merged, score, won, had)

    @Test
    fun blocksCountInEveryMode() {
        for (mode in ModeId.entries) {
            assertEquals(emptyList<Achievement>(), earned(mode, listOf(64)))
            assertEquals(listOf(Achievement.TILE_128), earned(mode, listOf(4, 128)))
            assertEquals("a shot can skip 128", listOf(Achievement.TILE_128, Achievement.TILE_512), earned(mode, listOf(512)))
        }
    }

    @Test
    fun nothingIsEarnedTwice() {
        assertEquals(emptyList<Achievement>(), earned(merged = listOf(128), had = setOf(Achievement.TILE_128)))
    }

    @Test
    fun someBelongToOneMode() {
        val pairs = listOf(4L, 4L, 8L, 8L)
        assertEquals(listOf(Achievement.FOUR_PAIRS), earned(merged = pairs))
        assertEquals(emptyList<Achievement>(), earned(merged = pairs.drop(1)))
        assertEquals(emptyList<Achievement>(), earned(ModeId.LARGE, pairs))
        assertEquals(listOf(Achievement.SHOT_CHAIN), earned(ModeId.SHOOTER, pairs.drop(1)))
        assertEquals(emptyList<Achievement>(), earned(ModeId.SHOOTER, pairs.drop(2)))
        assertEquals(listOf(Achievement.RUSH_SCORE), earned(ModeId.RUSH, score = RUSH_SCORE))
        assertEquals(emptyList<Achievement>(), earned(ModeId.RUSH, score = RUSH_SCORE - 1))
        assertEquals(emptyList<Achievement>(), earned(ModeId.CLASSIC, score = RUSH_SCORE))
        val tiles = setOf(Achievement.TILE_128, Achievement.TILE_512)
        assertEquals(listOf(Achievement.CLASSIC_4096), earned(merged = listOf(4096), had = tiles))
        assertEquals(emptyList<Achievement>(), earned(ModeId.LARGE, listOf(4096), had = tiles))
    }

    @Test
    fun theLastOfFiveModesWonEarnsAllOfThem() {
        val modes = listOf(ModeId.CLASSIC, ModeId.LARGE, ModeId.HEX, ModeId.CUBE, ModeId.SHOOTER)
        var had = emptySet<Achievement>()
        modes.forEachIndexed { index, mode ->
            val new = earned(mode, won = true, had = had)
            assertEquals("$mode", if (index == modes.lastIndex) 2 else 1, new.size)
            assertEquals(index == modes.lastIndex, Achievement.ALL_WINS in new)
            had = had + new
        }
    }

    @Test
    fun theOtherBoardsHaveNoAchievementOfTheirOwn() {
        for (mode in listOf(ModeId.SMALL, ModeId.MEDIUM, ModeId.HUGE, ModeId.HEX_LARGE)) {
            assertEquals("$mode", emptyList<Achievement>(), earned(mode, won = true))
        }
    }

    @Test
    fun everyAchievementHasItsOwnKey() {
        assertEquals(Achievement.entries.size, Achievement.entries.map { it.key }.toSet().size)
    }
}
