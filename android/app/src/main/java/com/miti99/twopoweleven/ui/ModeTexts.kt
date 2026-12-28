package com.miti99.twopoweleven.ui

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.game.Direction
import com.miti99.twopoweleven.game.ModeId

/** Name, short description and picture of a mode. */
class ModeTexts(@param:StringRes val name: Int, @param:StringRes val tagline: Int, @param:DrawableRes val art: Int)

val ModeId.texts: ModeTexts
    get() = when (this) {
        ModeId.CLASSIC -> ModeTexts(R.string.mode_classic, R.string.mode_classic_tagline, R.drawable.mode_classic)
        ModeId.LARGE -> ModeTexts(R.string.mode_large, R.string.mode_large_tagline, R.drawable.mode_large)
        ModeId.HEX -> ModeTexts(R.string.mode_hex, R.string.mode_hex_tagline, R.drawable.mode_hex)
        ModeId.CUBE -> ModeTexts(R.string.mode_cube, R.string.mode_cube_tagline, R.drawable.mode_cube)
        ModeId.RUSH -> ModeTexts(R.string.mode_rush, R.string.mode_rush_tagline, R.drawable.mode_rush)
        ModeId.SHOOTER -> ModeTexts(R.string.mode_shooter, R.string.mode_shooter_tagline, R.drawable.mode_shooter)
    }

@get:StringRes
val Direction.label: Int
    get() = when (this) {
        Direction.LEFT -> R.string.slide_left
        Direction.RIGHT -> R.string.slide_right
        Direction.UP -> R.string.slide_up
        Direction.DOWN -> R.string.slide_down
        Direction.UP_LEFT -> R.string.slide_up_left
        Direction.UP_RIGHT -> R.string.slide_up_right
        Direction.DOWN_LEFT -> R.string.slide_down_left
        Direction.DOWN_RIGHT -> R.string.slide_down_right
        Direction.FRONT -> R.string.push_front
        Direction.BACK -> R.string.push_back
    }
