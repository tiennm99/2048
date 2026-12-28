package com.miti99.twopoweleven.feedback

import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.View

/** Vibrations through the view, which need no permission and follow the system setting for touch feedback. */
class Haptics(private val view: View, private val enabled: () -> Boolean) {

    fun tap() = perform(HapticFeedbackConstants.VIRTUAL_KEY)

    /** Stronger for larger tiles. */
    fun merge(value: Long) = perform(
        when {
            value >= 512 -> HapticFeedbackConstants.LONG_PRESS
            value >= 64 -> HapticFeedbackConstants.CONTEXT_CLICK
            value >= 16 -> HapticFeedbackConstants.KEYBOARD_TAP
            else -> HapticFeedbackConstants.CLOCK_TICK
        },
    )

    /** An action that is not possible. */
    fun refuse() = perform(
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.REJECT
        else HapticFeedbackConstants.VIRTUAL_KEY,
    )

    fun win() = perform(
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.CONFIRM
        else HapticFeedbackConstants.LONG_PRESS,
    )

    private fun perform(kind: Int) {
        if (enabled()) view.performHapticFeedback(kind)
    }
}
