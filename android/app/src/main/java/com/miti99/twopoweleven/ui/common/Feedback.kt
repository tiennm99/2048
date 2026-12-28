package com.miti99.twopoweleven.ui.common

import androidx.compose.runtime.staticCompositionLocalOf
import com.miti99.twopoweleven.feedback.Haptics
import com.miti99.twopoweleven.feedback.Sound
import com.miti99.twopoweleven.feedback.Sounds

/** Sounds and vibrations for the screens. */
class Feedback(val sounds: Sounds, val haptics: Haptics) {
    fun tap() {
        sounds.play(Sound.TAP)
        haptics.tap()
    }
}

val LocalFeedback = staticCompositionLocalOf<Feedback> { error("No feedback") }

val LocalPictures = staticCompositionLocalOf<Pictures> { error("No pictures") }
