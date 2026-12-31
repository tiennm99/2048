package com.miti99.twopoweleven

import android.app.Instrumentation
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.view.accessibility.AccessibilityNodeInfo
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.TouchInjectionScope
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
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
import androidx.core.content.IntentCompat
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ActivityScenario
import androidx.test.espresso.Espresso
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.miti99.twopoweleven.data.Counted
import com.miti99.twopoweleven.data.Slot
import com.miti99.twopoweleven.data.Tally
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.Modes
import com.miti99.twopoweleven.play.currentDay
import com.miti99.twopoweleven.play.dateText
import java.io.File
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

private const val ONE_SLIDE_FROM_THE_GOAL =
    """{"mode":"classic-4x4","score":100,"rng":1,"nextId":3,"won":false,"over":false,"moves":9,"tiles":[""" +
        """{"key":1,"cell":"0,0","value":1024},{"key":2,"cell":"1,0","value":1024}]}"""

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

    /** What tells a mode from the others: its name, the cells in each row of its board, a part of its rules and its hint. */
    private class Look(val name: String, val rows: List<Int>, val rule: String, val hint: String?)

    private fun look(mode: ModeId): Look {
        val slide = "Vuốt để đẩy mọi khối về một phía"
        val hex = "Vuốt ngang hoặc vuốt chéo, đủ 6 hướng"
        return when (mode) {
            ModeId.CLASSIC -> Look("Cổ điển 4×4", List(4) { 4 }, "Gộp được khối 2048 là thắng", slide)
            ModeId.SMALL -> Look("Nhỏ 3×3", List(3) { 3 }, "Gộp được khối 256 là thắng", slide)
            ModeId.MEDIUM -> Look("Rộng 5×5", List(5) { 5 }, "Gộp được khối 4096 là thắng", slide)
            ModeId.LARGE -> Look("Lớn 6×6", List(6) { 6 }, "Gộp được khối 8192 là thắng", slide)
            ModeId.HUGE -> Look("Khổng lồ 8×8", List(8) { 8 }, "Gộp được khối 16384 là thắng", slide)
            ModeId.RUSH -> Look("Một phút", List(4) { 4 }, "Hết ván khi hết giờ", "Đồng hồ bắt đầu chạy từ lượt đầu tiên")
            ModeId.HEX -> Look("Lục giác 19 ô", listOf(3, 4, 5, 4, 3), "một khối mới hiện ở ô trống", hex)
            ModeId.HEX_LARGE -> Look("Lục giác 37 ô", listOf(4, 5, 6, 7, 6, 5, 4), "3 khối mới hiện ở các ô trống", hex)
            ModeId.CUBE -> Look("Khối 3×3×3", List(9) { 3 }, "40% số lượt có thêm khối thứ hai", null)
            ModeId.SHOOTER -> Look("Bắn 2048", emptyList(), "Chạm một làn để bắn", null)
        }
    }

    @Test
    fun everyModeOpensWithItsOwnBoardAndTexts() {
        for (mode in ModeId.entries) {
            val look = look(mode)
            compose.onNodeWithTag("mode-${mode.key}").performScrollTo().performClick()
            compose.waitUntil(5_000) { count("Vào chơi") == 1 }
            compose.onNodeWithText(look.name).assertIsDisplayed()
            compose.onNodeWithText(look.rule, substring = true).assertExists()
            compose.onNodeWithText("Vào chơi").performClick()
            compose.waitForIdle()
            compose.onNodeWithText(look.name).assertIsDisplayed()
            if (look.hint != null) compose.onNodeWithText(look.hint).assertIsDisplayed()
            val rows = Regex("Hàng \\d+: ([^.]*)\\.").findAll(board()).map { it.groupValues[1].split(", ").size }.toList()
            assertEquals(mode.key, look.rows, rows)
            assertEquals(mode.key, if (mode == ModeId.SHOOTER) 5 else 0, Regex("Làn \\d+:").findAll(board()).count())
            compose.onNodeWithContentDescription("Về màn hình chính").performClick()
            compose.waitUntil(5_000) { compose.onAllNodes(hasTestTag("board")).fetchSemanticsNodes().isEmpty() }
        }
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
        app.games.save(Slot.Mode(ModeId.CLASSIC), playing = true, score = 100, bestBefore = 100, best = 100, history = { history }) {
            """{"mode":"classic-4x4","score":100,"rng":1,"nextId":16,"won":false,"over":false,"moves":9,"tiles":[${tiles.joinToString(",")}]}"""
        }
        app.games.markRulesSeen(Slot.Mode(ModeId.CLASSIC))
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
        assertEquals(1, said("Đã hoàn tác lượt vừa rồi. Ván này không tính kỷ\u00A0lục và thành\u00A0tích\u00A0nữa."))
        undo.performClick()
        compose.mainClock.advanceTimeBy(600)
        assertEquals("the text is still shown", 1, count("Ván này không tính kỷ\u00A0lục và thành\u00A0tích\u00A0nữa."))
        assertEquals(1, said("Đã hoàn tác lượt vừa rồi."))
        assertEquals(0, said("Ván này không tính kỷ\u00A0lục và thành\u00A0tích\u00A0nữa."))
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
        app.games.markRulesSeen(Slot.Mode(ModeId.SHOOTER))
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
        app.games.save(Slot.Mode(ModeId.CLASSIC), playing = true, score = 100, bestBefore = 100, best = 100) {
            ONE_SLIDE_FROM_THE_GOAL
        }
        app.games.markRulesSeen(Slot.Mode(ModeId.CLASSIC))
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

    /** Takes the place of the share sheet and keeps what it was asked for. */
    private class ShareSheet : Instrumentation.ActivityMonitor() {
        val asked = mutableListOf<Intent>()

        override fun onStartActivity(intent: Intent): Instrumentation.ActivityResult? {
            if (intent.action != Intent.ACTION_CHOOSER) return null
            asked += intent
            return Instrumentation.ActivityResult(0, null)
        }
    }

    @Test
    fun aResultIsSharedAsOnePicture() {
        saveOneSlideFromTheGoal()
        openMode(ModeId.CLASSIC, rules = false)
        compose.onNodeWithTag("board").performTouchInput { swipeLeft() }
        compose.waitUntil(5_000) { count("Thắng rồi!") == 1 }
        compose.mainClock.advanceTimeBy(600)
        val sheet = ShareSheet()
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        instrumentation.addMonitor(sheet)
        try {
            repeat(2) { compose.onNodeWithContentDescription("Chia sẻ kết quả").performClick() }
            compose.waitUntil(10_000) { sheet.asked.isNotEmpty() }
            // Long enough for a second picture to be drawn and written, if there were one.
            Thread.sleep(3_000)
            compose.waitForIdle()
        } finally {
            instrumentation.removeMonitor(sheet)
        }
        val send = IntentCompat.getParcelableExtra(sheet.asked.single(), Intent.EXTRA_INTENT, Intent::class.java)!!
        assertEquals("image/png", send.type)
        val uri = IntentCompat.getParcelableExtra(send, Intent.EXTRA_STREAM, Uri::class.java)!!
        assertEquals(uri, send.clipData!!.getItemAt(0).uri)
        val picture = app.contentResolver.openInputStream(uri).use { BitmapFactory.decodeStream(it) }
        assertEquals(1080 to 1350, picture.width to picture.height)
        assertEquals("the result is still there", 1, count("Thắng rồi!"))
    }

    private fun sharedPicture(name: String, ageMinutes: Int): File = File(app.cacheDir, "shared/$name.png").apply {
        parentFile!!.mkdirs()
        writeText(name)
        setLastModified(System.currentTimeMillis() - ageMinutes * 60_000L)
    }

    @Test
    fun oldPicturesGoWhenTheAppIsOpenedAgain() {
        val old = sharedPicture("old", ageMinutes = 61)
        val recent = sharedPicture("recent", ageMinutes = 5)
        activity.moveToState(Lifecycle.State.CREATED)
        activity.moveToState(Lifecycle.State.RESUMED)
        compose.waitUntil(5_000) { !old.exists() }
        assertTrue("another app may still be reading it", recent.exists())
    }

    @Test
    fun deletingAllDataDeletesThePicturesToo() {
        val recent = sharedPicture("recent", ageMinutes = 5)
        compose.onNodeWithContentDescription("Cài đặt").performClick()
        compose.waitUntil(5_000) { count("Xoá mọi dữ liệu") == 1 }
        compose.onNodeWithText("Xoá mọi dữ liệu").performScrollTo().performClick()
        compose.waitUntil(5_000) { count("Xoá hết") == 1 }
        compose.onNodeWithText("Xoá hết").performClick()
        compose.waitUntil(5_000) { !recent.exists() }
    }

    @Test
    fun aWinShowsUpInTheStatistics() {
        app.games.save(Slot.Mode(ModeId.CLASSIC), playing = true, score = 100, bestBefore = 100, best = 100, tally = Tally(Counted.PLAYED, played = 1)) {
            ONE_SLIDE_FROM_THE_GOAL
        }
        app.games.markRulesSeen(Slot.Mode(ModeId.CLASSIC))
        openMode(ModeId.CLASSIC, rules = false)
        compose.onNodeWithTag("board").performTouchInput { swipeLeft() }
        compose.waitUntil(5_000) { count("Thắng rồi!") == 1 }
        compose.onNodeWithText("Thành tích mới: Khởi động, Vào guồng, Chạm mốc 2048").assertExists()
        compose.mainClock.advanceTimeBy(600)
        compose.onNodeWithText("Chơi tiếp").performClick()
        compose.waitUntil(2_000) { count("Thắng rồi!") == 0 }
        assertEquals("the result has told it", 0, count("Thành tích mới: Khởi động, Vào guồng, Chạm mốc 2048"))
        Espresso.pressBack()
        compose.waitUntil(5_000) { count("Bắn 2048") == 1 }
        compose.onNodeWithContentDescription("Thống kê và thành tích").performClick()
        compose.onAllNodes(hasContentDescription("Tỉ lệ thắng: 100%")).fetchSemanticsNodes().let { assertEquals(1, it.size) }
        compose.onNodeWithText("Thành tích").performClick()
        compose.onNodeWithTag("achievement-win-classic").assert(hasStateDescription("Đã đạt"))
        compose.onNodeWithTag("achievement-win-hex").assert(hasStateDescription("Chưa đạt"))
        Espresso.pressBack()
        compose.waitForIdle()
        compose.onNodeWithTag("mode-classic-4x4").assertExists()
    }

    @Test
    fun anAchievementIsToldAboveTheBoard() {
        app.games.save(Slot.Mode(ModeId.CLASSIC), playing = true, score = 100, bestBefore = 100, best = 100, tally = Tally(Counted.PLAYED, played = 1)) {
            """{"mode":"classic-4x4","score":100,"rng":1,"nextId":3,"won":false,"over":false,"moves":9,"tiles":[""" +
                """{"key":1,"cell":"0,0","value":64},{"key":2,"cell":"1,0","value":64}]}"""
        }
        app.games.markRulesSeen(Slot.Mode(ModeId.CLASSIC))
        openMode(ModeId.CLASSIC, rules = false)
        compose.mainClock.autoAdvance = false
        compose.onNodeWithTag("board").performTouchInput { swipeLeft() }
        compose.mainClock.advanceTimeBy(600)
        assertEquals(1, count("Thành tích mới: Khởi động"))
        val earned = compose.onNodeWithTag("earned")
        earned.assert(hasContentDescription("Thành tích mới: Khởi động"))
        compose.onNodeWithTag("board").performTouchInput { swipeRight() }
        compose.mainClock.advanceTimeBy(600)
        earned.assert(hasContentDescription("Thành tích mới: Khởi động"))
        compose.mainClock.advanceTimeBy(5_000)
        assertEquals(0, count("Thành tích mới: Khởi động"))
        earned.assert(hasContentDescription(""))
    }

    /** Reads what screen readers get from the system: the semantics tree also holds nodes that are hidden from them. */
    @Test
    fun aMoveAndItsAchievementBothReachScreenReaders() {
        app.games.save(Slot.Mode(ModeId.CLASSIC), playing = true, score = 100, bestBefore = 100, best = 100, tally = Tally(Counted.PLAYED, played = 1)) {
            """{"mode":"classic-4x4","score":100,"rng":1,"nextId":3,"won":false,"over":false,"moves":9,"tiles":[""" +
                """{"key":1,"cell":"0,0","value":64},{"key":2,"cell":"1,0","value":64}]}"""
        }
        app.games.markRulesSeen(Slot.Mode(ModeId.CLASSIC))
        openMode(ModeId.CLASSIC, rules = false)
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        fun spoken(node: AccessibilityNodeInfo?): List<String> = if (node == null) emptyList() else {
            listOfNotNull(node.contentDescription?.toString()) + (0 until node.childCount).flatMap { spoken(node.getChild(it)) }
        }
        compose.onNodeWithTag("board").performTouchInput { swipeLeft() }
        compose.waitUntil(10_000) {
            val texts = spoken(automation.rootInActiveWindow)
            texts.any { it.startsWith("Thành 128.") } && texts.any { it.startsWith("Thành tích mới: Khởi động") }
        }
    }

    @Test
    fun theChallengeIsKeptApartFromItsMode() {
        compose.onNodeWithTag("daily").performScrollTo().performClick()
        compose.waitUntil(5_000) { count("Vào chơi") == 1 }
        compose.onNodeWithText("Vào chơi").performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Thử thách ${dateText(currentDay())}").assertIsDisplayed()
        compose.onNodeWithText("Mục tiêu 512").assertIsDisplayed()
        compose.onNodeWithContentDescription("Hoàn tác").assertDoesNotExist()
        Espresso.pressBack()
        compose.waitForIdle()
        compose.onNodeWithTag("continue").assertDoesNotExist()
    }

    @Test
    fun anUnfinishedChallengeOfAnotherDayIsNotLostWithoutAsking() {
        val yesterday = Slot.Daily(currentDay() - 1)
        val mode = Modes.of(yesterday.mode)
        val start = mode.newGame(yesterday.challenge.seed)
        val state = mode.play(start, mode.legalActions(start).first())!!.state
        app.games.save(yesterday, playing = true, score = state.score, bestBefore = 0, best = state.score) { mode.encode(state) }
        app.games.markRulesSeen(yesterday)
        app.games.markRulesSeen(Slot.Daily(currentDay()))
        val title = "Còn ván ngày ${dateText(currentDay() - 1)}"
        val card = compose.onNodeWithTag("daily")
        compose.waitUntil(5_000) { app.overview.value?.daily?.progress?.playing == true }
        card.performScrollTo().performClick()
        compose.waitUntil(5_000) { count(title) == 1 }
        compose.onNodeWithText("Chơi tiếp").performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Thử thách ${dateText(currentDay() - 1)}").assertIsDisplayed()
        compose.onNodeWithContentDescription("Ván mới").performClick()
        compose.waitUntil(5_000) { count(title) == 1 }
        compose.onNodeWithText("Chơi hôm nay").performClick()
        compose.waitUntil(5_000) { count("Thử thách ${dateText(currentDay())}") == 1 }
        compose.onNodeWithTag("board").assertIsDisplayed()
        compose.onNode(hasContentDescription("Điểm 0")).assertExists()
    }
}
