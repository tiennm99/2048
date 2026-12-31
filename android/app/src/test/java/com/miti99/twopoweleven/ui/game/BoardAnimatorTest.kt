package com.miti99.twopoweleven.ui.game

import androidx.compose.runtime.BroadcastFrameClock
import com.miti99.twopoweleven.game.Direction
import com.miti99.twopoweleven.game.Frame
import com.miti99.twopoweleven.game.Gain
import com.miti99.twopoweleven.game.GoneTile
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.Modes
import com.miti99.twopoweleven.game.Status
import com.miti99.twopoweleven.game.TileView
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class BoardAnimatorTest {
    private val frames = BroadcastFrameClock()
    private var millis = 1_000L

    /** Points of every frame that landed, with its place in the chain. */
    private val landed = mutableListOf<Pair<List<Long>, Int>>()

    private fun test(mode: ModeId, block: suspend TestScope.(BoardAnimator) -> Unit) = runTest(UnconfinedTestDispatcher()) {
        val animator = BoardAnimator(Modes.of(mode).layout) { gains, chain -> landed += gains.map { it.points } to chain }
        val running = backgroundScope.launch(frames) { animator.run() }
        block(animator)
        running.cancel()
    }

    private fun pass(time: Long) = repeat((time / 10).toInt()) {
        millis += 10
        frames.sendFrame(millis * 1_000_000)
    }

    private val two = listOf(TileView(1, "0,0", 2), TileView(2, "3,0", 2))
    private val merge = listOf(
        Frame(listOf(TileView(1, "0,0", 4)), listOf(GoneTile(2, "0,0")), listOf(Gain("0,0", 4))),
        Frame(listOf(TileView(1, "0,0", 4), TileView(3, "2,2", 2))),
    )

    @Test
    fun aTurnLandsAfterTheSlideAndThenRests() = test(ModeId.CLASSIC) { animator ->
        animator.show(two, Status(), fresh = false)
        assertTrue(animator.settled)
        animator.play(merge, Status())
        assertFalse(animator.settled)
        pass(100)
        assertEquals(0, landed.size)
        pass(20)
        assertEquals(listOf(listOf(4L) to 0), landed)
        assertFalse(animator.settled)
        // The new tile grows while the result pops, so there is only one landing.
        pass(140)
        assertTrue(animator.settled)
        assertEquals(1, landed.size)
    }

    @Test
    fun theNextTurnCutsInAndNothingIsLost() = test(ModeId.CLASSIC) { animator ->
        animator.show(two, Status(), fresh = false)
        animator.play(merge, Status())
        pass(50)
        animator.play(listOf(Frame(listOf(TileView(1, "0,3", 4), TileView(3, "2,3", 2), TileView(4, "1,1", 2)))), Status())
        assertEquals("the first one arrives at once", listOf(listOf(4L) to 0), landed)
        pass(300)
        assertTrue(animator.settled)
        assertEquals(2, landed.size)
    }

    @Test
    fun anotherBoardEndsWhatWasStillMoving() = test(ModeId.CLASSIC) { animator ->
        animator.show(two, Status(), fresh = false)
        animator.play(merge, Status())
        pass(50)
        animator.show(two, Status(), fresh = false)
        assertTrue(animator.settled)
        pass(500)
        assertEquals("the points of the move never land", 0, landed.size)
        // The same turn starts from the earlier board again.
        animator.play(merge, Status())
        pass(300)
        assertTrue(animator.settled)
        assertEquals(listOf(listOf(4L) to 0), landed)
    }

    @Test
    fun aChainOfTheShooterPlaysStepByStep() = test(ModeId.SHOOTER) { animator ->
        animator.show(listOf(TileView(1, "0,0", 8), TileView(2, "0,1", 4)), Status(current = 4, currentKey = 3), fresh = false)
        val chain = listOf(
            Frame(listOf(TileView(1, "0,0", 8), TileView(2, "0,1", 4), TileView(3, "0,2", 4))),
            Frame(listOf(TileView(1, "0,0", 8), TileView(3, "0,1", 8)), listOf(GoneTile(2, "0,1")), listOf(Gain("0,1", 8))),
            Frame(listOf(TileView(3, "0,0", 16)), listOf(GoneTile(1, "0,0")), listOf(Gain("0,0", 16))),
        )
        animator.play(chain, Status(current = 2, currentKey = 4), lane = 0)
        pass(2_000)
        assertEquals(listOf(emptyList<Long>() to 0, listOf(8L) to 0, listOf(16L) to 1), landed)
        assertTrue(animator.settled)
    }

    @Test
    fun aRefusedPushBetweenLayersPointsAtTheLayerOnTheBoard() = test(ModeId.CUBE) { animator ->
        val layout = Modes.of(ModeId.CUBE).layout
        val stairs = boardGeometry(layout, 1000f, 1500f, 400f)
        val row = boardGeometry(layout, 1500f, 900f, 400f)
        assertTrue(stairs.panels[2].x > stairs.panels[0].x && stairs.panels[2].y > stairs.panels[0].y)
        animator.show(emptyList(), Status(), fresh = false)
        animator.nudge(Direction.BACK)
        pass(90)
        assertTrue(animator.shiftX(stairs) > 0 && animator.shiftY(stairs) > 0)
        assertTrue(animator.shiftX(row) > 0)
        assertEquals(0f, animator.shiftY(row), 0f)
        animator.nudge(Direction.FRONT)
        pass(90)
        assertTrue(animator.shiftX(stairs) < 0 && animator.shiftY(stairs) < 0)
        assertTrue(animator.shiftX(row) < 0)
    }

    @Test
    fun reducedMotionLandsWithoutSliding() = test(ModeId.CLASSIC) { animator ->
        animator.reducedMotion = true
        animator.show(two, Status(), fresh = false)
        animator.nudge(Direction.LEFT)
        animator.play(merge, Status())
        pass(10)
        assertEquals(1, landed.size)
        pass(150)
        assertTrue(animator.settled)
    }
}
