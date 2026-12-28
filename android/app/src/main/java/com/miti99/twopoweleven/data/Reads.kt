package com.miti99.twopoweleven.data

import android.util.Log
import java.io.IOException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.retryWhen

/**
 * Reads again after a failure, with longer and longer pauses. A failed read must never pass for an empty
 * file: what is then saved would replace the real data.
 */
internal fun <T> Flow<T>.retryReads(tag: String, times: Long = Long.MAX_VALUE): Flow<T> = retryWhen { error, attempt ->
    if (error !is IOException || attempt >= times) return@retryWhen false
    Log.w(tag, "Cannot read, trying again", error)
    delay(FIRST_PAUSE_MILLIS shl attempt.coerceAtMost(LONGEST_PAUSE).toInt())
    true
}

private const val FIRST_PAUSE_MILLIS = 100L

/** How often the pause doubles. */
private const val LONGEST_PAUSE = 6L
