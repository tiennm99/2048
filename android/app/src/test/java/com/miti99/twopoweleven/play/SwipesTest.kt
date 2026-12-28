package com.miti99.twopoweleven.play

import com.miti99.twopoweleven.game.Direction
import com.miti99.twopoweleven.game.Direction.BACK
import com.miti99.twopoweleven.game.Direction.DOWN
import com.miti99.twopoweleven.game.Direction.DOWN_LEFT
import com.miti99.twopoweleven.game.Direction.DOWN_RIGHT
import com.miti99.twopoweleven.game.Direction.FRONT
import com.miti99.twopoweleven.game.Direction.LEFT
import com.miti99.twopoweleven.game.Direction.RIGHT
import com.miti99.twopoweleven.game.Direction.UP
import com.miti99.twopoweleven.game.Direction.UP_LEFT
import com.miti99.twopoweleven.game.Direction.UP_RIGHT
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SwipesTest {
    private val square = listOf(LEFT, RIGHT, UP, DOWN)
    private val hexagon = listOf(LEFT, RIGHT, UP_LEFT, UP_RIGHT, DOWN_LEFT, DOWN_RIGHT)

    private fun at(degrees: Int, directions: List<Direction>): Direction? {
        val angle = degrees * PI / 180
        return nearestDirection((100 * cos(angle)).toFloat(), (100 * sin(angle)).toFloat(), directions)
    }

    @Test
    fun fourWaysHaveSectorsOf90Degrees() {
        assertEquals(listOf(RIGHT, DOWN, LEFT, UP), listOf(0, 90, 180, 270).map { at(it, square) })
        assertEquals(listOf(RIGHT, DOWN, DOWN, LEFT, UP, RIGHT), listOf(44, 46, 134, 136, 226, 316).map { at(it, square) })
    }

    @Test
    fun sixWaysHaveSectorsOf60Degrees() {
        val middles = listOf(0, 60, 120, 180, 240, 300)
        val ways = listOf(RIGHT, DOWN_RIGHT, DOWN_LEFT, LEFT, UP_LEFT, UP_RIGHT)
        for (off in listOf(-29, 0, 29)) assertEquals("off by $off", ways, middles.map { at(it + off, hexagon) })
    }

    @Test
    fun waysThroughTheLayersAreNeverSwiped() {
        for (degrees in 0 until 360 step 5) assertTrue(at(degrees, square + listOf(FRONT, BACK)) in square)
        assertNull(nearestDirection(5f, 0f, listOf(FRONT, BACK)))
        assertNull(nearestDirection(0f, 0f, square))
    }

    @Test
    fun aSwipeCountsOnTheWayAndOnlyOnce() {
        val tracker = SwipeTracker(24f, square)
        tracker.down(1, 100f, 100f)
        assertNull(tracker.move(1, 120f, 100f))
        assertEquals(RIGHT, tracker.move(1, 125f, 100f))
        assertNull(tracker.move(1, 40f, 100f))
        tracker.up(1)
        assertNull(tracker.move(1, 300f, 100f))
    }

    @Test
    fun theNextFingerNeedNotWaitForTheLastOne() {
        val tracker = SwipeTracker(24f, square)
        tracker.down(1, 0f, 0f)
        assertEquals(DOWN, tracker.move(1, 0f, 30f))
        tracker.down(2, 200f, 0f)
        assertEquals(LEFT, tracker.move(2, 170f, 0f))
        assertTrue(tracker.isUsed(1) && tracker.isUsed(2))
    }
}
