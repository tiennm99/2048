package com.miti99.twopoweleven

import android.content.res.Configuration
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.miti99.twopoweleven.data.Achievement
import com.miti99.twopoweleven.feedback.Haptics
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.play.GameUi
import com.miti99.twopoweleven.play.Outcome
import com.miti99.twopoweleven.ui.common.Feedback
import com.miti99.twopoweleven.ui.common.LocalFeedback
import com.miti99.twopoweleven.ui.common.LocalPictures
import com.miti99.twopoweleven.ui.game.OutcomeOverlay
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** What the status bar and three navigation buttons take from the height. */
private val BARS = 72.dp

@RunWith(AndroidJUnit4::class)
class OutcomeOverlayTest {
    @get:Rule
    val compose = createComposeRule()

    private val app = InstrumentationRegistry.getInstrumentation().targetContext.applicationContext as GameApplication

    private data class Screen(val width: Int, val height: Int, val fontScale: Float, val achievements: List<Achievement> = emptyList())

    /** The end of a game as [showResult] shows it. */
    private var outcome by mutableStateOf<Outcome>(Outcome.Over(record = true, timeUp = false))
    private var ui by mutableStateOf(GameUi(ready = true, score = 21_240, best = 21_240, largest = 512, started = true, over = true, canUndo = true))
    private var outdated by mutableStateOf(false)

    private var screen by mutableStateOf(Screen(360, 800, 1f))

    /** Shows the end of a game with a new record on a screen of any size, small enough to fit into the real one. */
    private fun showResult() = compose.setContent {
        val configuration = Configuration(LocalConfiguration.current).apply {
            screenWidthDp = screen.width
            screenHeightDp = screen.height
        }
        CompositionLocalProvider(
            LocalConfiguration provides configuration,
            LocalDensity provides Density(1f, screen.fontScale),
            LocalPictures provides app.pictures,
            LocalFeedback provides Feedback(app.sounds, Haptics(LocalView.current) { false }),
        ) {
            key(screen) {
                Box(Modifier.requiredSize(screen.width.dp, screen.height.dp - BARS).consumeWindowInsets(WindowInsets.safeDrawing)) {
                    OutcomeOverlay(outcome, ModeId.CLASSIC, 2048, ui.copy(newAchievements = screen.achievements), {}, {}, {}, {}, {}, outdated)
                }
            }
        }
    }

    @Test
    fun aResultLeftOpenOverMidnightOffersTheNewDay() {
        ui = ui.copy(day = 20_820, streak = 3, canUndo = false)
        showResult()
        for ((result, sameDay) in listOf(Outcome.Won to "Ván mới", Outcome.Over(record = false, timeUp = false) to "Chơi lại")) {
            outcome = result
            outdated = false
            compose.onNodeWithText(sameDay).assertExists()
            outdated = true
            compose.onNodeWithText("Chơi hôm nay").assertExists()
            compose.onNodeWithText(sameDay).assertDoesNotExist()
        }
    }

    @Test
    fun aLastMoveThatCompletesTheDaySaysSo() {
        ui = ui.copy(day = 20_820, streak = 3, canUndo = false)
        outcome = Outcome.Over(record = false, timeUp = false, completed = true)
        showResult()
        compose.onNodeWithText("Không còn nước đi nào. Chuỗi hiện tại: 3 ngày.").assertExists()
        // The sentence may be below the visible part, so what is always in view has to say it too.
        val news = listOf(emptyList(), listOf(Achievement.TILE_512), listOf(Achievement.FOUR_PAIRS, Achievement.TILE_512))
        for (size in listOf(568 to 320, 640 to 320, 914 to 411, 320 to 640, 360 to 800)) for (scale in listOf(1f, 1.3f, 2f)) for (new in news) {
            screen = Screen(size.first, size.second, scale, new)
            compose.waitForIdle()
            val said = compose.onNodeWithText("Hoàn thành!").getUnclippedBoundsInRoot()
            val button = compose.onNodeWithText("Chơi lại").getUnclippedBoundsInRoot()
            assertTrue("$screen: the words end at ${said.bottom}, the button begins at ${button.top}", said.bottom <= button.top)
            assertWhole("Hoàn thành!")
        }
    }

    @Test
    fun theTextsOfTheButtonsAreNeverCut() {
        showResult()
        for (size in listOf(320 to 640, 360 to 400, 411 to 460, 640 to 320, 800 to 360)) for (scale in listOf(1f, 1.3f, 1.8f, 2f)) {
            screen = Screen(size.first, size.second, scale)
            compose.waitForIdle()
            for (text in listOf("Hoàn tác", "Chế độ khác", "Chơi lại")) {
                assertWhole(text)
            }
        }
    }

