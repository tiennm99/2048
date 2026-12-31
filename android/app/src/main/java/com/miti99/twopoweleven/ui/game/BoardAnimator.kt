package com.miti99.twopoweleven.ui.game

import android.graphics.Canvas
import android.graphics.Paint
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.core.graphics.withTranslation
import com.miti99.twopoweleven.game.BoardLayout
import com.miti99.twopoweleven.game.Direction
import com.miti99.twopoweleven.game.Frame
import com.miti99.twopoweleven.game.Gain
import com.miti99.twopoweleven.game.Status
import com.miti99.twopoweleven.game.TileView
import com.miti99.twopoweleven.play.groupDigits
import com.miti99.twopoweleven.ui.common.TileSet
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.sin
import kotlinx.coroutines.channels.Channel

private const val SLIDE_MILLIS = 100f

/** From the moment tiles arrive: results pop and new tiles grow. */
private const val LAND_MILLIS = 130f
private const val GAIN_MILLIS = 700f
private const val NUDGE_MILLIS = 180f
private const val POP = 0.16f
private const val NOT_BEGUN = Long.MIN_VALUE

/** What a tile does in a scene. */
private const val STAY = 0
private const val POPS = 1
private const val APPEARS = 2

/** Slides into the tile that takes it in. */
private const val ABSORBED = 3

/** Leaves the board where it is. */
private const val LEAVES = 4

/** One frame of a turn, ready to draw: plain arrays, so that drawing it creates nothing. */
private class Scene(
    val from: IntArray,
    val to: IntArray,
    val before: LongArray,
    val after: LongArray,
    val kind: IntArray,
    val moveMillis: Float,
    val landMillis: Float,
    val gains: List<Gain>,
    val chain: Int,
) {
    val size get() = from.size
    val millis get() = moveMillis + landMillis
}

/**
 * Plays turns on a board. The rules decide a turn at once; this only shows how it came about, so a new
 * turn may cut in at any time. All times are read while drawing, never in composition.
 *
 * Everything is used on the main thread.
 *
 * @param onLand Called when the tiles of a frame arrive, with its gains and its place in a chain of merges.
 */
class BoardAnimator(layout: BoardLayout, private val onLand: (gains: List<Gain>, chain: Int) -> Unit) {
    private val cellCount = layout.cells.size
    private val lanes = layout.launchCells.size
    private val places = layout.cells + layout.launchCells
    private val indexOf = places.withIndex().associate { (index, cell) -> cell.id to index }

    /** Changes on every animation frame; reading it while drawing is what redraws the board. */
    private var redraw by mutableIntStateOf(0)

    /** Whether every turn so far has been shown to the end. */
    var settled by mutableStateOf(true)
        private set

    var reducedMotion = false

    /** The board that is or will be reached, by tile key. */
    private var cells = HashMap<Long, Int>()
    private var values = HashMap<Long, Long>()

    private var scene: Scene? = null
    private val upcoming = ArrayDeque<Scene>()
    private var sceneStart = NOT_BEGUN
    private var landed = true
    private var clock = 0L

    private val gainCell = IntArray(GAINS)
    private val gainText = arrayOfNulls<String>(GAINS)
    private val gainStart = LongArray(GAINS) { NOT_BEGUN }
    private var nextGain = 0
    private var gainsUntil = NOT_BEGUN

    private var nudgeX = 0f
    private var nudgeY = 0f

    /** Towards the front layer below 0, towards the back above. Where that is depends on how the layers lie. */
    private var nudgeDepth = 0f
    private var nudgeStart = 0L
    private var nudging = false

    /** The block about to be shot. [launchX] is its place in lanes and follows [launchLane]. */
    private var launchKey: Long? = null
    private var launchValue = 0L
    private var launchLane = lanes / 2
    private var launchX = launchLane.toFloat()
    private var launchStart = NOT_BEGUN
    private var aim = -1
    private var aimOpen = false
    private var aimRow = 0

