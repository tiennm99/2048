package com.miti99.twopoweleven

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.emptyPreferences
import java.io.IOException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/** Preferences in memory. A new repository on the same store stands for a restarted app. */
class InMemoryDataStore(private val writeMillis: Long = 0) : DataStore<Preferences> {
    private val state = MutableStateFlow(emptyPreferences())
    private val lock = Mutex()
    var writes = 0
        private set
    var failNext = false

    /** Every write fails, as on a full disk. */
    var failing = false

    /** So many reads fail before one works. */
    var failReads = 0

    override val data: Flow<Preferences> = flow {
        if (failReads > 0) {
            failReads -= 1
            throw IOException("cannot read")
        }
        emitAll(state)
    }
    val current: Preferences get() = state.value

    override suspend fun updateData(transform: suspend (t: Preferences) -> Preferences): Preferences = lock.withLock {
        val next = transform(state.value)
        delay(writeMillis)
        if (failNext || failing) {
            failNext = false
            throw IOException("disk full")
        }
        writes += 1
        state.value = next
        next
    }
}
