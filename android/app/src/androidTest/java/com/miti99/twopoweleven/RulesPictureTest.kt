package com.miti99.twopoweleven

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.miti99.twopoweleven.ui.rules.shrinkToFit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RulesPictureTest {
    @get:Rule
    val compose = createComposeRule()

    private fun bounds(tag: String): Rect = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot

    /** Shows [count] tiles of 40 dp in a place of 200 dp. */
    private fun show(count: Int) = compose.setContent {
        Box(Modifier.width(200.dp).testTag("place")) {
            Row(Modifier.shrinkToFit()) { repeat(count) { Box(Modifier.size(40.dp).testTag("tile-$it")) } }
        }
    }

    @Test
    fun aPictureThatIsTooWideShrinksAsAWhole() {
        show(8)
        val place = bounds("place")
        val tiles = List(8) { bounds("tile-$it") }
        tiles.forEach {
            assertEquals(place.width / 8, it.width, 1.5f)
            assertEquals(it.width, it.height, 1.5f)
        }
        assertTrue("the last tile is inside", tiles.last().right <= place.right + 1f)
        assertEquals("nothing is left empty below", tiles.last().height, place.height, 1.5f)
    }

    @Test
    fun aPictureThatFitsKeepsItsSize() {
        show(4)
        assertEquals(bounds("place").width / 5, bounds("tile-3").width, 1f)
    }
}
