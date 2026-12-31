package com.miti99.twopoweleven.ui.common

import android.content.res.Resources
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Shader
import android.graphics.Typeface
import android.util.LruCache
import androidx.annotation.DrawableRes
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.graphics.createBitmap
import androidx.core.graphics.scale
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.game.CellShape
import com.miti99.twopoweleven.play.tileText
import kotlin.math.ceil
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

private val SQUARES = intArrayOf(
    R.drawable.tile_sq_01, R.drawable.tile_sq_02, R.drawable.tile_sq_03, R.drawable.tile_sq_04, R.drawable.tile_sq_05,
    R.drawable.tile_sq_06, R.drawable.tile_sq_07, R.drawable.tile_sq_08, R.drawable.tile_sq_09, R.drawable.tile_sq_10,
    R.drawable.tile_sq_11, R.drawable.tile_sq_12, R.drawable.tile_sq_13, R.drawable.tile_sq_14, R.drawable.tile_sq_15,
    R.drawable.tile_sq_16, R.drawable.tile_sq_17,
)
private val HEXAGONS = intArrayOf(
    R.drawable.tile_hex_01, R.drawable.tile_hex_02, R.drawable.tile_hex_03, R.drawable.tile_hex_04, R.drawable.tile_hex_05,
    R.drawable.tile_hex_06, R.drawable.tile_hex_07, R.drawable.tile_hex_08, R.drawable.tile_hex_09, R.drawable.tile_hex_10,
    R.drawable.tile_hex_11, R.drawable.tile_hex_12, R.drawable.tile_hex_13, R.drawable.tile_hex_14, R.drawable.tile_hex_15,
    R.drawable.tile_hex_16, R.drawable.tile_hex_17,
)

/** Decoded pictures of one tile shape, without numbers. */
class TileArt(val blocks: List<Bitmap>, val socket: Bitmap)

/** Decodes pictures off the main thread and keeps them. */
class Pictures(private val resources: Resources) {
    private val lock = Mutex()
    private val tiles = HashMap<CellShape, TileArt>()

    /** Kept by size in kilobytes; pictures in graphics memory report their size too. */
    private val large = object : LruCache<String, ImageBitmap>(24 * 1024) {
        override fun sizeOf(key: String, value: ImageBitmap) = value.width * value.height / 256
    }

    suspend fun tiles(shape: CellShape): TileArt = withContext(Dispatchers.Default) {
        lock.withLock {
            tiles.getOrPut(shape) {
                val square = shape == CellShape.SQUARE
                TileArt(
                    blocks = (if (square) SQUARES else HEXAGONS).map { decode(it) },
                    socket = decode(if (square) R.drawable.cell_sq else R.drawable.cell_hex),
                )
            }
        }
    }

    fun cached(@DrawableRes id: Int, width: Int): ImageBitmap? = large["$id/$width"]

    /** A picture that is at least [width] pixels wide where the file has that many. */
    suspend fun picture(@DrawableRes id: Int, width: Int): ImageBitmap = withContext(Dispatchers.Default) {
        val key = "$id/$width"
        large[key] ?: decode(id, sampleOf(id, width), Bitmap.Config.HARDWARE).asImageBitmap().also { large.put(key, it) }
    }

    /** The same for drawing into another picture, which one in graphics memory cannot do. Not kept. */
    suspend fun drawable(@DrawableRes id: Int, width: Int): Bitmap = withContext(Dispatchers.Default) { decode(id, sampleOf(id, width)) }

    private fun sampleOf(@DrawableRes id: Int, width: Int): Int {
        val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeResource(resources, id, size)
        var sample = 1
        while (size.outWidth / (sample * 2) >= width.coerceAtLeast(1)) sample *= 2
        return sample
    }

    private fun decode(@DrawableRes id: Int, sample: Int = 1, config: Bitmap.Config = Bitmap.Config.ARGB_8888): Bitmap {
        val options = BitmapFactory.Options().apply {
            inScaled = false
            inSampleSize = sample
            inPreferredConfig = config
        }
        return BitmapFactory.decodeResource(resources, id, options)
    }
}

/** The middle of the top face lies this much of the height above the middle of the picture. */
private const val FACE_LIFT = 0.067f

/** The part of a tile's width that a number may take, and the most of it: the even part of the face ends there. */
private const val NUMBER_ROOM = 0.66f
private const val LARGEST_NUMBER_ROOM = 0.76f

