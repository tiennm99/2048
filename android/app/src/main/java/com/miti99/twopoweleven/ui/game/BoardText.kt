package com.miti99.twopoweleven.ui.game

import com.miti99.twopoweleven.game.BoardLayout
import com.miti99.twopoweleven.game.TileView

/** Rows of one part of a board from top to bottom; a cell without a tile is 0. */
fun boardRows(layout: BoardLayout, tiles: List<TileView>): List<List<List<Long>>> {
    val values = tiles.associate { it.cell to it.value }
    val parts = if (layout.panels.isEmpty()) {
        listOf(layout.cells)
    } else {
        layout.panels.map { panel ->
            layout.cells.filter { it.x > panel.x && it.x < panel.x + panel.width && it.y > panel.y && it.y < panel.y + panel.height }
        }
    }
    return parts.map { cells -> cells.groupBy { it.y }.toSortedMap().values.map { row -> row.map { values[it.id] ?: 0 } } }
}

/** Lanes of the shooter from left to right, each from the top. */
fun boardLanes(layout: BoardLayout, tiles: List<TileView>): List<List<Long>> {
    val values = tiles.associate { it.cell to it.value }
    return layout.cells.groupBy { it.x }.toSortedMap().values.map { lane -> lane.sortedBy { it.y }.mapNotNull { values[it.id] } }
}

/**
 * What is said about a move. Screen readers only speak up when a text changes, so of two equal ones in a row
 * one ends in a character that is neither seen nor heard.
 */
fun announcement(text: String, moveId: Int): String = if (text.isEmpty() || moveId % 2 == 0) text else text + '\u200B'
