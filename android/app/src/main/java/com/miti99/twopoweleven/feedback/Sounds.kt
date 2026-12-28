package com.miti99.twopoweleven.feedback

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import androidx.annotation.RawRes
import com.miti99.twopoweleven.R

enum class Sound(@param:RawRes val file: Int) {
    SLIDE(R.raw.sfx_slide),
    MERGE_1(R.raw.sfx_merge_1),
    MERGE_2(R.raw.sfx_merge_2),
    MERGE_3(R.raw.sfx_merge_3),
    MERGE_4(R.raw.sfx_merge_4),
    MERGE_5(R.raw.sfx_merge_5),
    SPAWN(R.raw.sfx_spawn),
    SHOOT(R.raw.sfx_shoot),
    WIN(R.raw.sfx_win),
    OVER(R.raw.sfx_over),
    TAP(R.raw.sfx_tap),
    TICK(R.raw.sfx_tick),
}

/** Plays the short sounds of the game over whatever else is playing; it never asks for the audio focus. */
class Sounds(context: Context, private val enabled: () -> Boolean) {
    private val pool = SoundPool.Builder()
        .setMaxStreams(6)
        .setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build(),
        )
        .build()

    // Loading goes on in the background; a sound that is not ready yet stays silent.
    private val ids = Sound.entries.associateWith { pool.load(context, it.file, 1) }

    fun play(sound: Sound) {
        if (enabled()) pool.play(ids.getValue(sound), 1f, 1f, 1, 0, 1f)
    }
}

/**
 * Sound of a merge: higher for larger tiles, and one step higher for every merge before it in a chain.
 *
 * @param value Largest tile made.
 * @param chain Merges before this one in the same turn.
 */
fun mergeSound(value: Long, chain: Int): Sound {
    val size = (value.countTrailingZeroBits() - 2).coerceAtLeast(0) / 2
    return MERGES[(size + chain).coerceAtMost(MERGES.lastIndex)]
}

private val MERGES = listOf(Sound.MERGE_1, Sound.MERGE_2, Sound.MERGE_3, Sound.MERGE_4, Sound.MERGE_5)
