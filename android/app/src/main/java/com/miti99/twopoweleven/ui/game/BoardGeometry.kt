package com.miti99.twopoweleven.ui.game

import com.miti99.twopoweleven.game.BoardLayout
import com.miti99.twopoweleven.game.Panel

/** Room around the board for its frame, in tiles. */
private const val FRAME = 0.16f

/** Room above a layer for its name when the layers stand side by side, in tiles. */
private const val NAME_ROOM = 0.55f

/** Room between layers that stand next to each other, frames included. */
private const val LAYER_GAP = 0.5f

/**
 * Where everything of a board is on the screen, in pixels from the top left of its [width] x [height].
 *
 * [x] and [y] hold the centres of the cells and, after them, of the launch cells.
 */
class BoardGeometry(
    val tile: Float,
    val width: Float,
    val height: Float,
    val x: FloatArray,
    val y: FloatArray,
    val panels: List<Panel>,
    val sideBySide: Boolean,
) {
    /** Left edge of the first cell, for finding a lane. */
    val left: Float = FRAME * tile
    val frame: Float = FRAME * tile
}

/**
 * Fits a board into the room there is. Layers may be put side by side, or two above one, when that makes
 * them larger.
 */
fun boardGeometry(layout: BoardLayout, roomX: Float, roomY: Float, largestTile: Float): BoardGeometry {
    val given = fit(layout, layout.width, layout.height, layout.panels, false, roomX, roomY, largestTile)
    if (layout.panels.size < 2) return given
    val best = listOf(layout.panels.size, 2).map { perRow ->
        val panels = inRows(layout.panels, perRow)
        fit(layout, panels.maxOf { it.x + it.width }, panels.maxOf { it.y + it.height }, panels, true, roomX, roomY, largestTile)
    }.maxBy { it.tile }
    // A small gain is not worth losing the picture of layers behind each other.
    return if (best.tile > given.tile * 1.15f) best else given
}

/** Puts panels of one size in rows, each with room for its name above it. The last row is centred. */
private fun inRows(panels: List<Panel>, perRow: Int): List<Panel> {
    val (width, height) = panels.first().run { width to height }
    fun span(count: Int) = count * width + (count - 1) * LAYER_GAP
    return panels.chunked(perRow).flatMapIndexed { row, some ->
        val left = (span(perRow) - span(some.size)) / 2
        List(some.size) { Panel(left + it * (width + LAYER_GAP), NAME_ROOM + row * (height + LAYER_GAP + NAME_ROOM), width, height) }
    }
}

private fun fit(
    layout: BoardLayout,
    width: Float,
    height: Float,
    panels: List<Panel>,
    sideBySide: Boolean,
    roomX: Float,
    roomY: Float,
    largestTile: Float,
): BoardGeometry {
    val tile = minOf(roomX / (width + 2 * FRAME), roomY / (height + 2 * FRAME), largestTile).coerceAtLeast(1f)
    val places = layout.cells + layout.launchCells
    val x = FloatArray(places.size)
    val y = FloatArray(places.size)
    places.forEachIndexed { index, cell ->
        val from = layout.panels.indexOfFirst { cell.x > it.x && cell.x < it.x + it.width && cell.y > it.y && cell.y < it.y + it.height }
        val dx = if (from < 0) 0f else panels[from].x - layout.panels[from].x
        val dy = if (from < 0) 0f else panels[from].y - layout.panels[from].y
        x[index] = (cell.x + dx + FRAME) * tile
        y[index] = (cell.y + dy + FRAME) * tile
    }
    val moved = panels.map { Panel((it.x + FRAME) * tile, (it.y + FRAME) * tile, it.width * tile, it.height * tile) }
    return BoardGeometry(tile, (width + 2 * FRAME) * tile, (height + 2 * FRAME) * tile, x, y, moved, sideBySide)
}

/** The lane under a finger, null when it is off the board by more than a tile at the sides or half a tile above or below. */
fun laneAt(geometry: BoardGeometry, lanes: Int, x: Float, y: Float): Int? {
    val side = geometry.tile
    val end = geometry.tile / 2
    if (x < -side || y < -end || x > geometry.width + side || y > geometry.height + end) return null
    return ((x - geometry.left) / geometry.tile).toInt().coerceIn(0, lanes - 1)
}
