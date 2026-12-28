package com.miti99.twopoweleven.game

import org.json.JSONArray
import org.json.JSONObject

private const val LANES = 5
private const val ROWS = 7

/** Block to reach. A merge of many blocks can jump over it. */
private const val GOAL = 2048L

/** Room between the last row and the launch cells. */
private const val LAUNCH_GAP = 0.35f

/** New blocks are the smallest block in play times one of these, each equally likely. */
private val SPAWN_STEPS = listOf(1L, 2L, 4L, 8L, 16L)

/** The largest block is this many times the smallest one in play, so 2s leave once 2048 is made. */
private const val REACH = 512

/** The smallest block in play never grows past this; without a limit a careful game could go on for ever. */
private const val MAX_FLOOR = 1024L

internal data class Block(val id: Long, val value: Long)

/** Blocks of every lane, the one at the ceiling first. */
internal typealias Lanes = List<List<Block>>

/** [largest] is 0 before the first shot, and a block can only leave inside a larger one, so it is always there. */
internal data class ShooterState(
    val lanes: Lanes,
    val current: Block,
    val next: Block,
    override val largest: Long,
    override val score: Long,
    val rng: Int,
    val nextId: Long,
    override val over: Boolean,
) : GameState {
    /** Follows from the largest block, which never gets smaller. */
    override val won: Boolean get() = largest >= GOAL
}

/**
 * Blocks are shot up into lanes and hang from the ceiling. Every group of equal neighbours merges into one
 * block, and the smallest blocks leave as the largest one grows.
 */
internal object ShooterMode : GameMode {
    override val id = ModeId.SHOOTER
    override val layout = BoardLayout(
        width = LANES.toFloat(),
        height = ROWS + LAUNCH_GAP + 1,
        shape = CellShape.SQUARE,
        cells = List(LANES * ROWS) {
            val place = Place(it % LANES, it / LANES)
            Cell(place.cell, place.lane + 0.5f, place.row + 0.5f)
        },
        launchCells = List(LANES) { Cell(Place(it, ROWS).cell, it + 0.5f, ROWS + LAUNCH_GAP + 0.5f) },
    )
    override val directions: List<Direction> = emptyList()
    override val goal: Long = GOAL
    override val clockMillis: Long? = null

    private data class Place(val lane: Int, val row: Int) {
        /** A block shot into a full lane waits in the launch cell until it has merged. */
        val cell get() = if (row < ROWS) "$lane,$row" else "launch,$lane"
    }

    /** Smallest block in play when the largest one is [best]. */
    private fun floorOf(best: Long) = (best / REACH).coerceIn(2, MAX_FLOOR)

    private fun largestOf(lanes: Lanes) = lanes.maxOf { blocks -> blocks.maxOfOrNull { it.value } ?: 0 }

    private fun drawValue(rng: Rng, best: Long) = SPAWN_STEPS[rng.below(SPAWN_STEPS.size)] * floorOf(best)

    override fun newGame(seed: Long): GameState {
        val rng = Rng(seed.toInt())
        return ShooterState(
            lanes = List(LANES) { emptyList() },
            current = Block(1, drawValue(rng, 0)),
            next = Block(2, drawValue(rng, 0)),
            largest = 0,
            score = 0,
            rng = rng.state,
            nextId = 3,
            over = false,
        )
    }

    /** A lane takes a block when it has room or when its lowest block is equal. */
    private fun canShoot(lanes: Lanes, lane: Int, value: Long): Boolean {
        val blocks = lanes.getOrNull(lane) ?: return false
        return blocks.size < ROWS || blocks.last().value == value
    }

    private fun isStuck(lanes: Lanes, value: Long) = lanes.indices.none { canShoot(lanes, it, value) }

    override fun play(state: GameState, action: Action): Turn? {
        state as ShooterState
        if (action !is Action.Shoot || state.over) return null
        if (!canShoot(state.lanes, action.lane, state.current.value)) return null
        val landed = state.lanes.mapIndexed { lane, blocks -> if (lane == action.lane) blocks + state.current else blocks }
        val settling = Settling(landed, floorOf(state.largest), state.current.id)
        settling.run()
        val best = largestOf(settling.lanes)
        val rng = Rng(state.rng)
        val drawn = drawValue(rng, best)
        val current = state.next.copy(value = maxOf(state.next.value, floorOf(best)))
        val next = ShooterState(
            lanes = settling.lanes,
            current = current,
            next = Block(state.nextId, drawn),
            largest = best,
            score = minOf(MAX_EXACT, state.score + settling.gained),
            rng = rng.state,
            nextId = state.nextId + 1,
            over = isStuck(settling.lanes, current.value),
        )
        return Turn(next, settling.frames)
    }

    /** Merges until nothing can, and lets small blocks leave whenever the largest one has grown enough. */
    private class Settling(var lanes: Lanes, private var floor: Long, private var active: Long?) {
        val frames = mutableListOf(Frame(views(lanes)))
        var gained = 0L
            private set

        fun run() {
            while (true) {
                // The block just shot or merged goes first; then whatever sliding brought together.
                val group = active?.let { groupAt(lanes, locate(it)) }?.takeIf { it.size > 1 } ?: firstGroup(lanes)
                if (group != null) {
                    merge(group)
                    continue
                }
                val raised = floorOf(largestOf(lanes))
                if (raised <= floor) return
                floor = raised
                retire()
                active = null
            }
        }

