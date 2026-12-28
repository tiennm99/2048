package com.miti99.twopoweleven

import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.miti99.twopoweleven.play.Move
import com.miti99.twopoweleven.ui.game.ScorePanel
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class ScorePanelTest {
    @get:Rule
    val compose = createComposeRule()

    private fun picture() = compose.onNodeWithTag("panel").captureToImage().asAndroidBitmap()

    @Test
    fun thePointsOfAMoveFadeEvenWhenTheNextMoveScoresNothing() {
        var move by mutableStateOf(Move(1))
        // The score stays the same, so that only the floating points change the picture.
        compose.setContent { ScorePanel("Điểm", 8, Modifier.width(160.dp).testTag("panel"), move = move) }
        val before = picture()
        compose.mainClock.autoAdvance = false
        move = Move(2, gained = 8)
        compose.mainClock.advanceTimeBy(250)
        assertFalse("the points are shown", picture().sameAs(before))
        move = Move(3)
        compose.mainClock.advanceTimeBy(2_000)
        assertTrue("nothing is left of them", picture().sameAs(before))
    }
}
