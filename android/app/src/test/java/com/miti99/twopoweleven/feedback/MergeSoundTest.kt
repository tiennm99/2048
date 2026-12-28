package com.miti99.twopoweleven.feedback

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MergeSoundTest {
    @Test
    fun risesWithTheTileAndTheChain() {
        assertEquals(Sound.MERGE_1, mergeSound(4, 0))
        assertEquals(Sound.MERGE_5, mergeSound(2048, 0))
        assertEquals(Sound.MERGE_2, mergeSound(4, 1))
        val sounds = (2..40).map { mergeSound(1L shl it, 0) }
        assertTrue(sounds.zipWithNext().all { (small, large) -> small <= large })
        assertEquals(Sound.MERGE_5, mergeSound(1L shl 40, 9))
    }
}
