package com.miti99.twopoweleven.game

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Goals of the modes that slide on a flat board without a clock. */
private val GOALS = mapOf(
    ModeId.CLASSIC to 2048L, ModeId.SMALL to 256L, ModeId.MEDIUM to 4096L, ModeId.LARGE to 8192L, ModeId.HUGE to 16384L,
    ModeId.HEX to 2048L, ModeId.HEX_LARGE to 8192L,
)

class RulesTest {
    private val classic = Modes.of(ModeId.CLASSIC)
    private val rush = Modes.of(ModeId.RUSH)
    private val shooter = Modes.of(ModeId.SHOOTER)

    private fun shoot(state: GameState, lane: Int) = shooter.play(state, Action.Shoot(lane))

    /** A lane of [size] blocks that cannot merge with each other or with a lane of the other [shift]. */
    private fun lane(size: Int, shift: Int = 0) = List(size) { if ((it + shift) % 2 == 0) 8L else 16L }

    @Test
    fun pairsMergeFromTheWallAndOnlyOnce() {
        val state = classic.read(slideJson(ModeId.CLASSIC, "0,0" to 2, "1,0" to 2, "2,0" to 2, "3,0" to 2, "0,1" to 4, "1,1" to 2, "3,1" to 2))
        val turn = classic.play(state, Action.Slide(Direction.LEFT))!!
        val slid = turn.frames.first()
        assertEquals(mapOf("0,0" to 4L, "1,0" to 4L, "0,1" to 4L, "1,1" to 4L), slid.tiles.associate { it.cell to it.value })
        assertEquals(listOf(1L, 3L, 5L, 6L), slid.tiles.map { it.key })
        assertEquals(listOf(GoneTile(2, "0,0"), GoneTile(4, "1,0"), GoneTile(7, "1,1")), slid.gone)
        assertEquals(12, turn.state.score)
        assertEquals(5, classic.tiles(turn.state).size)
    }

    @Test
    fun aSlideThatMovesNothingIsNotLegal() {
        val state = classic.read(slideJson(ModeId.CLASSIC, "0,0" to 2, "0,1" to 4))
        assertNull(classic.play(state, Action.Slide(Direction.LEFT)))
        assertNull(classic.play(state, Action.Slide(Direction.UP)))
        assertEquals(listOf(Direction.RIGHT, Direction.DOWN).map { Action.Slide(it) }, classic.legalActions(state))
    }

    @Test
    fun actionsOfOtherModesAreNotLegal() {
        for (id in ModeId.entries) {
            val mode = Modes.of(id)
            val state = mode.newGame(7)
            val known = mode.allActions()
            val foreign = Direction.entries.map { Action.Slide(it) } + List(5) { Action.Shoot(it) } - known.toSet()
            for (action in foreign + Action.Shoot(-1) + Action.Shoot(5) + Action.Tick) assertNull("$id $action", mode.play(state, action))
        }
    }

    @Test
    fun onlyTheLowHalfOfTheSeedCounts() {
        for (id in ModeId.entries) {
            val mode = Modes.of(id)
            assertEquals(mode.newGame(5), mode.newGame(5 + (3L shl 32)))
            assertEquals(mode.newGame(0xffff_ffffL), mode.newGame(-1))
        }
    }

    @Test
    fun aGameIsStartedByItsFirstMove() {
        for (id in ModeId.entries) {
            val mode = Modes.of(id)
            val state = mode.newGame(3)
            assertFalse(mode.isStarted(state))
            assertTrue(mode.isStarted(mode.play(state, mode.legalActions(state).first())!!.state))
        }
    }

    @Test
    fun theFirstMergeOfTheGoalWinsAndTheGameGoesOn() {
        for ((id, goal) in GOALS) {
            val mode = Modes.of(id)
            assertEquals(goal, mode.goal)
            val state = mode.play(mode.read(slideJson(id, "0,0" to goal / 2, "1,0" to goal / 2)), Action.Slide(Direction.LEFT))!!.state
            assertTrue(state.won)
            assertFalse(state.over)
            assertTrue(mode.play(state, mode.legalActions(state).first())!!.state.won)
        }
        val state = rush.read(slideJson(ModeId.RUSH, "0,0" to 1024, "1,0" to 1024))
        assertFalse(rush.play(state, Action.Slide(Direction.LEFT))!!.state.won)
    }

    @Test
    fun threeTilesComeOnTheLargeHexagonWhileThereIsRoom() {
        val mode = Modes.of(ModeId.HEX_LARGE)
        val start = mode.newGame(1)
        assertEquals(3, mode.tiles(start).size)
        val moved = mode.play(start, mode.legalActions(start).first())!!
        assertEquals(3, moved.frames[1].tiles.size - moved.frames[0].tiles.size)

        // All cells but the last are taken, and nothing merges when the last row slides right.
        val cells = mode.layout.cells.map { it.id }.dropLast(1)
        val full = cells.mapIndexed { index, cell -> cell to (8L shl (index * 5 % 11)) }.toTypedArray()
        val state = mode.read(slideJson(ModeId.HEX_LARGE, *full))
        val turn = mode.play(state, Action.Slide(Direction.RIGHT))!!
        mode.requireSoundFrames(state, turn)
        assertEquals(36, turn.frames[0].tiles.size)
        assertEquals(37, mode.tiles(turn.state).size)
    }

