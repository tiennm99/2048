package com.miti99.twopoweleven.game

/** Finds the rules of every mode. */
object Modes {
    private val all: Map<ModeId, GameMode> = ModeId.entries.associateWith(::create)

    fun of(id: ModeId): GameMode = all.getValue(id)

    private fun create(id: ModeId): GameMode = when (id) {
        ModeId.CLASSIC -> SlideMode(id, squareBoard(4), goal = 2048)
        ModeId.LARGE -> SlideMode(id, squareBoard(6), goal = 8192)
        ModeId.HEX -> SlideMode(id, hexagonBoard(3), goal = 2048)
        ModeId.CUBE -> SlideMode(id, cubeBoard(3), goal = 2048, twosPercent = 80, secondTileChance = 0.4)
        ModeId.RUSH -> SlideMode(id, squareBoard(4), goal = null, clockTicks = 600)
        ModeId.SHOOTER -> ShooterMode
    }
}
