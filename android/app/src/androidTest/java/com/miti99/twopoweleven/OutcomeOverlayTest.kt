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
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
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

    private data class Screen(val width: Int, val height: Int, val fontScale: Float)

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
                    val ui = GameUi(ready = true, score = 21_240, best = 21_240, largest = 512, started = true, over = true, canUndo = true)
                    OutcomeOverlay(Outcome.Over(record = true, timeUp = false), ModeId.CLASSIC, 2048, ui, {}, {}, {}, {})
                }
            }
        }
    }

    @Test
    fun theTextsOfTheButtonsAreNeverCut() {
        showResult()
        for (size in listOf(320 to 640, 360 to 400, 411 to 460, 640 to 320, 800 to 360)) for (scale in listOf(1f, 1.3f, 1.8f, 2f)) {
            screen = Screen(size.first, size.second, scale)
            compose.waitForIdle()
            for (text in listOf("Hoàn tác", "Chế độ khác", "Chơi lại")) {
                val results = mutableListOf<TextLayoutResult>()
                val node = compose.onNodeWithText(text, useUnmergedTree = true).fetchSemanticsNode()
                node.config[SemanticsActions.GetTextLayoutResult].action!!(results)
                val layout = results.single()
                val seen = layout.getLineEnd(layout.lineCount - 1, visibleEnd = true)
                assertEquals("$text on $screen", text.length, seen)
                val widest = (0 until layout.lineCount).maxOf { layout.getLineRight(it) - layout.getLineLeft(it) }
                assertTrue("$text on $screen", widest <= layout.size.width + 1)
            }
        }
    }

    @Test
    fun theScoreIsInViewAboveTheButtons() {
        showResult()
        for (new in listOf(Screen(320, 600, 1f), Screen(320, 640, 1f), Screen(320, 640, 1.3f), Screen(320, 640, 1.5f), Screen(360, 640, 1.3f), Screen(360, 800, 1.3f))) {
            screen = new
            compose.waitForIdle()
            val panel = compose.onNode(hasContentDescription("Điểm", substring = true)).getUnclippedBoundsInRoot()
            val undo = compose.onNodeWithText("Hoàn tác").getUnclippedBoundsInRoot()
            assertTrue("$screen: the panel ends at ${panel.bottom}, the button begins at ${undo.top}", panel.bottom <= undo.top)
        }
    }
}