    @Test
    fun tilesAndScoreStopAtTheLargestExactNumber() {
        val top = 1L shl 52
        val state = classic.read(slideJson(ModeId.CLASSIC, "0,0" to top, "1,0" to top, "0,1" to top / 2, "1,1" to top / 2) { put("score", MAX_EXACT - 5) })
        val turn = classic.play(state, Action.Slide(Direction.LEFT))!!
        assertEquals(mapOf("0,0" to top, "1,0" to top, "0,1" to top), turn.frames.first().tiles.associate { it.cell to it.value })
        assertEquals(MAX_EXACT, turn.state.score)
        assertNotNull(classic.decode(classic.encode(turn.state)))

        val huge = shooter.read(shooterJson(listOf(listOf(top, 1024), listOf(top / 2, 2048), listOf(top / 4), listOf(), listOf()), 1024, 1024) { put("score", MAX_EXACT) })
        val next = shoot(huge, 0)!!.state
        assertEquals(MAX_EXACT, next.score)
        assertEquals(top, next.largest)
        assertNotNull(shooter.decode(shooter.encode(next)))
    }

    @Test
    fun theClockRunsFromTheFirstMoveForAMinute() {
        val start = rush.newGame(1)
        assertEquals(100L, rush.clockMillis)
        assertEquals(60_000L, rush.status(start).timeLeftMillis)
        assertNull(rush.play(start, Action.Tick))
        var state = rush.play(start, rush.legalActions(start).first())!!.state
        repeat(599) {
            val turn = rush.play(state, Action.Tick)!!
            assertTrue(turn.frames.isEmpty())
            state = turn.state
        }
        assertEquals(100L, rush.status(state).timeLeftMillis)
        assertFalse(state.over)
        state = rush.play(state, Action.Tick)!!.state
        assertTrue(state.over)
        assertTrue(rush.legalActions(state).isEmpty())
        assertNull(rush.play(state, Action.Tick))
        assertTrue(Direction.entries.all { rush.play(state, Action.Slide(it)) == null })
        assertEquals(state, rush.decode(rush.encode(state)))
    }

    @Test
    fun aShotLandsAndMergesStepByStep() {
        // The 4 joins both neighbours, which makes 16; it slides up beside nothing equal.
        val state = shooter.read(shooterJson(listOf(listOf(4), listOf(), listOf(4), listOf(), listOf()), 4, 2))
        val turn = shoot(state, 1)!!
        val key = shooter.status(state).currentKey!!
        assertEquals(2, turn.frames.size)
        assertEquals(TileView(key, "1,0", 4), turn.frames[0].tiles.single { it.key == key })
        assertEquals(listOf(TileView(key, "1,0", 16)), turn.frames[1].tiles)
        assertEquals(listOf(GoneTile(1, "1,0"), GoneTile(2, "1,0")), turn.frames[1].gone)
        assertEquals(listOf(Gain("1,0", 16)), turn.frames[1].gains)
        assertEquals(16, turn.state.score)
        assertEquals(shooter.status(state).nextKey, shooter.status(turn.state).currentKey)
        assertEquals(shooter.status(state).next, shooter.status(turn.state).current)
    }

    @Test
    fun aFullLaneOnlyTakesABlockThatMerges() {
        val state = shooter.read(shooterJson(listOf(lane(7), lane(3, 1), listOf(), listOf(), listOf()), 8, 2))
        val turn = shoot(state, 0)!!
        shooter.requireSoundFrames(state, turn)
        val key = shooter.status(state).currentKey!!
        assertEquals("launch,0", turn.frames[0].tiles.single { it.key == key }.cell)
        // 8 and 8 make 16, which goes on to merge with the 16 above it.
        assertEquals(TileView(key, "0,6", 16), turn.frames[1].tiles.single { it.key == key })
        assertEquals(listOf(GoneTile(7, "0,6")), turn.frames[1].gone)
        assertEquals(TileView(key, "0,5", 32), turn.frames[2].tiles.single { it.key == key })

        val blocked = shooter.read(shooterJson(listOf(lane(7), listOf(), listOf(), listOf(), listOf()), 2, 2))
        assertNull(shoot(blocked, 0))
        assertEquals(List(4) { Action.Shoot(it + 1) }, shooter.legalActions(blocked))
    }

    @Test
    fun smallBlocksLeaveWhenTheLargestOneGrows() {
        val last = shooter.read(
            shooterJson(listOf(listOf(1024, 512, 256, 128, 64, 32), listOf(2, 8), listOf(4, 2), listOf(), listOf()), 32, 2),
        )
        val turn = shoot(last, 0)!!
        shooter.requireSoundFrames(last, turn)
        assertTrue(turn.state.won)
        assertEquals(2048, turn.state.largest)
        val retired = turn.frames.last()
        assertEquals(listOf(GoneTile(7, "1,0"), GoneTile(10, "2,1")), retired.gone)
        assertTrue(retired.gains.isEmpty())
        assertEquals(mapOf("0,0" to 2048L, "1,0" to 8L, "2,0" to 4L), shooter.values(turn.state))
        assertEquals("the waiting 2 grows", 4L, shooter.status(turn.state).current)
    }

    @Test
    fun theShooterEndsWhenNoLaneTakesTheBlock() {
        val lanes = listOf(lane(6), lane(7, 1), lane(7), lane(7, 1), lane(7))
        val state = shooter.read(shooterJson(lanes, 2, 32))
        val turn = shoot(state, 0)!!
        assertTrue(turn.state.over)
        assertTrue(shooter.legalActions(turn.state).isEmpty())
        assertTrue((0..4).all { shoot(turn.state, it) == null })
        assertEquals(turn.state, shooter.decode(shooter.encode(turn.state)))
    }
}
