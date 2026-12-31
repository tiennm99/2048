package com.miti99.twopoweleven.data

import java.io.File
import java.io.IOException
import java.io.OutputStream
import kotlin.math.abs

/** An app that was given a picture may still be reading it for a while, such as one that uploads it. */
private const val KEEP_MILLIS = 60 * 60 * 1000L

/**
 * Pictures that are given to other apps. Every one has its own file, so that none changes under an app that still
 * reads it, and an old one is removed. Used off the main thread.
 *
 * @param folder The folder named in `res/xml/shared_pictures.xml`.
 */
class SharedPictures(private val folder: File, private val now: () -> Long = System::currentTimeMillis) {
    /** Keeps what [write] writes. Nothing is left of a picture that fails. */
    @Synchronized
    @Throws(IOException::class)
    fun save(write: (OutputStream) -> Unit): File {
        removeOld()
        if (!folder.isDirectory && !folder.mkdirs()) throw IOException("No folder for pictures")
        val time = now()
        val file = generateSequence(time) { it + 1 }.map { File(folder, "2048-$it.png") }.first { !it.exists() }
        try {
            file.outputStream().use(write)
        } catch (failure: Exception) {
            file.delete()
            throw failure
        }
        file.setLastModified(time)
        return file
    }

    /** A file from the future is old too: the clock was changed, and it might stay for years. */
    @Synchronized
    fun removeOld() {
        folder.listFiles()?.forEach { if (abs(now() - it.lastModified()) > KEEP_MILLIS) it.delete() }
    }

    @Synchronized
    fun clear() {
        folder.listFiles()?.forEach { it.delete() }
    }
}
