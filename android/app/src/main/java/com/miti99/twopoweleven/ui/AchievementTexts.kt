package com.miti99.twopoweleven.ui

import androidx.annotation.StringRes
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.data.Achievement

/** Name of an achievement, and what it takes. */
class AchievementTexts(@param:StringRes val name: Int, @param:StringRes val task: Int)

val Achievement.texts: AchievementTexts
    get() = when (this) {
        Achievement.TILE_128 -> AchievementTexts(R.string.achievement_tile_128, R.string.achievement_tile_128_task)
        Achievement.TILE_512 -> AchievementTexts(R.string.achievement_tile_512, R.string.achievement_tile_512_task)
        Achievement.RUSH_SCORE -> AchievementTexts(R.string.achievement_rush, R.string.achievement_rush_task)
        Achievement.SHOT_CHAIN -> AchievementTexts(R.string.achievement_chain, R.string.achievement_chain_task)
        Achievement.FOUR_PAIRS -> AchievementTexts(R.string.achievement_pairs, R.string.achievement_pairs_task)
        Achievement.WIN_CLASSIC -> AchievementTexts(R.string.achievement_classic, R.string.achievement_classic_task)
        Achievement.CLASSIC_4096 -> AchievementTexts(R.string.achievement_4096, R.string.achievement_4096_task)
        Achievement.WIN_HEX -> AchievementTexts(R.string.achievement_hex, R.string.achievement_hex_task)
        Achievement.WIN_CUBE -> AchievementTexts(R.string.achievement_cube, R.string.achievement_cube_task)
        Achievement.WIN_SHOOTER -> AchievementTexts(R.string.achievement_shooter, R.string.achievement_shooter_task)
        Achievement.WIN_LARGE -> AchievementTexts(R.string.achievement_large, R.string.achievement_large_task)
        Achievement.ALL_WINS -> AchievementTexts(R.string.achievement_all, R.string.achievement_all_task)
    }
