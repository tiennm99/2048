package com.miti99.twopoweleven.data

import java.io.File
import java.io.IOException
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

private const val MINUTE = 60_000L

class SharedPicturesTest {
    @get:Rule
    val temporary = TemporaryFolder()

    private var time = 1_800_000_000_000L
    private val folder by lazy { File(temporary.root, "shared") }
    private val pictures by lazy { SharedPictures(folder) { time } }

    private fun save(content: Int = 1) = pictures.save { it.write(byteArrayOf(content.toByte())) }

    @Test
    fun twoPicturesOfTheSameMomentDoNotShareAFile() {
        val first = save(1)
        val second = save(2)
        assertArrayEquals(byteArrayOf(1), first.readBytes())
        assertArrayEquals(byteArrayOf(2), second.readBytes())
    }

    @Test
    fun aNewPictureRemovesOnlyTheOldOnes() {
        val old = save()
        time += 40 * MINUTE
        val recent = save()
        time += 40 * MINUTE
        val new = save()
        assertFalse(old.exists())
        assertTrue(recent.exists())
        assertTrue(new.exists())
    }

    @Test
    fun aClockSetBackLeavesNoPictureBehind() {
        val picture = save()
        time -= 24 * 60 * MINUTE
        pictures.removeOld()
        assertFalse(picture.exists())
    }

    @Test
    fun nothingIsLeftOfAPictureThatFails() {
        assertThrows(IOException::class.java) {
            pictures.save {
                it.write(1)
                throw IOException("full")
            }
        }
        assertEquals(0, folder.listFiles()!!.size)
    }

    @Test
    fun clearingRemovesAllAndNeedsNoFolder() {
        pictures.clear()
        pictures.removeOld()
        save()
        save()
        pictures.clear()
        assertEquals(0, folder.listFiles()!!.size)
    }
}
