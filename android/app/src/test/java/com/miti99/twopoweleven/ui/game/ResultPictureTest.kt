package com.miti99.twopoweleven.ui.game

import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.Modes
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ResultPictureTest {
    @Test
    fun everyBoardFillsItsRoomAndStaysInsideThePicture() {
        for (id in ModeId.entries) {
            val board = placeBoard(Modes.of(id).layout)
            val right = board.left + board.geometry.width
            val bottom = board.top + board.geometry.height
            assertTrue("$id", board.left >= 47.9f && right <= PICTURE_WIDTH - 47.9f)
            assertTrue("$id", board.top >= 400 && bottom <= PICTURE_HEIGHT - 47.9f)
            assertEquals("$id lies in the middle", board.left, PICTURE_WIDTH - right, .1f)
            val room = maxOf(board.geometry.width / (PICTURE_WIDTH - 96), board.geometry.height / (PICTURE_HEIGHT - 474))
            assertTrue("$id takes $room of the room", room > .99f)
            assertTrue("$id has tiles of ${board.geometry.tile}", board.geometry.tile >= 100)
        }
    }
}
