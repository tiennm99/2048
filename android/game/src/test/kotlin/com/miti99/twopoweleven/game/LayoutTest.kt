package com.miti99.twopoweleven.game

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.sqrt

class LayoutTest {
    @Test
    fun everyCellLiesInsideTheBoardAndOverlapsNoOther() {
        for (id in ModeId.entries) {
            val layout = Modes.of(id).layout
            val places = layout.cells + layout.launchCells
            assertEquals(id.key, places.size, places.map { it.id }.toSet().size)
            val high = if (layout.shape == CellShape.HEX) 2 / sqrt(3f) else 1f
            for (cell in places) {
                assertTrue("$id $cell", cell.x >= 0.499f && cell.x <= layout.width - 0.499f)
                assertTrue("$id $cell", cell.y >= high / 2 - 0.001f && cell.y <= layout.height - high / 2 + 0.001f)
                for (other in places) {
                    if (other == cell) continue
                    val apart = if (layout.shape == CellShape.HEX) hypot(cell.x - other.x, cell.y - other.y)
                    else maxOf(abs(cell.x - other.x), abs(cell.y - other.y))
                    assertTrue("$id $cell $other", apart > 0.999f)
                }
            }
        }
    }

    @Test
    fun boardsHaveTheirSizes() {
        val counts = ModeId.entries.associateWith { Modes.of(it).layout.cells.size }
        assertEquals(
            mapOf(
                ModeId.CLASSIC to 16, ModeId.SMALL to 9, ModeId.MEDIUM to 25, ModeId.LARGE to 36, ModeId.HUGE to 64,
                ModeId.RUSH to 16, ModeId.HEX to 19, ModeId.HEX_LARGE to 37, ModeId.CUBE to 27, ModeId.SHOOTER to 35,
            ),
            counts,
        )
        val hex = Modes.of(ModeId.HEX).layout
        assertEquals(5f, hex.width, 0.001f)
        assertEquals(4.6188f, hex.height, 0.001f)
        assertEquals(Cell("0,0", 2.5f, hex.height / 2), hex.cells[9].copy(y = hex.height / 2))
        assertEquals(hex.height / 2, hex.cells[9].y, 0.001f)
    }

    @Test
    fun theLayersOfTheCubeRunDownAndToTheRight() {
        val layout = Modes.of(ModeId.CUBE).layout
        assertEquals(3, layout.panels.size)
        assertEquals(9.6f, layout.height, 0.001f)
        for ((z, panel) in layout.panels.withIndex()) {
            assertEquals(z.toFloat(), panel.x, 0.001f)
            assertEquals(z * 3.3f, panel.y, 0.001f)
            val cells = layout.cells.filter { it.id.endsWith(",$z") }
            assertEquals(9, cells.size)
            assertTrue(cells.all { it.x > panel.x && it.x < panel.x + 3 && it.y > panel.y && it.y < panel.y + 3 })
        }
    }

    @Test
    fun aLaunchCellLiesUnderEachLane() {
        val layout = Modes.of(ModeId.SHOOTER).layout
        assertEquals(List(5) { "launch,$it" }, layout.launchCells.map { it.id })
        assertEquals(List(5) { it + 0.5f }, layout.launchCells.map { it.x })
        assertTrue(layout.launchCells.all { abs(it.y - 7.85f) < 0.001f })
        assertEquals(8.35f, layout.height, 0.001f)
    }
}
