package com.miti99.twopoweleven.game

import org.json.JSONArray
import org.json.JSONObject

/** Ids of the directions in the web version. */
val WEB_DIRECTIONS = mapOf(
    Direction.LEFT to "left",
    Direction.RIGHT to "right",
    Direction.UP to "up",
    Direction.DOWN to "down",
    Direction.UP_LEFT to "up-left",
    Direction.UP_RIGHT to "up-right",
    Direction.DOWN_LEFT to "down-left",
    Direction.DOWN_RIGHT to "down-right",
    Direction.FRONT to "z-",
    Direction.BACK to "z+",
)

/** Every action of a mode but the tick, legal or not. */
fun GameMode.allActions(): List<Action> =
    if (id == ModeId.SHOOTER) List(5) { Action.Shoot(it) } else directions.map { Action.Slide(it) }

/** Writes a saved sliding game with tiles given as cell to value, keyed in their order. */
fun slideJson(mode: ModeId, vararg tiles: Pair<String, Long>, change: JSONObject.() -> Unit = {}): String {
    val list = tiles.mapIndexed { index, (cell, value) -> tileJson(index + 1L, cell, value) }
    val data = JSONObject()
        .put("mode", mode.key).put("score", 0).put("rng", 1).put("nextId", tiles.size + 1)
        .put("won", false).put("over", false).put("moves", 5).put("tiles", JSONArray(list))
    if (mode == ModeId.RUSH) data.put("left", 100)
    return data.apply(change).toString()
}

fun tileJson(key: Any, cell: Any, value: Any): JSONObject =
    JSONObject().put("key", key).put("cell", cell).put("value", value)

fun blockJson(id: Any, value: Any): JSONObject = JSONObject().put("id", id).put("value", value)

/** Writes a saved shooter game with lanes of values from the ceiling down; ids follow the lanes. */
fun shooterJson(lanes: List<List<Long>>, current: Long, next: Long, change: JSONObject.() -> Unit = {}): String {
    var id = 0L
    val placed = lanes.map { lane -> JSONArray(lane.map { blockJson(++id, it) }) }
    return JSONObject()
        .put("mode", ModeId.SHOOTER.key).put("lanes", JSONArray(placed))
        .put("current", blockJson(++id, current)).put("next", blockJson(++id, next))
        .put("best", lanes.flatten().maxOrNull() ?: 0L).put("score", 0).put("rng", 1).put("nextId", id + 1)
        .put("over", false).apply(change).toString()
}

fun GameMode.read(text: String): GameState = requireNotNull(decode(text)) { "refused $text" }

/** Values on the board by cell. */
fun GameMode.values(state: GameState): Map<String, Long> = tiles(state).associate { it.cell to it.value }

/** Fails unless the frames of a turn lead from the board before to the board after without a gap. */
fun GameMode.requireSoundFrames(before: GameState, turn: Turn) {
    val places = (layout.cells + layout.launchCells).map { it.id }.toSet()
    val boardCells = layout.cells.map { it.id }.toSet()
    val known = mutableMapOf<Long, TileView>()
    tiles(before).associateByTo(known) { it.key }
    for ((index, frame) in turn.frames.withIndex()) {
        val keys = frame.tiles.map { it.key }.toSet()
        val gone = frame.gone.map { it.key }.toSet()
        require(keys.size == frame.tiles.size && gone.size == frame.gone.size) { "a key twice" }
        require(frame.tiles.map { it.cell }.toSet().size == frame.tiles.size) { "two tiles in a cell" }
        require((frame.tiles.map { it.cell } + frame.gone.map { it.cell } + frame.gains.map { it.cell }).all { it in places })
        require(gone.all { it in known } && gone.none { it in keys }) { "an unknown tile left, or it stayed" }
        require(known.keys.all { it in keys || it in gone }) { "a tile vanished without a word" }
        val added = keys - known.keys
        if (id == ModeId.SHOOTER) {
            require(added == if (index == 0) setOf(status(before).currentKey) else emptySet<Long>())
        } else {
            require(added.isEmpty() || (index > 0 && index == turn.frames.lastIndex))
        }
        val valueAt = frame.tiles.associate { it.cell to it.value }
        require(frame.gains.all { valueAt[it.cell] == it.points }) { "a gain away from its tile" }
        known.clear()
        frame.tiles.associateByTo(known) { it.key }
    }
    require(known.values.toList() == tiles(turn.state)) { "the last frame is not the board" }
    require(known.values.all { it.cell in boardCells })
    val gained = turn.frames.sumOf { frame -> frame.gains.sumOf { it.points } }
    require(turn.state.score == minOf(MAX_EXACT, before.score + gained)) { "the gains are not the score" }
}
