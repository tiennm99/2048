package com.miti99.twopoweleven.game

import org.json.JSONArray
import org.json.JSONObject

/** Milliseconds between two ticks. The clock counts whole ticks. */
private const val TICK_MILLIS = 100L

/** A tile; [cell] is an index into the cells of the board. */
internal data class Tile(val key: Long, val cell: Int, val value: Long)

/** [tiles] keep the order in which they came. [ticksLeft] is null in a mode without a clock. */
internal data class SlideState(
    override val score: Long,
    val rng: Int,
    val nextKey: Long,
    override val won: Boolean,
    override val over: Boolean,
    val moves: Long,
    val tiles: List<Tile>,
    val ticksLeft: Int?,
) : GameState {
    override val largest: Long get() = tiles.maxOfOrNull { it.value } ?: 0
}

/**
 * Classic 2048 on any board: all tiles slide to the wall, equal pairs double from the wall on, a result
 * does not merge again in the same slide, and then new tiles come.
 *
 * @param twosPercent Share of new tiles that are a 2; the others are a 4.
 * @param startTiles Tiles at the start of a game.
 * @param newTiles Tiles that come after a move, or as many as there is room for.
 * @param secondTileChance Chance that one more comes after a move.
 * @param clockTicks Ticks until the game ends, null without a clock.
 */
