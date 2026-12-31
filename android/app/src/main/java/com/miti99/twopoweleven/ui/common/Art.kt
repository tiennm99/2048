package com.miti99.twopoweleven.ui.common

import androidx.annotation.DrawableRes
import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.core.content.res.ResourcesCompat
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.game.CellShape
import kotlin.math.roundToInt

/** A picture of the app, decoded in the background at about the size it is shown at. It says nothing aloud. */
@Composable
fun Picture(@DrawableRes id: Int, modifier: Modifier = Modifier, contentScale: ContentScale = ContentScale.Fit) {
    val pictures = LocalPictures.current
    BoxWithConstraints(modifier, propagateMinConstraints = true) {
        val width = constraints.maxWidth
        var bitmap by remember(id) { mutableStateOf<ImageBitmap?>(pictures.cached(id, width)) }
        val shown = remember(id) { Animatable(if (bitmap == null) 0f else 1f) }
        LaunchedEffect(id, width) {
            bitmap = pictures.picture(id, width)
            shown.animateTo(1f)
        }
        val image = bitmap
        if (image == null) {
            Box(Modifier.fillMaxSize())
        } else {
            Image(image, null, Modifier.fillMaxSize().graphicsLayer { alpha = shown.value }, contentScale = contentScale)
        }
    }
}

/** Width at which four digits are still easy to read. */
private val READABLE = 32.dp

/** Tiles of one shape and size; null while their pictures are being decoded. */
@Composable
fun rememberTiles(shape: CellShape, width: Int): TileSet? {
    val pictures = LocalPictures.current
    val context = LocalContext.current
    val readable = with(LocalDensity.current) { READABLE.toPx() }
    val art by produceState<TileArt?>(null, shape) { value = pictures.tiles(shape) }
    return remember(art, width, readable) {
        val font = ResourcesCompat.getFont(context, R.font.baloo2)
        art?.let { if (width > 0 && font != null) TileSet(it, width, font, readable) else null }
    }
}

/** One tile in the page, such as the next block or an example in the rules; [value] 0 is an empty cell. */
@Composable
fun TileImage(value: Long, size: Dp, modifier: Modifier = Modifier, shape: CellShape = CellShape.SQUARE, label: String? = null) {
    val width = with(LocalDensity.current) { size.toPx().roundToInt() }
    TileImage(value, rememberTiles(shape, width), size, modifier, label)
}

@Composable
fun TileImage(value: Long, tiles: TileSet?, size: Dp, modifier: Modifier = Modifier, label: String? = null) {
    val spoken = if (label == null) modifier else modifier.semantics { contentDescription = label }
    val height = if (tiles == null) size else size * (tiles.height.toFloat() / tiles.width)
    val image = remember(tiles, value) { tiles?.let { (if (value == 0L) it.socket else it.tile(value)).asImageBitmap() } }
    Box(spoken.size(size, height)) {
        if (image != null) Image(image, null, Modifier.fillMaxSize())
    }
}
