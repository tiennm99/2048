package com.miti99.twopoweleven.data

/** The achievements, in the order in which they are listed. [key] is what is saved. */
enum class Achievement(val key: String) {
    TILE_128("tile-128"),
    TILE_512("tile-512"),
    RUSH_SCORE("rush-1000"),
    SHOT_CHAIN("shot-chain-3"),
    FOUR_PAIRS("four-pairs"),
    WIN_CLASSIC("win-classic"),
    CLASSIC_4096("classic-4096"),
    WIN_HEX("win-hex"),
    WIN_CUBE("win-cube"),
    WIN_SHOOTER("win-shooter"),
    WIN_LARGE("win-large"),
    ALL_WINS("all-wins"),
}
