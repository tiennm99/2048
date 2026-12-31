package com.miti99.twopoweleven.game

/**
 * The contract between the rules of a mode and the screen that plays it.
 *
 * A mode is pure: it never touches Android, the clock or a random source. Its state is immutable and
 * carries its own random generator, so the same seed and actions replay the same game. The rules follow
 * the web version in `src/`; the golden games in the tests prove that both play alike.
 */

/**
 * The modes of the app, in the order in which they are listed. [key] is the id of the same mode on the web, and the
 * key of its saved game.
 */
enum class ModeId(val key: String) {
    CLASSIC("classic-4x4"),
    SMALL("size-3x3"),
    MEDIUM("size-5x5"),
    LARGE("size-6x6"),
    HUGE("size-8x8"),
    RUSH("time-rush"),
    HEX("hex-19"),
    HEX_LARGE("hex-37"),
    CUBE("cube-27"),
    SHOOTER("shooter"),
}

/** A way to slide. FRONT and BACK go through the layers of the cube. */
enum class Direction { LEFT, RIGHT, UP, DOWN, UP_LEFT, UP_RIGHT, DOWN_LEFT, DOWN_RIGHT, FRONT, BACK }

sealed interface Action {
    data class Slide(val direction: Direction) : Action

    /** Shoots the current block up a lane; 0 is the leftmost. */
    data class Shoot(val lane: Int) : Action

    /** Sent by the screen every [GameMode.clockMillis]. */
    data object Tick : Action
}

enum class CellShape {
    SQUARE,

    /** A corner on top, 1 wide between its flat sides and 2/sqrt(3) high. */
    HEX,
}

/** One place on the board. [x] and [y] are its centre, in tiles from the top left corner of the board. */
data class Cell(val id: String, val x: Float, val y: Float)

/** A frame drawn behind a group of cells, such as a layer of the cube, in tiles. */
data class Panel(val x: Float, val y: Float, val width: Float, val height: Float)

/**
 * The fixed geometry of a board, in tiles.
 *
 * [launchCells] are the places of the block about to be shot, one under each lane, for the shooter only.
 * They lie inside [width] x [height] but are not part of [cells].
 */
data class BoardLayout(
    val width: Float,
    val height: Float,
    val shape: CellShape,
    val cells: List<Cell>,
    val panels: List<Panel> = emptyList(),
    val launchCells: List<Cell> = emptyList(),
)

/** A tile to draw. [key] is the same for its whole life, so that it can move. */
data class TileView(val key: Long, val cell: String, val value: Long)

data class GoneTile(val key: Long, val cell: String)

data class Gain(val cell: String, val points: Long)

/**
 * One animation step. Tiles move from where the previous frame had them. [gone] tiles first move to their
 * cell and then vanish; a tile whose value changes pops; a tile with a new key appears.
 */
data class Frame(
    val tiles: List<TileView>,
    val gone: List<GoneTile> = emptyList(),
    val gains: List<Gain> = emptyList(),
)

interface GameState {
    val score: Long

    /** Whether the goal was ever reached. The game goes on after it. */
    val won: Boolean

    /** Whether the game has ended; no action is legal any more. */
    val over: Boolean

    /** Largest tile on the board, 0 when it is empty. */
    val largest: Long
}

/** What an action did. The last frame shows the same tiles as [GameMode.tiles]; a tick may have none. */
data class Turn(val state: GameState, val frames: List<Frame>)

/**
 * Extra things some modes show beside the board; null where a mode has none.
 *
 * [current] and [next] are the values of the blocks of the shooter. [currentKey] and [nextKey] are the keys
 * they keep for life: the current block becomes the tile with [currentKey] in the first frame of a shot,
 * and the next block then is the current one under its old key.
 */
data class Status(
    val timeLeftMillis: Long? = null,
    val current: Long? = null,
    val next: Long? = null,
    val currentKey: Long? = null,
    val nextKey: Long? = null,
)

interface GameMode {
    val id: ModeId
    val layout: BoardLayout

    /** Directions the player can slide in; empty for the shooter. */
    val directions: List<Direction>

    /** Tile whose first merge wins, null when there is no goal. */
    val goal: Long?

    /** Time between two ticks, null for a mode without a clock. The clock starts with the first move. */
    val clockMillis: Long?

    /** Starts a game. Only the low 32 bits of [seed] count. */
    fun newGame(seed: Long): GameState

    /** Applies an action; null when it is not legal, and then nothing changes. */
    fun play(state: GameState, action: Action): Turn?

    /** Legal actions, ticks left out. Empty when the game is over. */
    fun legalActions(state: GameState): List<Action>

    fun tiles(state: GameState): List<TileView>

    fun status(state: GameState): Status

    /** Whether the player has made a move in this game. */
    fun isStarted(state: GameState): Boolean

    /** Writes a state as JSON. */
    fun encode(state: GameState): String

    /** Reads a state back; null when the text is not a playable state of this mode. */
    fun decode(text: String): GameState?
}
