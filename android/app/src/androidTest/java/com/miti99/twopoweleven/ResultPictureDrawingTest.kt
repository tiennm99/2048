package com.miti99.twopoweleven

import android.graphics.Bitmap
import android.graphics.Color
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.miti99.twopoweleven.game.GameMode
import com.miti99.twopoweleven.game.GameState
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.Modes
import com.miti99.twopoweleven.play.GameUi
import com.miti99.twopoweleven.ui.game.PICTURE_HEIGHT
import com.miti99.twopoweleven.ui.game.PICTURE_WIDTH
import com.miti99.twopoweleven.ui.game.drawResult
import com.miti99.twopoweleven.ui.game.placeBoard
import java.io.File
import kotlin.math.abs
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import org.junit.runner.RunWith

/** Draws the shared picture of every mode. The pictures stay in the cache folder of the app, under `look`, to be looked at. */
@RunWith(AndroidJUnit4::class)
class ResultPictureDrawingTest {
    private val app = InstrumentationRegistry.getInstrumentation().targetContext.applicationContext as GameApplication

    private fun played(mode: GameMode): GameState {
        var state = mode.newGame(7)
        repeat(60) { turn ->
            val actions = mode.legalActions(state)
            if (actions.isNotEmpty()) state = mode.play(state, actions[turn % actions.size])!!.state
        }
        return state
    }

    private fun ui(mode: GameMode, state: GameState, day: Long? = null, score: Long = state.score) =
        GameUi(ready = true, tiles = mode.tiles(state), status = mode.status(state), score = score, day = day)

    private fun draw(mode: GameMode, ui: GameUi, name: String): Bitmap {
        val picture = runBlocking { drawResult(app, app.pictures, mode, ui) }
        val file = File(app.cacheDir, "look/$name.png").apply { parentFile!!.mkdirs() }
        file.outputStream().use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
        return picture
    }

    /** Tiles of one value look alike and those of two values do not, which a wrong number would break. */
    @Test
    fun everyTileShowsItsOwnValue() {
        for (id in ModeId.entries) {
            val mode = Modes.of(id)
            val state = played(mode)
            val picture = draw(mode, ui(mode, state), id.key)
            val board = placeBoard(mode.layout)
            val cells = mode.layout.cells.withIndex().associate { (index, cell) -> cell.id to index }
            val colours = mode.tiles(state).map { tile ->
                val index = cells.getValue(tile.cell)
                val x = (board.left + board.geometry.x[index] - board.geometry.tile * .4f).toInt()
                tile.value to picture.getPixel(x, (board.top + board.geometry.y[index]).toInt())
            }
            assertTrue("$id has several values", colours.distinctBy { it.first }.size > 2)
            for ((value, colour) in colours) for ((other, second) in colours) {
                assertEquals("$id: $value beside $other", value == other, difference(colour, second) <= SAME_COLOUR)
            }
        }
    }

    private fun difference(one: Int, two: Int): Int =
        maxOf(abs(Color.red(one) - Color.red(two)), abs(Color.green(one) - Color.green(two)), abs(Color.blue(one) - Color.blue(two)))

    @Test
    fun theModeAndTheAppAreNamed() {
        val mode = Modes.of(ModeId.CLASSIC)
        val ui = ui(mode, played(mode))
        val picture = draw(mode, ui, "named")
        // Both have the same board, so only the name can differ.
        val other = draw(Modes.of(ModeId.RUSH), ui, "named-rush")
        val differing = (0 until PICTURE_HEIGHT).flatMap { y -> WORDS.filter { x -> picture.getPixel(x, y) != other.getPixel(x, y) }.map { y } }
        assertTrue("the mode is named", differing.isNotEmpty())
        assertTrue("only the name differs", differing.all { it in 253..389 })
        fun white(rows: IntRange) = rows.sumOf { y -> (310..770).count { x -> difference(picture.getPixel(x, y), Color.WHITE) < 40 } }
        assertTrue("the logo has its digits", white(20..150) > 500)
        assertTrue("the second line of the name is there", white(180..230) > 500)
    }

    @Test
    fun everyModeHasItsTilesInThePicture() {
        for (id in ModeId.entries) {
            val mode = Modes.of(id)
            val state = played(mode)
            val picture = draw(mode, ui(mode, state), id.key)
            val empty = draw(mode, ui(mode, state).copy(tiles = emptyList()), "empty")
            assertEquals(PICTURE_WIDTH to PICTURE_HEIGHT, picture.width to picture.height)
            val board = placeBoard(mode.layout)
            val taken = mode.tiles(state).mapTo(HashSet()) { it.cell }
            mode.layout.cells.forEachIndexed { index, cell ->
                // Left of the number, on the even part of the face.
                val x = (board.left + board.geometry.x[index] - board.geometry.tile * .4f).toInt()
                val y = (board.top + board.geometry.y[index]).toInt()
                if (cell.id in taken) assertNotEquals("$id ${cell.id}", empty.getPixel(x, y), picture.getPixel(x, y))
                else assertEquals("$id ${cell.id}", empty.getPixel(x, y), picture.getPixel(x, y))
            }
        }
    }

    /** Only the words may differ from the picture of an ordinary game, so what differs tells how far they reach. */
    @Test
    fun aChallengeAndAHugeScoreFit() {
        for (id in listOf(ModeId.CUBE, ModeId.HEX)) {
            val mode = Modes.of(id)
            val state = played(mode)
            val plain = draw(mode, ui(mode, state, score = 0), "empty")
            val daily = draw(mode, ui(mode, state, day = 20_818, score = 123_456_789), "daily-${id.key}")
            var words = 0
            var digits = 0
            for (y in 0 until PICTURE_HEIGHT) for (x in 0 until PICTURE_WIDTH) {
                if (plain.getPixel(x, y) == daily.getPixel(x, y)) continue
                assertTrue("$id: $x, $y is outside the rows of words", y in 253..389)
                if (x in WORDS) words++ else if (x in SCORE) digits++ else fail("$id: $x, $y is outside the words and the score")
            }
            assertTrue("$id: the challenge is named", words > 0)
            assertTrue("$id: the score is shown", digits > 0)
        }
    }

    private companion object {
        /** The most by which a place between two pixels changes a colour. */
        const val SAME_COLOUR = 8

        /** From the margin to the gap before the panel with the score. */
        val WORDS = 44..630

        /** Inside the rim of that panel. */
        val SCORE = 660..1024
    }
}
