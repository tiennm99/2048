package com.miti99.twopoweleven.ui.game

import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.Modes
import com.miti99.twopoweleven.game.TileView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BoardGeometryTest {
    @Test
    fun everyBoardFitsWhateverTheRoom() {
        for (id in ModeId.entries) {
            val layout = Modes.of(id).layout
            for ((x, y) in listOf(300f to 280f, 1000f to 1500f, 1800f to 700f)) {
                val geometry = boardGeometry(layout, x, y, 400f)
                assertTrue("$id in $x x $y", geometry.width <= x + 1 && geometry.height <= y + 1)
                val half = geometry.tile / 2
                assertEquals(layout.cells.size + layout.launchCells.size, geometry.x.size)
                assertTrue("$id across", geometry.x.all { it >= half && it <= geometry.width - half })
                assertTrue("$id down", geometry.y.all { it >= half && it <= geometry.height - half })
            }
        }
    }

    @Test
    fun layersStandSideBySideOnlyWhereThatHelps() {
        val cube = Modes.of(ModeId.CUBE).layout
        assertFalse(boardGeometry(cube, 1000f, 1500f, 400f).sideBySide)
        assertTrue(boardGeometry(cube, 1500f, 900f, 400f).sideBySide)
        // On a short phone two layers stand above the third.
        val short = boardGeometry(cube, 666f, 700f, 400f)
        assertEquals(short.panels[0].y, short.panels[1].y, .01f)
        assertTrue(short.panels[2].y > short.panels[0].y + short.panels[0].height)
        assertEquals(short.width / 2, short.panels[2].x + short.panels[2].width / 2, .01f)
    }

    @Test
    fun findsTheLaneUnderAFinger() {
        val layout = Modes.of(ModeId.SHOOTER).layout
        val geometry = boardGeometry(layout, 1000f, 1700f, 400f)
        for (lane in 0 until 5) assertEquals(lane, laneAt(geometry, 5, geometry.x[lane], 100f))
        assertEquals("a little beside the board still counts", 0, laneAt(geometry, 5, -geometry.tile * .9f, 100f))
        assertEquals(4, laneAt(geometry, 5, geometry.width + geometry.tile * .9f, 100f))
        assertNull(laneAt(geometry, 5, geometry.width + geometry.tile * 1.1f, 100f))
        assertNull(laneAt(geometry, 5, 100f, geometry.height + geometry.tile))
    }

    @Test
    fun theSameNewsTwiceDiffersForScreenReaders() {
        assertNotEquals(announcement("Khối mới: 2.", 4), announcement("Khối mới: 2.", 5))
        assertEquals("nothing is said about nothing", "", announcement("", 5))
    }

    @Test
    fun readsBoardsInRowsLayersAndLanes() {
        val classic = Modes.of(ModeId.CLASSIC).layout
        val rows = boardRows(classic, listOf(TileView(1, "1,0", 2), TileView(2, "3,3", 8)))
        assertEquals(listOf(listOf(0L, 2, 0, 0), listOf(0L, 0, 0, 0), listOf(0L, 0, 0, 0), listOf(0L, 0, 0, 8)), rows.single())
        val hexagon = boardRows(Modes.of(ModeId.HEX).layout, emptyList()).single()
        assertEquals(listOf(3, 4, 5, 4, 3), hexagon.map { it.size })
        val large = boardRows(Modes.of(ModeId.HEX_LARGE).layout, emptyList()).single()
        assertEquals(listOf(4, 5, 6, 7, 6, 5, 4), large.map { it.size })
        val cube = boardRows(Modes.of(ModeId.CUBE).layout, listOf(TileView(1, "2,1,2", 4)))
        assertEquals(3, cube.size)
        assertEquals(4L, cube[2][1][2])
        val lanes = boardLanes(Modes.of(ModeId.SHOOTER).layout, listOf(TileView(1, "3,1", 2), TileView(2, "3,0", 8)))
        assertEquals(listOf(emptyList(), emptyList(), emptyList(), listOf(8L, 2L), emptyList<Long>()), lanes)
    }
}