    private val wake = Channel<Unit>(Channel.CONFLATED)
    private val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)

    /** Shows another board. A [fresh] one lets its tiles appear, any other is simply there. */
    fun show(tiles: List<TileView>, status: Status, fresh: Boolean) {
        upcoming.clear()
        cells = HashMap()
        values = HashMap()
        gainStart.fill(NOT_BEGUN)
        aim = -1
        if (fresh) {
            begin(sceneOf(Frame(tiles), 0))
        } else {
            scene = null
            remember(tiles)
        }
        setLauncher(status)
        launchStart = if (fresh) NOT_BEGUN else 0L
        changed()
    }

    /** Plays a turn from where the board is. What is still moving arrives at once. */
    fun play(frames: List<Frame>, status: Status, lane: Int? = null) {
        finish()
        val shot = launchKey
        if (lane != null && shot != null) {
            launchLane = lane
            launchX = lane.toFloat()
            cells[shot] = cellCount + lane
            values[shot] = launchValue
        }
        var chain = 0
        for (frame in joined(frames)) {
            val next = sceneOf(frame, chain)
            if (frame.gains.isNotEmpty()) chain += 1
            if (scene == null) begin(next) else upcoming += next
        }
        setLauncher(status)
        aim = -1
        changed()
    }

    /** A small push against the wall, for a slide that moves nothing. */
    fun nudge(direction: Direction?) {
        if (reducedMotion) return
        nudgeDepth = when (direction) {
            Direction.FRONT -> -1f
            Direction.BACK -> 1f
            else -> 0f
        }
        nudgeX = when (direction) {
            Direction.LEFT -> -1f
            Direction.RIGHT, null -> 1f
            Direction.UP_LEFT, Direction.DOWN_LEFT -> -.5f
            Direction.UP_RIGHT, Direction.DOWN_RIGHT -> .5f
            else -> 0f
        }
        nudgeY = when (direction) {
            Direction.UP, Direction.UP_LEFT, Direction.UP_RIGHT -> -1f
            Direction.DOWN, Direction.DOWN_LEFT, Direction.DOWN_RIGHT -> 1f
            else -> 0f
        }
        nudgeStart = NOT_BEGUN
        nudging = true
        changed()
    }

    /** Points at a lane; null puts the aim away. */
    fun aim(lane: Int?, open: Boolean) {
        if (lane == null) {
            if (aim < 0) return
            aim = -1
        } else {
            if (aim == lane && aimOpen == open) return
            aim = lane
            aimOpen = open
            launchLane = lane
            aimRow = cells.values.count { it < cellCount && it % lanes == lane }
        }
        changed()
    }

    /** Runs the animation frames. Sleeps while nothing moves. */
    suspend fun run() {
        while (true) {
            wake.receive()
            while (isBusy()) withFrameNanos(::advance)
        }
    }

    private fun changed() {
        settled = scene == null && upcoming.isEmpty()
        redraw += 1
        wake.trySend(Unit)
    }

    private fun isBusy() = scene != null || nudging || clock < gainsUntil ||
        (lanes > 0 && (launchStart == NOT_BEGUN || clock - launchStart < millis(LAND_MILLIS) || abs(launchX - launchLane) > .005f))

    private fun advance(now: Long) {
        val passed = if (now - clock in 0..millis(100f)) now - clock else 0L
        clock = now
        if (nudging) {
            if (nudgeStart == NOT_BEGUN) nudgeStart = now
            if (now - nudgeStart >= millis(NUDGE_MILLIS)) nudging = false
        }
        if (lanes > 0) {
            if (launchStart == NOT_BEGUN) launchStart = now
            val follow = 1 - exp(-passed / millis(28f).toFloat())
            launchX += (launchLane - launchX) * follow
            if (reducedMotion || abs(launchX - launchLane) < .005f) launchX = launchLane.toFloat()
        }
        while (true) {
            val current = scene ?: break
            if (sceneStart == NOT_BEGUN) sceneStart = now
            val time = (now - sceneStart) / 1e6f
            if (time >= current.moveMillis) land(current, now)
            if (time < current.millis) break
            val next = upcoming.removeFirstOrNull()
            sceneStart += millis(current.millis)
            scene = next
            landed = false
        }
        settled = scene == null
        redraw += 1
    }

    private fun begin(next: Scene) {
        scene = next
        sceneStart = NOT_BEGUN
        landed = false
    }

    private fun land(current: Scene, now: Long) {
        if (landed) return
        landed = true
        if (!reducedMotion) {
            for (gain in current.gains) {
                clearGainsAround(indexOf.getValue(gain.cell), now)
                gainCell[nextGain] = indexOf.getValue(gain.cell)
                gainText[nextGain] = "+" + groupDigits(gain.points)
                gainStart[nextGain] = now
                nextGain = (nextGain + 1) % GAINS
                gainsUntil = now + millis(GAIN_MILLIS)
            }
        }
        onLand(current.gains, current.chain)
    }

    /** Takes away older gains that would be written over by a new one, as in a chain of merges. */
    private fun clearGainsAround(cell: Int, now: Long) {
        val here = places[cell]
        for (index in 0 until GAINS) {
            if (gainStart[index] == NOT_BEGUN || gainStart[index] == now) continue
            val there = places[gainCell[index]]
            if (abs(there.x - here.x) < 1.1f && abs(there.y - here.y) < 1.1f) gainStart[index] = NOT_BEGUN
        }
    }

    /** Lets everything arrive. Of what is cut short, only the tiles on their way still count as landed. */
    private fun finish() {
        scene?.let { land(it, clock) }
        scene = null
        upcoming.clear()
    }

    private fun setLauncher(status: Status) {
        if (status.currentKey != launchKey) launchStart = NOT_BEGUN
        launchKey = status.currentKey
        launchValue = status.current ?: 0
    }

    private fun remember(tiles: List<TileView>) {
        cells = tiles.associateTo(HashMap()) { it.key to indexOf.getValue(it.cell) }
        values = tiles.associateTo(HashMap()) { it.key to it.value }
    }

    /** New tiles need not wait for the merges before them, so a frame that only adds some joins the last one. */
    private fun joined(frames: List<Frame>): List<Frame> {
        val result = ArrayList<Frame>(frames.size)
        for (frame in frames) {
            val last = result.lastOrNull()
            val after = frame.tiles.associateBy { it.key }
            if (last != null && frame.gone.isEmpty() && frame.gains.isEmpty() && last.tiles.all { after[it.key] == it }) {
                result[result.lastIndex] = Frame(frame.tiles, last.gone, last.gains)
            } else {
                result += frame
            }
        }
        return result
    }

    /** Turns a frame into arrays, in the order of drawing: what goes away lies below, results lie on top. */
    private fun sceneOf(frame: Frame, chain: Int): Scene {
        val gone = frame.gone.filter { it.key in cells }
        val results = frame.tiles.filterTo(HashSet()) { tile -> values[tile.key].let { it != null && it != tile.value } }
        val tiles = frame.tiles.filterNot { it in results } + results
        val taken = results.mapTo(HashSet()) { it.cell }
        val size = gone.size + tiles.size
        val from = IntArray(size)
        val to = IntArray(size)
        val before = LongArray(size)
        val after = LongArray(size)
        val kind = IntArray(size)
        var moves = false
        var lands = false
        gone.forEachIndexed { index, tile ->
            from[index] = cells.getValue(tile.key)
            to[index] = indexOf.getValue(tile.cell)
            before[index] = values.getValue(tile.key)
            after[index] = before[index]
            kind[index] = if (tile.cell in taken) ABSORBED else LEAVES
            moves = true
        }
        tiles.forEachIndexed { position, tile ->
            val index = gone.size + position
            to[index] = indexOf.getValue(tile.cell)
            from[index] = cells[tile.key] ?: to[index]
            before[index] = values[tile.key] ?: tile.value
            after[index] = tile.value
            kind[index] = when {
                tile.key !in cells -> APPEARS
                tile in results -> POPS
                else -> STAY
            }
            if (from[index] != to[index]) moves = true
            if (kind[index] != STAY) lands = true
        }
        remember(frame.tiles)
        return Scene(
            from, to, before, after, kind,
            moveMillis = if (moves && !reducedMotion) SLIDE_MILLIS else 0f,
            landMillis = if (lands) LAND_MILLIS else 0f,
            gains = frame.gains,
            chain = chain,
        )
    }

    /** Where the whole board is pushed to at the moment, along x. Read it while drawing. */
    fun shiftX(geometry: BoardGeometry): Float =
        shift() * geometry.tile * (nudgeX + nudgeDepth * if (geometry.sideBySide) 1f else .5f)

    fun shiftY(geometry: BoardGeometry): Float =
        shift() * geometry.tile * (nudgeY + if (geometry.sideBySide) 0f else nudgeDepth)

    private fun shift(): Float {
        redraw
        if (!nudging || nudgeStart == NOT_BEGUN) return 0f
        return .07f * sin((clock - nudgeStart) / 1e6f / NUDGE_MILLIS * PI.toFloat())
    }

    /** Draws tiles, aim and gains. [glow] marks an open lane, [stop] a closed one. */
    fun draw(canvas: Canvas, geometry: BoardGeometry, tiles: TileSet, gainPaint: Paint, glow: Paint, stop: Paint) {
        redraw
        if (aim >= 0 && aimOpen) drawAim(canvas, geometry, tiles, glow)
        val current = scene
        if (current == null) {
            drawAtRest(canvas, geometry, tiles)
        } else {
            drawScene(canvas, geometry, tiles, current)
        }
        // A closed lane is full of tiles, so its mark lies on top of them.
        if (aim >= 0 && !aimOpen) drawLane(canvas, geometry, stop)
        if (lanes > 0) drawLauncher(canvas, geometry, tiles)
        if (clock < gainsUntil) drawGains(canvas, geometry, gainPaint)
    }

    private var resting = emptyArray<Map.Entry<Long, Int>>()
    private var restingOf: Map<Long, Int>? = null

    private fun drawAtRest(canvas: Canvas, geometry: BoardGeometry, tiles: TileSet) {
        if (restingOf !== cells) {
            restingOf = cells
            resting = cells.entries.toTypedArray()
        }
        for (entry in resting) {
            val cell = entry.value
            drawTile(canvas, tiles, values.getValue(entry.key), geometry.x[cell], geometry.y[cell], 1f, 1f)
        }
    }

    private fun drawScene(canvas: Canvas, geometry: BoardGeometry, tiles: TileSet, current: Scene) {
        val time = if (sceneStart == NOT_BEGUN) 0f else (clock - sceneStart) / 1e6f
        val moved = if (current.moveMillis == 0f) 1f else easeOut((time / current.moveMillis).coerceIn(0f, 1f))
        val arrived = time >= current.moveMillis
        val landing = if (current.landMillis == 0f) 1f else ((time - current.moveMillis) / current.landMillis).coerceIn(0f, 1f)
        for (index in 0 until current.size) {
            val from = current.from[index]
            val to = current.to[index]
            val x = geometry.x[from] + (geometry.x[to] - geometry.x[from]) * moved
            val y = geometry.y[from] + (geometry.y[to] - geometry.y[from]) * moved
            when (current.kind[index]) {
                STAY -> drawTile(canvas, tiles, current.after[index], x, y, 1f, 1f)
                POPS -> {
                    val scale = if (arrived && !reducedMotion) 1 + POP * sin(landing * PI.toFloat()) else 1f
                    drawTile(canvas, tiles, if (arrived) current.after[index] else current.before[index], x, y, scale, 1f)
                }
                APPEARS -> if (arrived) {
                    if (reducedMotion) drawTile(canvas, tiles, current.after[index], x, y, 1f, landing)
                    else drawTile(canvas, tiles, current.after[index], x, y, .2f + .8f * overshoot(landing), minOf(1f, landing * 3))
                }
                ABSORBED -> if (!arrived) drawTile(canvas, tiles, current.before[index], x, y, 1f, 1f)
                LEAVES -> if (!arrived) drawTile(canvas, tiles, current.before[index], x, y, 1 - moved, 1 - moved)
            }
        }
    }

    private fun drawAim(canvas: Canvas, geometry: BoardGeometry, tiles: TileSet, glow: Paint) {
        drawLane(canvas, geometry, glow)
        if (aimRow * lanes + aim < cellCount) {
            drawTile(canvas, tiles, launchValue, geometry.x[cellCount + aim], geometry.y[aimRow * lanes + aim], 1f, .4f)
        }
    }

    private fun drawLane(canvas: Canvas, geometry: BoardGeometry, paint: Paint) {
        val x = geometry.x[cellCount + aim]
        val half = geometry.tile / 2
        val radius = geometry.tile * .2f
        canvas.drawRoundRect(x - half, geometry.frame, x + half, geometry.y[cellCount - 1] + half, radius, radius, paint)
    }

    private fun drawLauncher(canvas: Canvas, geometry: BoardGeometry, tiles: TileSet) {
        if (launchKey == null) return
        val first = geometry.x[cellCount]
        val x = first + launchX * geometry.tile
        val time = if (launchStart == NOT_BEGUN) 0f else ((clock - launchStart) / 1e6f / LAND_MILLIS).coerceIn(0f, 1f)
        val scale = if (reducedMotion) 1f else .2f + .8f * overshoot(time)
        drawTile(canvas, tiles, launchValue, x, geometry.y[cellCount], scale, minOf(1f, time * 3))
    }

    private fun drawGains(canvas: Canvas, geometry: BoardGeometry, gainPaint: Paint) {
        for (index in 0 until GAINS) {
            val start = gainStart[index]
            if (start == NOT_BEGUN) continue
            val time = (clock - start) / 1e6f / GAIN_MILLIS
            if (time >= 1f) {
                gainStart[index] = NOT_BEGUN
                continue
            }
            val cell = gainCell[index]
            gainPaint.alpha = (255 * minOf(1f, (1 - time) * 2)).toInt()
            // Starts above the number on the tile and may rise out of the board.
            val y = geometry.y[cell] - geometry.tile * (.34f + .36f * easeOut(time))
            canvas.drawText(gainText[index]!!, geometry.x[cell], maxOf(y, 0f), gainPaint)
        }
    }

    private fun drawTile(canvas: Canvas, tiles: TileSet, value: Long, x: Float, y: Float, scale: Float, alpha: Float) {
        val bitmap = tiles.tile(value)
        val left = -tiles.width / 2f
        val top = -tiles.height / 2f
        paint.alpha = (alpha * 255).toInt()
        if (scale == 1f) {
            canvas.drawBitmap(bitmap, x + left, y + top, paint)
        } else {
            canvas.withTranslation(x, y) {
                scale(scale, scale)
                drawBitmap(bitmap, left, top, paint)
            }
        }
    }

    private companion object {
        /** As many as one slide can make on the largest board. More at once push out the oldest. */
        const val GAINS = 32

        fun millis(value: Float): Long = (value * 1_000_000).toLong()

        fun easeOut(time: Float): Float {
            val left = 1 - time
            return 1 - left * left * left
        }

        /** Runs a little past the end and comes back. */
        fun overshoot(time: Float): Float {
            val left = time - 1
            return 1 + left * left * (2.7f * left + 1.7f)
        }
    }
}