/** Colours of a raised number: the upper and lower end of its face, its lit upper edge and its lower side. */
private class Ink(val top: Int, val bottom: Int, val edge: Int, val side: Int)

private val DARK_INK = Ink(0xFF44233A.toInt(), 0xFF331726.toInt(), 0xFF84586E.toInt(), 0xFF1B0913.toInt())
private val LIGHT_INK = Ink(0xFFFFFFFF.toInt(), 0xFFF8F4FF.toInt(), 0xFFFFFFFF.toInt(), 0xFFBFAED6.toInt())
private const val SHADOW = 0x66100618

/** Steps, from 1 for the tile 2, whose colour is light enough to need a dark number. */
private val DARK_INK_STEPS = setOf(1, 2, 3, 7, 10, 11, 13, 15)

/**
 * Tiles of one size with their numbers on them. A tile is put together once, when its value first
 * appears; after that drawing it is a single copy.
 *
 * @param width Width of a tile in pixels.
 * @param readable Width in pixels that long numbers get even on a small tile, as far as its face reaches.
 */
class TileSet(private val art: TileArt, val width: Int, font: Typeface, readable: Float) {
    private val room = readable.coerceIn(width * NUMBER_ROOM, width * LARGEST_NUMBER_ROOM)
    val height: Int = (width.toFloat() * art.socket.height / art.socket.width).roundToInt()
    val socket: Bitmap = scaled(art.socket)

    private val tiles = arrayOfNulls<Bitmap>(Long.SIZE_BITS)
    private val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = font
        fontVariationSettings = "'wght' 800"
        textAlign = Paint.Align.CENTER
    }

    /** @param value A power of two. */
    fun tile(value: Long): Bitmap {
        val step = value.countTrailingZeroBits()
        return tiles[step] ?: make(value, step).also { tiles[step] = it }
    }

    private fun make(value: Long, step: Int): Bitmap {
        val look = step.coerceIn(1, art.blocks.size)
        val tile = scaled(art.blocks[look - 1])
        val text = tileText(value)
        ink.textSize = width * 0.52f
        val length = ink.measureText(text)
        if (length > room) ink.textSize *= room / length
        // Digits have no descenders: their middle is half their own height above the baseline.
        val digit = ink.textSize * DIGIT_HEIGHT
        val middle = height * (.5f - FACE_LIFT)
        drawRaised(Canvas(tile), text, middle + digit / 2, digit, if (look in DARK_INK_STEPS) DARK_INK else LIGHT_INK)
        return tile
    }

    /** Draws a number that stands a little out of the tile, lit from above like the block itself. */
    private fun drawRaised(canvas: Canvas, text: String, baseline: Float, digit: Float, colours: Ink) {
        val x = width / 2f
        val depth = digit * .075f
        val face = baseline - depth / 2
        ink.color = SHADOW
        ink.maskFilter = BlurMaskFilter(digit * .09f, BlurMaskFilter.Blur.NORMAL)
        canvas.drawText(text, x + digit * .02f, face + depth * 1.9f, ink)
        ink.maskFilter = null
        ink.color = colours.side
        val layers = ceil(depth).toInt().coerceAtLeast(1)
        for (layer in layers downTo 1) canvas.drawText(text, x, face + depth * layer / layers, ink)
        ink.color = colours.edge
        canvas.drawText(text, x, face - digit * .02f, ink)
        // A shader is drawn with the alpha of the colour.
        ink.color = colours.top
        ink.shader = LinearGradient(0f, face - digit, 0f, face, colours.top, colours.bottom, Shader.TileMode.CLAMP)
        canvas.drawText(text, x, face, ink)
        ink.shader = null
    }

    private fun scaled(source: Bitmap): Bitmap {
        // Halving first keeps small tiles smooth.
        var bitmap = source
        while (bitmap.width >= width * 2) bitmap = bitmap.scale(bitmap.width / 2, bitmap.height / 2)
        val result = createBitmap(width, height)
        val area = Rect(0, 0, width, height)
        Canvas(result).drawBitmap(bitmap, null, area, Paint(Paint.FILTER_BITMAP_FLAG))
        // Drawn pixel by pixel, whatever the density of the screen.
        result.density = Bitmap.DENSITY_NONE
        return result
    }

    private companion object {
        /** Height of a digit of Baloo 2 as a part of the text size. */
        const val DIGIT_HEIGHT = 0.602f
    }
}
