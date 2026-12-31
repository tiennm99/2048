package com.miti99.twopoweleven.game

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_-"

/** Replays games recorded from the web version; `scripts/golden-games.js` writes them and explains the format. */
class GoldenGamesTest {
    @Test fun classic() { replay(ModeId.CLASSIC) }

    @Test fun small() { replay(ModeId.SMALL) }

    @Test fun medium() { replay(ModeId.MEDIUM) }

    @Test fun large() { replay(ModeId.LARGE) }

    @Test fun huge() { replay(ModeId.HUGE) }

    @Test fun hex() { replay(ModeId.HEX) }

    @Test fun largeHex() { replay(ModeId.HEX_LARGE) }

    @Test fun cube() { replay(ModeId.CUBE) }

    @Test fun rush() { replay(ModeId.RUSH) }

    @Test
    fun shooter() {
        val seen = replay(ModeId.SHOOTER)
        assertTrue("no shot into a full lane", seen.launched > 0)
        assertTrue("no blocks leave", seen.retired > 0)
        assertTrue("no waiting block grows", seen.raised > 0)
    }

    /** Things that must happen somewhere in the games of a mode, or they would prove little. */
    private class Seen {
        var won = false
        var over = false
        var merges = 0
        var launched = 0
        var retired = 0
        var raised = 0
    }

    private fun replay(id: ModeId): Seen {
        val mode = Modes.of(id)
        val text = requireNotNull(javaClass.getResource("/golden/${id.key}.json")).readText()
        val data = JSONObject(text)
        assertEquals(data.getJSONArray("cells").toList(), mode.layout.cells.map { it.id })
        val names = mode.allActions().map {
            if (it is Action.Slide) WEB_DIRECTIONS.getValue(it.direction) else (it as Action.Shoot).lane.toString()
        }
        assertEquals(data.getJSONArray("actions").toList(), names)

        val seen = Seen()
        for (game in data.getJSONArray("games").toItems()) replayGame(mode, game as JSONObject, seen)
        assertTrue("no game ends", seen.over)
        assertTrue("no game is won", seen.won || mode.goal == null)
        assertTrue("few merges", seen.merges > 50)
        return seen
    }

    private fun replayGame(mode: GameMode, game: JSONObject, seen: Seen) {
        val states = game.getJSONArray("states")
        val actions = game.getString("actions")
        assertEquals(actions.length + 1, states.length())
        var state = if (game.isNull("start")) mode.newGame(game.getLong("seed")) else mode.read(startJson(mode, game.getString("start")))
        requireExact(mode, "${game["name"]} start", states.getString(0), state)
        for ((index, name) in actions.withIndex()) {
            val step = "${game["name"]}, action ${index + 1}"
            val before = write(mode, state)
            val action = if (name == 't') Action.Tick else mode.allActions()[name.digitToInt()]
            val turn = mode.play(state, action)
            assertNotNull(step, turn)
            assertEquals("$step changed the state before it", before, write(mode, state))
            mode.requireSoundFrames(state, turn!!)
            val waiting = mode.status(state).next
            state = turn.state
            // The next block becomes the current one, larger when it is too small for the board by then.
            if (waiting != null && mode.status(state).current!! > waiting) seen.raised += 1
            requireExact(mode, step, states.getString(index + 1), state)
            seen.merges += turn.frames.sumOf { it.gains.size }
            seen.launched += turn.frames.count { frame -> frame.tiles.any { it.cell.startsWith("launch") } }
            seen.retired += turn.frames.count { it.gains.isEmpty() && it.gone.isNotEmpty() }
            seen.won = seen.won || state.won
            seen.over = seen.over || state.over
        }
    }

    /** Compares a state with the recorded one, legal actions included, and saves and reads it once. */
    private fun requireExact(mode: GameMode, step: String, expected: String, state: GameState) {
        assertEquals(step, expected, write(mode, state))
        val legal = mode.legalActions(state)
        for (action in mode.allActions()) if (action !in legal) assertNull(step, mode.play(state, action))
        assertEquals(step, state, mode.decode(mode.encode(state)))
    }

    private fun write(mode: GameMode, state: GameState): String {
        val cells = mode.layout.cells.map { it.id }
        val tiles = mode.tiles(state).joinToString(",") { writeTile(cells.indexOf(it.cell), it.value, it.key) }
        val legal = mode.legalActions(state).joinToString("") { mode.allActions().indexOf(it).toString() }
        val head = when (state) {
            is SlideState -> listOf(
                state.score, state.rng.toUInt(), state.nextKey, flags(state.won, state.over), state.moves, state.ticksLeft ?: "-",
            )
            is ShooterState -> listOf(
                state.score, state.rng.toUInt(), state.nextId, flags(state.over), state.largest,
                writeTile(0, state.current.value, state.current.id), writeTile(0, state.next.value, state.next.id),
            )
            else -> error("unknown state")
        }
        return (head + tiles + legal).joinToString(" ")
    }

    private fun flags(vararg flags: Boolean) = flags.joinToString("") { if (it) "1" else "0" }

    private fun writeTile(cell: Int, value: Long, key: Long) =
        "${DIGITS[cell]}${DIGITS[value.countTrailingZeroBits()]}${key.toString(36)}"

    /** Turns a recorded state into a saved game. */
    private fun startJson(mode: GameMode, line: String): String {
        val fields = line.split(' ')
        val data = JSONObject().put("mode", mode.id.key)
            .put("score", fields[0].toLong()).put("rng", fields[1].toLong()).put("nextId", fields[2].toLong())
        val isShooter = mode.id == ModeId.SHOOTER
        val tiles = fields[if (isShooter) 7 else 6].split(',').map {
            Triple(mode.layout.cells[DIGITS.indexOf(it[0])].id, 1L shl DIGITS.indexOf(it[1]), it.drop(2).toLong(36))
        }
        if (isShooter) {
            val lanes = List(5) { lane ->
                JSONArray(tiles.filter { it.first.startsWith("$lane,") }.map { (_, value, id) -> blockJson(id, value) })
            }
            val (current, next) = fields.slice(5..6).map { blockJson(it.drop(2).toLong(36), 1L shl DIGITS.indexOf(it[1])) }
            data.put("lanes", JSONArray(lanes)).put("current", current).put("next", next)
                .put("best", fields[4].toLong()).put("over", fields[3] == "1")
        } else {
            data.put("won", fields[3][0] == '1').put("over", fields[3][1] == '1').put("moves", fields[4].toLong())
                .put("tiles", JSONArray(tiles.map { (cell, value, key) -> tileJson(key, cell, value) }))
            if (fields[5] != "-") data.put("left", fields[5].toInt())
        }
        return data.toString()
    }
}
