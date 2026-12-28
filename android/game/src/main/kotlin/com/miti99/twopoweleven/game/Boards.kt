package com.miti99.twopoweleven.game

import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/** Height of a hexagon that is 1 wide between its flat sides, and the distance between two rows of them. */
private val HEX_HEIGHT = 2 / sqrt(3f)
private val HEX_ROW = sqrt(3f) / 2

/** Room between two layers of the cube. */
private const val LAYER_GAP = 0.3f

/**
 * A board to slide on. Cells are known by their index in [BoardLayout.cells], whose order also decides
 * which empty cell a random draw means.
 *
 * @param places Coordinates of every cell, in the order of the cells.
 * @param steps What one step in each direction adds to the coordinates.
 */
internal class Board(val layout: BoardLayout, places: List<List<Int>>, steps: Map<Direction, List<Int>>) {
    val directions: List<Direction> = steps.keys.toList()

    /** For every direction the lines tiles slide along, each from the wall they move towards. */
    val lines: Map<Direction, List<IntArray>>

    init {
        val indexOf = places.withIndex().associate { (index, place) -> place to index }
        lines = steps.mapValues { (_, step) ->
            places.filter { place -> place.plus(step, 1) !in indexOf }.map { wall ->
                generateSequence(wall) { it.plus(step, -1) }.map { indexOf[it] }.takeWhile { it != null }
                    .map { it!! }.toList().toIntArray()
            }
        }
    }

    private fun List<Int>.plus(step: List<Int>, times: Int) = mapIndexed { axis, value -> value + times * step[axis] }
}

private val STRAIGHT = mapOf(
    Direction.LEFT to listOf(-1, 0),
    Direction.RIGHT to listOf(1, 0),
    Direction.UP to listOf(0, -1),
    Direction.DOWN to listOf(0, 1),
)

/** Cells 'x,y' row by row. */
internal fun squareBoard(size: Int): Board {
    val places = List(size * size) { listOf(it % size, it / size) }
    val cells = places.map { (x, y) -> Cell("$x,$y", x + 0.5f, y + 0.5f) }
    return Board(BoardLayout(size.toFloat(), size.toFloat(), CellShape.SQUARE, cells), places, STRAIGHT)
}

/** Cells 'q,r' in axial coordinates, row by row, the centre at '0,0'. q grows to the right, r down and to the right. */
internal fun hexagonBoard(side: Int): Board {
    val places = (1 - side until side).flatMap { r ->
        (max(1 - side, 1 - side - r)..min(side - 1, side - 1 - r)).map { q -> listOf(q, r) }
    }
    val cells = places.map { (q, r) ->
        Cell("$q,$r", q + r / 2f + side - 0.5f, (r + side - 1) * HEX_ROW + HEX_HEIGHT / 2)
    }
    val steps = mapOf(
        Direction.LEFT to listOf(-1, 0),
        Direction.RIGHT to listOf(1, 0),
        Direction.UP_LEFT to listOf(0, -1),
        Direction.UP_RIGHT to listOf(1, -1),
        Direction.DOWN_LEFT to listOf(-1, 1),
        Direction.DOWN_RIGHT to listOf(0, 1),
    )
    val rows = 2 * side - 1
    return Board(BoardLayout(rows.toFloat(), (rows - 1) * HEX_ROW + HEX_HEIGHT, CellShape.HEX, cells), places, steps)
}

/** Cells 'x,y,z', layer by layer from the front. Each layer is drawn below the one before and a tile further right. */
internal fun cubeBoard(size: Int): Board {
    val panels = List(size) { z ->
        Panel(z.toFloat(), z * (size + LAYER_GAP), size.toFloat(), size.toFloat())
    }
    val places = List(size * size * size) { listOf(it % size, it / size % size, it / (size * size)) }
    val cells = places.map { (x, y, z) -> Cell("$x,$y,$z", panels[z].x + x + 0.5f, panels[z].y + y + 0.5f) }
    val steps = STRAIGHT.mapValues { (_, step) -> step + 0 } +
        mapOf(Direction.FRONT to listOf(0, 0, -1), Direction.BACK to listOf(0, 0, 1))
    val last = panels.last()
    val layout = BoardLayout(last.x + last.width, last.y + last.height, CellShape.SQUARE, cells, panels)
    return Board(layout, places, steps)
}
