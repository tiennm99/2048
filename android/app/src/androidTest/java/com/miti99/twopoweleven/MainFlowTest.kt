package com.miti99.twopoweleven

import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.TouchInjectionScope
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeDown
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.test.swipeRight
import androidx.compose.ui.test.swipeUp
import androidx.test.core.app.ActivityScenario
import androidx.test.espresso.Espresso
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.miti99.twopoweleven.game.ModeId
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class MainFlowTest {
    @get:Rule
    val compose = createEmptyComposeRule()

    private val app = InstrumentationRegistry.getInstrumentation().targetContext.applicationContext as GameApplication
    private lateinit var activity: ActivityScenario<MainActivity>

    @Before
    fun startWithoutData() {
        runBlocking {
            app.games.clear()
            app.games.flush()
        }
        activity = ActivityScenario.launch(MainActivity::class.java)
    }

    @After
    fun close() = activity.close()

    private fun openMode(mode: ModeId, rules: Boolean = true) {
        compose.onNodeWithTag("mode-${mode.key}").performScrollTo().performClick()
        if (rules) {
            compose.waitUntil(5_000) { count("Vào chơi") == 1 }
            compose.onNodeWithText("Vào chơi").performClick()
        }
        compose.waitForIdle()
        compose.onNodeWithTag("board").assertIsDisplayed()
    }

    private fun count(text: String): Int = compose.onAllNodes(hasText(text)).fetchSemanticsNodes().size

    private fun board(): String = compose.onNodeWithTag("board").fetchSemanticsNode()
        .config.getOrNull(SemanticsProperties.ContentDescription)!!.single()

    /** At least one of the four ways is open on a new board. */
    private fun swipeAround() {
        val board = compose.onNodeWithTag("board")
        board.performTouchInput { swipeLeft() }
        board.performTouchInput { swipeUp() }
        board.performTouchInput { swipeRight() }
        board.performTouchInput { swipeDown() }
        compose.waitForIdle()
    }

    @Test
    fun aSwipeChangesTheBoard() {
        openMode(ModeId.CLASSIC)
        val before = board()
        swipeAround()
        assertNotEquals(before, board())
    }

    @Test
    fun rulesOpenByThemselvesOnlyOnce() {
        openMode(ModeId.CUBE)
        compose.onNodeWithContentDescription("Về màn hình chính").performClick()
        compose.waitForIdle()
        openMode(ModeId.CUBE, rules = false)
        compose.onNodeWithText("Vào chơi").assertDoesNotExist()
        compose.onNodeWithContentDescription("Cách chơi").performClick()
        compose.onNodeWithText("Đẩy xuyên lớp").assertExists()
        Espresso.pressBack()
        compose.waitForIdle()
        compose.onNodeWithText("Đẩy xuyên lớp").assertDoesNotExist()
        compose.onNodeWithTag("board").assertIsDisplayed()
    }

    @Test
    fun theGameGoesOnAfterRecreationAndFromHome() {
        openMode(ModeId.LARGE)
        swipeAround()
        val board = board()
        activity.recreate()
        compose.waitForIdle()
        assertEquals(board, board())
        Espresso.pressBack()
        compose.waitUntil(5_000) { count("Chơi tiếp") == 1 }
        compose.onNodeWithTag("continue").performClick()
        compose.waitForIdle()
        assertEquals(board, board())
    }

    @Test
    fun askedBeforeAGameIsThrownAway() {
        openMode(ModeId.CLASSIC)
        swipeAround()
        val board = board()
        compose.onNodeWithContentDescription("Ván mới").performClick()
        compose.onNodeWithText("Bỏ ván đang chơi?").assertIsDisplayed()
        compose.onNodeWithText("Chơi tiếp").performClick()
        compose.waitForIdle()
        assertEquals(board, board())
        compose.onNodeWithContentDescription("Ván mới").performClick()
        compose.onNodeWithText("Bắt đầu ván mới").performClick()
        compose.waitForIdle()
        compose.onNode(hasContentDescription("Điểm 0")).assertExists()
    }

    @Test
    fun undoBringsTheBoardBack() {
        openMode(ModeId.CLASSIC)
        val before = board()
        compose.onNodeWithContentDescription("Hoàn tác").assertIsNotEnabled()
        for (swipe in listOf<TouchInjectionScope.() -> Unit>({ swipeLeft() }, { swipeUp() }, { swipeRight() }, { swipeDown() })) {
            if (board() == before) compose.onNodeWithTag("board").performTouchInput(swipe)
            compose.waitForIdle()
        }
        val after = board()
        assertNotEquals(before, after)
        compose.onNodeWithContentDescription("Hoàn tác").performClick()
        compose.waitForIdle()
        assertEquals(before, board())
        compose.onNodeWithContentDescription("Hoàn tác").assertIsNotEnabled()
    }

    /** Puts a game on the disk that one slide to the left ends: it fills the last cell with a tile that fits nowhere. */
    private fun saveOneSlideFromTheEnd(history: List<String> = emptyList()) {
        val rows = listOf(listOf(0, 8, 16, 32), listOf(16, 32, 64, 128), listOf(32, 64, 128, 256), listOf(64, 128, 256, 512))
        val tiles = rows.flatMapIndexed { y, row ->
            row.mapIndexedNotNull { x, value -> if (value == 0) null else """{"key":${y * 4 + x},"cell":"$x,$y","value":$value}""" }
        }
        app.games.save(ModeId.CLASSIC, playing = true, score = 100, bestBefore = 100, best = 100, history = { history }) {
            """{"mode":"classic-4x4","score":100,"rng":1,"nextId":16,"won":false,"over":false,"moves":9,"tiles":[${tiles.joinToString(",")}]}"""
        }
        app.games.markRulesSeen(ModeId.CLASSIC)
    }

    @Test
    fun undoFromTheResultGoesOnWithTheGame() {
        saveOneSlideFromTheEnd()
        openMode(ModeId.CLASSIC, rules = false)
        val before = board()
        compose.onNodeWithTag("board").performTouchInput { swipeLeft() }
        compose.waitUntil(5_000) { count("Hết ván!") == 1 }
        compose.mainClock.advanceTimeBy(600)
        compose.onNodeWithText("Hoàn tác").performClick()
        compose.waitUntil(2_000) { count("Hết ván!") == 0 }
        assertEquals(before, board())
        compose.waitUntil(5_000) { compose.onAllNodes(hasContentDescription("Đã hoàn tác", substring = true)).fetchSemanticsNodes().size == 1 }
    }

    @Test
    fun aDoubleTapOnUndoInTheResultTakesBackOneMove() {
        saveOneSlideFromTheEnd(
            listOf(
                """{"mode":"classic-4x4","score":96,"rng":1,"nextId":3,"won":false,"over":false,"moves":8,"tiles":[""" +
                    """{"key":1,"cell":"0,0","value":2},{"key":2,"cell":"1,0","value":4}]}""",
            ),
        )
        openMode(ModeId.CLASSIC, rules = false)
        val before = board()
        compose.onNodeWithTag("board").performTouchInput { swipeLeft() }
        compose.waitUntil(5_000) { count("Hết ván!") == 1 }
        compose.mainClock.advanceTimeBy(600)
        compose.mainClock.autoAdvance = false
        val undo = compose.onNodeWithText("Hoàn tác")
        undo.performTouchInput { click() }
        compose.mainClock.advanceTimeBy(48)
        undo.performTouchInput { click() }
        compose.mainClock.autoAdvance = true
        compose.waitUntil(2_000) { count("Hết ván!") == 0 }
        assertEquals(before, board())
    }

    @Test
    fun theLostRecordIsSaidOnce() {
        openMode(ModeId.CLASSIC)
        repeat(2) { swipeAround() }
        compose.mainClock.autoAdvance = false
        fun said(text: String) = compose.onAllNodes(hasContentDescription(text, substring = true)).fetchSemanticsNodes().size
        val undo = compose.onNodeWithContentDescription("Hoàn tác")
        undo.performClick()
        compose.mainClock.advanceTimeBy(600)
        assertEquals(1, said("Đã hoàn tác lượt vừa rồi. Ván này không tính kỷ\u00A0lục nữa."))
        undo.performClick()
        compose.mainClock.advanceTimeBy(600)
        assertEquals("the text is still shown", 1, count("Ván này không tính kỷ\u00A0lục nữa."))
        assertEquals(1, said("Đã hoàn tác lượt vừa rồi."))
        assertEquals(0, said("Ván này không tính kỷ\u00A0lục nữa."))
    }

    @Test
    fun aTapShootsIntoItsLane() {
        openMode(ModeId.SHOOTER)
        compose.onNodeWithTag("board").performTouchInput {
            down(center)
            up()
        }
        compose.waitForIdle()
        assert(!board().contains("Làn 3: trống")) { board() }
    }

    @Test
    fun aDoubleTapOnACardDoesNotShoot() {
        app.games.markRulesSeen(ModeId.SHOOTER)
        val card = compose.onNodeWithTag("mode-shooter").performScrollTo()
        compose.mainClock.autoAdvance = false
        card.performClick()
        // The game is there, but still on its way in.
        repeat(20) {
            if (compose.onAllNodes(hasTestTag("board")).fetchSemanticsNodes().isEmpty()) {
                Thread.sleep(50)
                compose.mainClock.advanceTimeByFrame()
            }
        }
        val board = compose.onNodeWithTag("board")
        board.performTouchInput { click(center) }
        compose.mainClock.autoAdvance = true
        compose.waitForIdle()
        assert(board().contains("Làn 3: trống")) { board() }
        board.performTouchInput { click(center) }
        compose.waitForIdle()
        assert(!board().contains("Làn 3: trống")) { board() }
    }

    @Test
    fun aResultWaitsUntilTheSettingsAreClosed() {
        saveOneSlideFromTheGoal()
        openMode(ModeId.CLASSIC, rules = false)
        compose.mainClock.autoAdvance = false
        compose.onNodeWithTag("board").performTouchInput { swipeLeft() }
        // The tiles are still moving.
        compose.mainClock.advanceTimeBy(100)
        compose.onNodeWithContentDescription("Cài đặt").performClick()
        compose.mainClock.advanceTimeBy(3_000)
        compose.mainClock.autoAdvance = true
        compose.waitForIdle()
        assertEquals(0, count("Thắng rồi!"))
        assertEquals(1, count("Âm thanh"))
        Espresso.pressBack()
        compose.waitUntil(5_000) { count("Âm thanh") == 0 && count("Thắng rồi!") == 1 }
    }

    /** Puts a game on the disk that one slide to the left wins. */
    private fun saveOneSlideFromTheGoal() {
        app.games.save(ModeId.CLASSIC, playing = true, score = 100, bestBefore = 100, best = 100) {
            """{"mode":"classic-4x4","score":100,"rng":1,"nextId":3,"won":false,"over":false,"moves":9,"tiles":[""" +
                """{"key":1,"cell":"0,0","value":1024},{"key":2,"cell":"1,0","value":1024}]}"""
        }
        app.games.markRulesSeen(ModeId.CLASSIC)
    }

    @Test
    fun theFirstTapOnAResultCounts() {
        saveOneSlideFromTheGoal()
        openMode(ModeId.CLASSIC, rules = false)
        compose.onNodeWithTag("board").performTouchInput { swipeLeft() }
        compose.waitUntil(5_000) { count("Thắng rồi!") == 1 }
        // The card turns down touches that were still meant for the board.
        compose.mainClock.advanceTimeBy(600)
        compose.onNodeWithText("Chơi tiếp").performClick()
        compose.waitUntil(2_000) { count("Thắng rồi!") == 0 }
        compose.onNodeWithTag("board").assertIsDisplayed()
    }
}