internal class SlideMode(
    override val id: ModeId,
    private val board: Board,
    override val goal: Long?,
    private val twosPercent: Int = 90,
    private val startTiles: Int = 2,
    private val newTiles: Int = 1,
    private val secondTileChance: Double? = null,
    private val clockTicks: Int? = null,
) : GameMode {
    override val layout: BoardLayout = board.layout
    override val directions: List<Direction> = board.directions
    override val clockMillis: Long? = clockTicks?.let { TICK_MILLIS }

    private val indexOf = layout.cells.withIndex().associate { (index, cell) -> cell.id to index }

    /** Tiles after a slide, before new ones come. */
    private class Slid(val tiles: List<Tile>, val gone: List<GoneTile>, val gains: List<Gain>)

    override fun newGame(seed: Long): GameState {
        val draft = Draft(emptyList(), Rng(seed.toInt()), nextKey = 1)
        draft.addTiles(startTiles)
        return SlideState(
            score = 0,
            rng = draft.rng.state,
            nextKey = draft.nextKey,
            won = false,
            over = hasEnded(draft.tiles, clockTicks),
            moves = 0,
            tiles = draft.tiles,
            ticksLeft = clockTicks,
        )
    }

    override fun play(state: GameState, action: Action): Turn? {
        state as SlideState
        if (state.over) return null
        return when (action) {
            is Action.Slide -> move(state, action.direction)
            is Action.Shoot -> null
            Action.Tick -> tick(state)
        }
    }

    private fun move(state: SlideState, direction: Direction): Turn? {
        val slid = slide(state.tiles, direction) ?: return null
        val draft = Draft(slid.tiles, Rng(state.rng), state.nextKey)
        val second = secondTileChance != null && draft.rng.next() < secondTileChance
        draft.addTiles(if (second) newTiles + 1 else newTiles)
        val next = state.copy(
            score = minOf(MAX_EXACT, state.score + slid.gains.sumOf { it.points }),
            rng = draft.rng.state,
            nextKey = draft.nextKey,
            won = state.won || slid.gains.any { it.points == goal },
            over = hasEnded(draft.tiles, state.ticksLeft),
            moves = state.moves + 1,
            tiles = draft.tiles,
        )
        return Turn(next, listOf(Frame(views(slid.tiles), slid.gone, slid.gains), Frame(views(next.tiles))))
    }

    /** Time passes only once the player has moved. */
    private fun tick(state: SlideState): Turn? {
        if (state.ticksLeft == null || state.moves == 0L) return null
        val left = state.ticksLeft - 1
        return Turn(state.copy(ticksLeft = left, over = hasEnded(state.tiles, left)), emptyList())
    }

    /** Slides all tiles; null when none moves or merges. */
    private fun slide(tiles: List<Tile>, direction: Direction): Slid? {
        val lines = board.lines[direction] ?: return null
        val at = arrayOfNulls<Tile>(layout.cells.size)
        for (tile in tiles) at[tile.cell] = tile
        val kept = HashMap<Long, Tile>()
        val gone = mutableListOf<GoneTile>()
        val gains = mutableListOf<Gain>()
        for (line in lines) {
            val row = line.map { at[it] }.filterNotNull()
            var slot = 0
            var index = 0
            while (index < row.size) {
                val tile = row[index]
                val cell = line[slot]
                val other = row.getOrNull(index + 1)
                if (other != null && other.value == tile.value && tile.value < MAX_VALUE) {
                    val made = tile.value * 2
                    kept[tile.key] = Tile(tile.key, cell, made)
                    gone += GoneTile(other.key, layout.cells[cell].id)
                    gains += Gain(layout.cells[cell].id, made)
                    index += 2
                } else {
                    kept[tile.key] = tile.copy(cell = cell)
                    index += 1
                }
                slot += 1
            }
        }
        val after = tiles.mapNotNull { kept[it.key] }
        return if (after == tiles) null else Slid(after, gone, gains)
    }

    private fun hasEnded(tiles: List<Tile>, ticksLeft: Int?) =
        ticksLeft == 0 || directions.none { slide(tiles, it) != null }

    /** Tiles, generator and next key while new tiles are being added. */
    private inner class Draft(var tiles: List<Tile>, val rng: Rng, var nextKey: Long) {
        /** For each tile draws its cell first and then its value. Stops when the board is full. */
        fun addTiles(count: Int) {
            repeat(count) {
                val empty = layout.cells.indices - tiles.map { it.cell }.toSet()
                if (empty.isEmpty()) return
                val cell = empty[rng.below(empty.size)]
                val value = if (rng.next() * 100 < twosPercent) 2L else 4L
                tiles = tiles + Tile(nextKey, cell, value)
                nextKey += 1
            }
        }
    }

    override fun legalActions(state: GameState): List<Action> {
        state as SlideState
        if (state.over) return emptyList()
        return directions.filter { slide(state.tiles, it) != null }.map { Action.Slide(it) }
    }

    override fun tiles(state: GameState): List<TileView> = views((state as SlideState).tiles)

    private fun views(tiles: List<Tile>) = tiles.map { TileView(it.key, layout.cells[it.cell].id, it.value) }

    override fun status(state: GameState): Status =
        Status(timeLeftMillis = (state as SlideState).ticksLeft?.let { it * TICK_MILLIS })

    override fun isStarted(state: GameState): Boolean = (state as SlideState).moves > 0

    override fun encode(state: GameState): String {
        state as SlideState
        val tiles = state.tiles.map {
            JSONObject().put("key", it.key).put("cell", layout.cells[it.cell].id).put("value", it.value)
        }
        val clock = state.ticksLeft?.let { arrayOf<Pair<String, Any>>("left" to it) } ?: emptyArray()
        return writeSaved(
            id,
            "score" to state.score,
            "rng" to state.rng.toUInt().toLong(),
            "nextId" to state.nextKey,
            "won" to state.won,
            "over" to state.over,
            "moves" to state.moves,
            "tiles" to JSONArray(tiles),
            *clock,
        )
    }

    override fun decode(text: String): GameState? = readSaved(text, id) { data ->
        val clock = if (clockTicks == null) emptyArray() else arrayOf("left")
        data.only("score", "rng", "nextId", "won", "over", "moves", "tiles", *clock)
        val state = SlideState(
            score = data.count("score"),
            rng = data.count("rng", MAX_KEY).toInt(),
            nextKey = data.count("nextId", MAX_KEY),
            won = data.flag("won"),
            over = data.flag("over"),
            moves = data.count("moves"),
            tiles = data.list("tiles").map(::readTile),
            ticksLeft = clockTicks?.let { data.count("left", it.toLong()).toInt() },
        )
        demand(state.tiles.all { it.key < state.nextKey })
        demand(state.tiles.distinctBy { it.key }.size == state.tiles.size)
        demand(state.tiles.distinctBy { it.cell }.size == state.tiles.size)
        demand(goal != null || !state.won)
        demand(state.moves > 0 || state.ticksLeft == clockTicks)
        demand(state.over == hasEnded(state.tiles, state.ticksLeft))
        state
    }

    private fun readTile(data: Any?): Tile {
        data as JSONObject
        data.only("key", "cell", "value")
        return Tile(data.count("key"), indexOf.getValue(data.opt("cell") as String), data.tileValue("value"))
    }
}