        private fun locate(id: Long): Place {
            val lane = lanes.indexOfFirst { blocks -> blocks.any { it.id == id } }
            return Place(lane, lanes[lane].indexOfFirst { it.id == id })
        }

        /** Merges a group into its first block and lets every lane slide up. */
        private fun merge(group: List<Place>) {
            val blocks = group.map { lanes[it.lane][it.row] }
            val kept = blocks.first()
            val absorbed = blocks.drop(1).map { it.id }
            val value = absorbed.fold(kept.value) { sum, _ -> minOf(MAX_VALUE, sum * 2) }
            lanes = lanes.map { lane ->
                lane.filter { it.id !in absorbed }.map { if (it.id == kept.id) it.copy(value = value) else it }
            }
            active = kept.id
            gained += value
            // Merging and sliding up is one movement, so the absorbed blocks go where the kept one ends.
            val cell = locate(kept.id).cell
            frames += Frame(views(lanes), absorbed.map { GoneTile(it, cell) }, listOf(Gain(cell, value)))
        }

        /** Takes every block below the floor off the board and lets the lanes slide up. */
        private fun retire() {
            val gone = lanes.flatMapIndexed { lane, blocks ->
                blocks.withIndex().filter { it.value.value < floor }
                    .map { (row, block) -> GoneTile(block.id, Place(lane, row).cell) }
            }
            if (gone.isEmpty()) return
            lanes = lanes.map { blocks -> blocks.filter { it.value >= floor } }
            frames += Frame(views(lanes), gone)
        }
    }

    /** Finds every equal block connected to a place, itself first, nearest ones first. */
    private fun groupAt(lanes: Lanes, start: Place): List<Place> {
        val value = lanes[start.lane][start.row].value
        val group = mutableListOf(start)
        var index = 0
        while (index < group.size) {
            val (lane, row) = group[index++]
            for (place in listOf(Place(lane, row - 1), Place(lane - 1, row), Place(lane + 1, row), Place(lane, row + 1))) {
                if (lanes.getOrNull(place.lane)?.getOrNull(place.row)?.value == value && place !in group) group += place
            }
        }
        return group
    }

    /** Finds the first group that can merge, reading rows from the top and lanes from the left. */
    private fun firstGroup(lanes: Lanes): List<Place>? {
        for (row in 0..ROWS) {
            for (lane in 0 until LANES) {
                if (row >= lanes[lane].size) continue
                val group = groupAt(lanes, Place(lane, row))
                if (group.size > 1) return group
            }
        }
        return null
    }

    override fun legalActions(state: GameState): List<Action> {
        state as ShooterState
        return lanesFor(state).map { Action.Shoot(it) }
    }

    private fun lanesFor(state: ShooterState) =
        if (state.over) emptyList() else state.lanes.indices.filter { canShoot(state.lanes, it, state.current.value) }

    override fun tiles(state: GameState): List<TileView> = views((state as ShooterState).lanes)

    private fun views(lanes: Lanes) = lanes.flatMapIndexed { lane, blocks ->
        blocks.mapIndexed { row, block -> TileView(block.id, Place(lane, row).cell, block.value) }
    }

    override fun status(state: GameState): Status {
        state as ShooterState
        return Status(
            current = state.current.value,
            next = state.next.value,
            currentKey = state.current.id,
            nextKey = state.next.id,
        )
    }

    override fun isStarted(state: GameState): Boolean = state.largest > 0

    override fun encode(state: GameState): String {
        state as ShooterState
        return writeSaved(
            id,
            "lanes" to JSONArray(state.lanes.map { blocks -> JSONArray(blocks.map(::write)) }),
            "current" to write(state.current),
            "next" to write(state.next),
            "best" to state.largest,
            "score" to state.score,
            "rng" to state.rng.toUInt().toLong(),
            "nextId" to state.nextId,
            "over" to state.over,
        )
    }

    private fun write(block: Block) = JSONObject().put("id", block.id).put("value", block.value)

    override fun decode(text: String): GameState? = readSaved(text, id) { data ->
        data.only("lanes", "current", "next", "best", "score", "rng", "nextId", "over")
        val state = ShooterState(
            lanes = data.list("lanes").map { lane -> (lane as JSONArray).toItems().map(::readBlock) },
            current = readBlock(data.opt("current")),
            next = readBlock(data.opt("next")),
            largest = data.count("best"),
            score = data.count("score"),
            rng = data.count("rng", MAX_KEY).toInt(),
            nextId = data.count("nextId", MAX_KEY),
            over = data.flag("over"),
        )
        val waiting = listOf(state.current, state.next)
        val blocks = state.lanes.flatten() + waiting
        val floor = floorOf(state.largest)
        demand(state.lanes.size == LANES && state.lanes.all { it.size <= ROWS })
        demand(state.largest == largestOf(state.lanes))
        demand(blocks.all { it.id < state.nextId && it.value >= floor })
        demand(waiting.all { block -> SPAWN_STEPS.any { it * floor == block.value } })
        demand(blocks.distinctBy { it.id }.size == blocks.size)
        demand(firstGroup(state.lanes) == null)
        demand(state.over == isStuck(state.lanes, state.current.value))
        state
    }

    private fun readBlock(data: Any?): Block {
        data as JSONObject
        data.only("id", "value")
        return Block(data.count("id"), data.tileValue("value"))
    }
}