    @Test
    fun theNamesOfNewAchievementsAreNeverCut() {
        showResult()
        val names = mapOf(Achievement.FOUR_PAIRS to "Một công bốn việc", Achievement.WIN_CLASSIC to "Chạm mốc 2048", Achievement.TILE_128 to "Khởi động")
        val news = names.keys.map(::listOf) + names.keys.flatMap { first -> (names.keys - first).map { listOf(first, it) } }
        for (size in listOf(568 to 320, 640 to 320, 914 to 411, 360 to 800)) for (scale in listOf(1f, 1.3f, 2f)) for (new in news) {
            screen = Screen(size.first, size.second, scale, new)
            compose.waitForIdle()
            val layout = assertWhole("Thành tích mới: " + new.joinToString { names.getValue(it) })
            val bottom = layout.getLineBottom(layout.lineCount - 1)
            assertTrue("$screen: the lines end at $bottom of ${layout.size}", bottom <= layout.size.height + 1)
        }
    }

    @Test
    fun theShareButtonLeavesTheTitleWhole() {
        ui = ui.copy(day = 20_820, streak = 3, canUndo = false)
        outcome = Outcome.Over(record = false, timeUp = false, completed = true)
        showResult()
        for (size in listOf(320 to 640, 360 to 800, 568 to 320, 914 to 411)) for (scale in listOf(1f, 1.3f, 2f)) {
            screen = Screen(size.first, size.second, scale)
            compose.waitForIdle()
            assertWhole("Hoàn thành!")
            val title = compose.onNodeWithText("Hoàn thành!").getUnclippedBoundsInRoot()
            val share = compose.onNodeWithContentDescription("Chia sẻ kết quả").getUnclippedBoundsInRoot()
            assertTrue("$screen: the title ends at ${title.right}, the button begins at ${share.left}", title.right <= share.left)
            assertTrue("$screen: the button is ${share.right - share.left} wide", share.right - share.left >= 48.dp)
        }
    }

    /** The bounds of a text do not tell whether its end is cut off. */
    private fun assertWhole(text: String): TextLayoutResult {
        val results = mutableListOf<TextLayoutResult>()
        val node = compose.onNodeWithText(text, useUnmergedTree = true).fetchSemanticsNode()
        node.config[SemanticsActions.GetTextLayoutResult].action!!(results)
        val layout = results.single()
        val seen = layout.getLineEnd(layout.lineCount - 1, visibleEnd = true)
        assertEquals("$text on $screen", text.length, seen)
        val widest = (0 until layout.lineCount).maxOf { layout.getLineRight(it) - layout.getLineLeft(it) }
        assertTrue("$text on $screen", widest <= layout.size.width + 1)
        return layout
    }

    @Test
    fun theScoreIsInViewAboveTheButtons() {
        showResult()
        val screens = listOf(Screen(320, 600, 1f), Screen(320, 640, 1f), Screen(320, 640, 1.3f), Screen(320, 640, 1.5f), Screen(360, 640, 1.3f), Screen(360, 800, 1.3f))
        val news = listOf(emptyList(), listOf(Achievement.TILE_512), listOf(Achievement.WIN_CLASSIC, Achievement.ALL_WINS))
        for (new in screens.flatMap { screen -> news.map { screen.copy(achievements = it) } }) {
            screen = new
            compose.waitForIdle()
            val panel = compose.onNode(hasContentDescription("Điểm", substring = true)).getUnclippedBoundsInRoot()
            val undo = compose.onNodeWithText("Hoàn tác").getUnclippedBoundsInRoot()
            assertTrue("$screen: the panel ends at ${panel.bottom}, the button begins at ${undo.top}", panel.bottom <= undo.top)
        }
    }

    @Test
    fun aNewAchievementIsInViewOnALowScreen() {
        showResult()
        val news = mapOf(
            "Thành tích mới: Một công bốn việc" to listOf(Achievement.FOUR_PAIRS),
            "Thành tích mới: Một công bốn việc, Chạm mốc 2048" to listOf(Achievement.FOUR_PAIRS, Achievement.WIN_CLASSIC),
            "3 thành tích mới" to listOf(Achievement.TILE_128, Achievement.TILE_512, Achievement.WIN_CLASSIC),
        )
        for (size in listOf(640 to 320, 800 to 360, 914 to 411)) for (scale in listOf(1f, 1.3f)) for ((words, new) in news) {
            screen = Screen(size.first, size.second, scale, new)
            compose.waitForIdle()
            val button = compose.onNodeWithText("Chơi lại").getUnclippedBoundsInRoot()
            for (text in listOf(words, "Kỷ lục mới!")) {
                val bounds = compose.onNodeWithText(text).getUnclippedBoundsInRoot()
                assertTrue("$text on $screen ends at ${bounds.bottom}, the button begins at ${button.top}", bounds.bottom <= button.top)
                assertWhole(text)
            }
        }
    }
}
