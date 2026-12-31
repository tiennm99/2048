package com.miti99.twopoweleven.data

import com.miti99.twopoweleven.game.ModeId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

class SlotTest {
    @Test
    fun aSlotIsFoundByItsId() {
        val slots = ModeId.entries.map(Slot::Mode) + Slot.Daily(20_818) + Slot.Daily(-1)
        for (slot in slots) assertEquals(slot, Slot.of(slot.id))
        for (id in listOf(null, "", "daily", "daily/", "daily/x", "chess")) assertNull(id, Slot.of(id))
    }

    @Test
    fun noModeSharesThePlaceOfTheChallenge() = assertFalse(ModeId.entries.any { it.key == Slot.DAILY })
}
