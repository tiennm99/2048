package com.miti99.twopoweleven.game

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class SavedGamesTest {
    private val classic = Modes.of(ModeId.CLASSIC)
    private val rush = Modes.of(ModeId.RUSH)
    private val shooter = Modes.of(ModeId.SHOOTER)

    private fun classicJson(change: JSONObject.() -> Unit = {}) =
        slideJson(ModeId.CLASSIC, "0,0" to 2, "3,2" to 4, change = change)

    private fun rushJson(change: JSONObject.() -> Unit = {}) = slideJson(ModeId.RUSH, "0,0" to 2, "3,2" to 4, change = change)

    private fun shotJson(change: JSONObject.() -> Unit = {}) =
        shooterJson(listOf(listOf(8, 4), listOf(16), listOf(), listOf(), listOf()), 2, 32, change)

    /** A board on which nothing can move. */
    private val stuck = Array(16) { "${it % 4},${it / 4}" to if ((it % 4 + it / 4) % 2 == 0) 2L else 4L }

    @Test
    fun soundSavesAreRead() {
        assertNotNull(classic.decode(classicJson()))
        assertNotNull(rush.decode(rushJson()))
        assertNotNull(shooter.decode(shotJson()))
        assertNotNull(classic.decode(slideJson(ModeId.CLASSIC, *stuck) { put("over", true) }))
        assertNotNull(rush.decode(rushJson { put("left", 0).put("over", true) }))
    }

    @Test
    fun everyModeReadsOnlyItsOwnGames() {
        for (id in ModeId.entries) {
            val state = Modes.of(id).newGame(11)
            val text = Modes.of(id).encode(state)
            for (other in ModeId.entries) assertEquals(if (other == id) state else null, Modes.of(other).decode(text))
        }
    }

    @Test
    fun textThatIsNotAGameIsRefused() {
        val whole = classicJson()
        val texts = listOf(
            "", " ", "null", "true", "5", "\"text\"", "[]", "{}", "{", "}", "[[[", "{\"mode\":\"classic-4x4\"}",
            "$whole x", "$whole$whole", "[$whole]", "[".repeat(200_000), "{\"a\":".repeat(200_000),
        ) + whole.indices.map { whole.take(it) }
        for (id in ModeId.entries) for (text in texts) assertNull(text.take(80), Modes.of(id).decode(text))
    }

    private fun refuse(mode: GameMode, saves: Map<String, String>) {
        for ((why, text) in saves) assertNull(why, mode.decode(text))
    }

    private fun JSONObject.tiles(vararg tiles: Any) = put("tiles", JSONArray(tiles.toList()))

    @Test
    fun brokenSlidingGamesAreRefused() {
        val good = tileJson(1, "0,0", 2)
        refuse(
            classic,
            mapOf(
                "no mode" to classicJson { remove("mode") },
                "mode of another type" to classicJson { put("mode", 4) },
                "field missing" to classicJson { remove("moves") },
                "field too many" to classicJson { put("extra", 1) },
                "clock in a mode without one" to classicJson { put("left", 10) },
                "score negative" to classicJson { put("score", -1) },
                "score too large" to classicJson { put("score", MAX_EXACT + 1) },
                "score beyond all numbers" to classicJson().replace("\"score\":0", "\"score\":99999999999999999999"),
                "score in quotes" to classicJson { put("score", "5") },
                "score with a fraction" to classicJson { put("score", 1.5) },
                "score null" to classicJson { put("score", JSONObject.NULL) },
                "generator negative" to classicJson { put("rng", -1) },
                "generator too large" to classicJson { put("rng", 1L shl 32) },
                "next key too large" to classicJson { put("nextId", 1L shl 32) },
                "next key in use" to classicJson { put("nextId", 2) },
                "moves negative" to classicJson { put("moves", -3) },
                "flag as a number" to classicJson { put("won", 1) },
                "flag in quotes" to classicJson { put("over", "false") },
                "over although a move is left" to classicJson { put("over", true) },
                "not over although stuck" to slideJson(ModeId.CLASSIC, *stuck),
                "tiles not a list" to classicJson { put("tiles", JSONObject()) },
                "tiles null" to classicJson { put("tiles", JSONObject.NULL) },
                "tile not an object" to classicJson { tiles(good, 5) },
                "tile null" to classicJson { tiles(good, JSONObject.NULL) },
                "tile with a tag" to classicJson { tiles(tileJson(1, "0,0", 2).put("tag", 1)) },
                "tile without a key" to classicJson { tiles(JSONObject().put("cell", "0,0").put("value", 2)) },
                "same key twice" to classicJson { tiles(good, tileJson(1, "1,0", 2)) },
                "same cell twice" to classicJson { tiles(good, tileJson(2, "0,0", 4)) },
                "cell off the board" to classicJson { tiles(tileJson(1, "4,0", 2)) },
                "cell as a number" to classicJson { tiles(tileJson(1, 0, 2)) },
                "key negative" to classicJson { tiles(tileJson(-1, "0,0", 2)) },
                "value 0" to classicJson { tiles(tileJson(1, "0,0", 0)) },
                "value 1" to classicJson { tiles(tileJson(1, "0,0", 1)) },
                "value 6" to classicJson { tiles(tileJson(1, "0,0", 6)) },
                "value negative" to classicJson { tiles(tileJson(1, "0,0", Long.MIN_VALUE)) },
                "value too large" to classicJson { tiles(tileJson(1, "0,0", 1L shl 53)) },
                "value next to a power of two" to classicJson { tiles(tileJson(1, "0,0", (1L shl 49) + 1)) },
            ),
        )
        refuse(
            rush,
            mapOf(
                "clock missing" to rushJson { remove("left") },
                "clock negative" to rushJson { put("left", -1) },
                "clock above a minute" to rushJson { put("left", 601) },
                "clock ran before the first move" to rushJson { put("moves", 0) },
                "no time but not over" to rushJson { put("left", 0) },
                "won without a goal" to rushJson { put("won", true) },
            ),
        )
    }

    @Test
    fun brokenShooterGamesAreRefused() {
        val empty = List(5) { emptyList<Long>() }
        refuse(
            shooter,
            mapOf(
                "field missing" to shotJson { remove("best") },
                "field too many" to shotJson { put("won", false) },
                "four lanes" to shooterJson(empty.drop(1), 2, 2),
                "six lanes" to shooterJson(empty.plusElement(emptyList()), 2, 2),
                "lanes not a list" to shotJson { put("lanes", 5) },
                "lane null" to shotJson { put("lanes", JSONArray(List(5) { JSONObject.NULL })) },
                "eight blocks in a lane" to shooterJson(empty.drop(1).plusElement(List(8) { 2L shl it }), 2, 2),
                "equal neighbours in a lane" to shooterJson(empty.drop(1).plusElement(listOf(4, 4)), 2, 2),
                "equal neighbours across lanes" to shooterJson(empty.drop(2) + listOf(listOf(4L), listOf(4L)), 2, 2),
                "largest block too large" to shotJson { put("best", 32) },
                "largest block too small" to shotJson { put("best", 8) },
                "largest block odd" to shotJson { put("best", 17) },
                "current missing" to shotJson { put("current", JSONObject.NULL) },
                "current not a new block" to shotJson { put("current", blockJson(4, 64)) },
                "next not a new block" to shotJson { put("next", blockJson(5, 3)) },
                "current with the key of a block" to shotJson { put("current", blockJson(1, 2)) },
                "next with the key of the current one" to shotJson { put("next", blockJson(4, 2)) },
                "key not used yet" to shotJson { put("nextId", 5) },
                "next key too large" to shotJson { put("nextId", 1L shl 32) },
                "block below the smallest one in play" to shooterJson(listOf(listOf(4096L, 2L)) + empty.drop(1), 8, 8),
                "waiting block below the smallest one" to shooterJson(listOf(listOf(4096L)) + empty.drop(1), 4, 8),
                "over although a lane is open" to shotJson { put("over", true) },
                "score negative" to shotJson { put("score", -2) },
                "generator too large" to shotJson { put("rng", 1L shl 32) },
            ),
        )
    }
}
