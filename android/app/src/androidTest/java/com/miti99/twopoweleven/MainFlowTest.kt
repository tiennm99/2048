package com.miti99.twopoweleven

import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.assertIsDisplayed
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
