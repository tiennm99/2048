package com.miti99.twopoweleven.game

import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener

/** Names the mode in every saved game, because some modes could read each other's states. */
private const val MODE = "mode"

/** Limit of random states and of tile keys. */
internal const val MAX_KEY = 0xffff_ffffL

/** Says that saved data cannot be a game. Never leaves [readSaved]. */
private class BadData : Exception()

/** Ends the reading of a saved game unless [ok]. */
internal fun demand(ok: Boolean) {
    if (!ok) throw BadData()
}

internal fun writeSaved(id: ModeId, vararg fields: Pair<String, Any>): String {
    val data = JSONObject().put(MODE, id.key)
    for ((name, value) in fields) data.put(name, value)
    return data.toString()
}

/** Reads a saved game with [read], which may throw on anything unexpected; the answer is null then. */
internal fun <T> readSaved(text: String, id: ModeId, read: (JSONObject) -> T): T? = try {
    val tokener = JSONTokener(text)
    val data = tokener.nextValue() as JSONObject
    demand(tokener.nextClean() == '\u0000' && data.opt(MODE) == id.key)
    data.remove(MODE)
    read(data)
} catch (_: Exception) {
    null
} catch (_: StackOverflowError) {
    // Data nested without end.
    null
}

/** Fails unless the object has exactly these fields. */
internal fun JSONObject.only(vararg names: String): JSONObject {
    demand(length() == names.size && names.all(::has))
    return this
}

/** Reads a whole number from 0 to [max]. A number in quotes or with a decimal point is refused. */
internal fun JSONObject.count(name: String, max: Long = MAX_EXACT): Long {
    val value = when (val found = opt(name)) {
        is Int -> found.toLong()
        is Long -> found
        else -> throw BadData()
    }
    demand(value in 0..max)
    return value
}

/** Reads the value of a tile, a power of two from 2 up. */
internal fun JSONObject.tileValue(name: String): Long {
    val value = count(name)
    demand(value >= 2 && value.countOneBits() == 1)
    return value
}

internal fun JSONObject.flag(name: String): Boolean = opt(name) as Boolean

internal fun JSONObject.list(name: String): List<Any?> = (opt(name) as JSONArray).toItems()

internal fun JSONArray.toItems(): List<Any?> = List(length(), ::opt)
