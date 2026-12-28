package com.miti99.twopoweleven.play

import com.miti99.twopoweleven.game.Direction
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.hypot

/** Degrees clockwise from the right, with y pointing down; null for a way that cannot be drawn on the screen. */
private val Direction.angle: Double?
    get() = when (this) {
        Direction.RIGHT -> 0.0
        Direction.DOWN_RIGHT -> 60.0
        Direction.DOWN -> 90.0
        Direction.DOWN_LEFT -> 120.0
        Direction.LEFT -> 180.0
        Direction.UP_LEFT -> 240.0
        Direction.UP -> 270.0
        Direction.UP_RIGHT -> 300.0
        Direction.FRONT, Direction.BACK -> null
    }

/** The direction nearest to a movement of the finger. */
fun nearestDirection(dx: Float, dy: Float, directions: List<Direction>): Direction? {
    if (dx == 0f && dy == 0f) return null
    val angle = atan2(dy.toDouble(), dx.toDouble()) * 180 / PI
    return directions.filter { it.angle != null }.minByOrNull { direction ->
        val turn = abs(angle - direction.angle!!) % 360
        minOf(turn, 360 - turn)
    }
}

/**
 * Turns fingers into swipes. A swipe counts as soon as a finger is [threshold] away from where it came
 * down, and each finger gives one swipe until it is lifted. Fingers are independent, so the next swipe
 * may begin before the last finger has left.
 */
class SwipeTracker(private val threshold: Float, private val directions: List<Direction>) {
    private class Finger(val x: Float, val y: Float, var used: Boolean = false)

    private val fingers = HashMap<Long, Finger>()

    fun down(id: Long, x: Float, y: Float) {
        fingers[id] = Finger(x, y)
    }

    /** The swipe that this movement completes, if any. */
    fun move(id: Long, x: Float, y: Float): Direction? {
        val finger = fingers[id] ?: return null
        val dx = x - finger.x
        val dy = y - finger.y
        if (finger.used || hypot(dx, dy) < threshold) return null
        finger.used = true
        return nearestDirection(dx, dy, directions)
    }

    /** Whether this finger has already given its swipe. */
    fun isUsed(id: Long): Boolean = fingers[id]?.used == true

    fun up(id: Long) {
        fingers -= id
    }
}
