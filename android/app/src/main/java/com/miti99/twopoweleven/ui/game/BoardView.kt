package com.miti99.twopoweleven.ui.game

import android.content.Context
import android.graphics.Paint
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.changedToDownIgnoreConsumed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.res.ResourcesCompat
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.game.BoardLayout
import com.miti99.twopoweleven.game.CellShape
import com.miti99.twopoweleven.game.Direction
import com.miti99.twopoweleven.play.SwipeTracker
import com.miti99.twopoweleven.ui.common.TileSet
import com.miti99.twopoweleven.ui.common.rememberTiles
import com.miti99.twopoweleven.ui.theme.Palette
import kotlin.math.roundToInt

/** Tiles are a little smaller than their cells, which keeps neighbours apart. */
private const val TILE_FILL = .97f

/** How far a finger goes before it counts as a swipe. */
private val SWIPE: Dp = 24.dp

/** From the front to the back. */
internal val LAYER_NAMES = listOf(R.string.layer_front, R.string.layer_middle, R.string.layer_back)

/** The board: a still tray below, and everything that moves in one canvas above it. */
@Composable
fun BoardView(layout: BoardLayout, geometry: BoardGeometry, animator: BoardAnimator, modifier: Modifier = Modifier) {
    val density = LocalDensity.current
    val tiles = rememberTiles(layout.shape, tileWidth(geometry))
    val names = LAYER_NAMES.map { stringResource(it) }
    val text = rememberBoardPaint(Palette.Muted, layerNameSize(geometry, with(density) { 16.sp.toPx() }))
    val gain = rememberBoardPaint(Color.White, (geometry.tile * .34f).coerceIn(with(density) { 15.dp.toPx() }, with(density) { 30.dp.toPx() }), shadow = true)
    val glow = remember { Paint().apply { color = Palette.Gold.copy(alpha = .22f).toArgb() } }
    val stop = remember { Paint().apply { color = Palette.Alert.copy(alpha = .42f).toArgb() } }
    Box(
        modifier
            .size(with(density) { geometry.width.toDp() }, with(density) { geometry.height.toDp() })
            .graphicsLayer {
                translationX = animator.shiftX(geometry)
                translationY = animator.shiftY(geometry)
            },
    ) {
        Box(
            Modifier.fillMaxSize().graphicsLayer {}.drawWithCache {
                val outline = boardOutline(layout, size)
                onDrawBehind { drawEmptyBoard(layout, geometry, outline, tiles, names, text) }
            },
        )
        Canvas(Modifier.fillMaxSize().graphicsLayer {}) {
            if (tiles != null) {
                drawIntoCanvas { animator.draw(it.nativeCanvas, geometry, tiles, gain, glow, stop) }
            }
        }
    }
}

@Composable
private fun rememberBoardPaint(color: Color, size: Float, shadow: Boolean = false): Paint {
    val context = LocalContext.current
    return remember(color, size) { boardPaint(context, color, size, shadow) }
}

/** For texts that are painted on or around a board, centred. */
internal fun boardPaint(context: Context, color: Color, size: Float, shadow: Boolean = false) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    typeface = ResourcesCompat.getFont(context, R.font.baloo2)
    fontVariationSettings = "'wght' 800"
    textAlign = Paint.Align.CENTER
    textSize = size
    this.color = color.toArgb()
    if (shadow) setShadowLayer(size * .16f, 0f, size * .06f, 0xC0100A24.toInt())
}

internal fun tileWidth(geometry: BoardGeometry): Int = (geometry.tile * TILE_FILL).roundToInt()

internal fun layerNameSize(geometry: BoardGeometry, largest: Float): Float =
    minOf(geometry.tile * (if (geometry.sideBySide) .36f else .27f), largest)

/** The tray of a board that is not made of rectangles, null for the others. */
internal fun boardOutline(layout: BoardLayout, size: Size): Path? =
    if (layout.shape == CellShape.HEX) hexagon(size.width, size.height) else null

/** Everything of a board that never moves. [tiles] null leaves out the sockets; [names] are those of the layers of a cube. */
internal fun DrawScope.drawEmptyBoard(
    layout: BoardLayout,
    geometry: BoardGeometry,
    outline: Path?,
    tiles: TileSet?,
    names: List<String>,
    text: Paint,
) {
    drawTrays(layout, geometry, outline)
    if (tiles != null) drawSockets(layout, geometry, tiles)
    if (geometry.panels.size == names.size) drawNames(geometry, names, text)
}

/** A hexagon around the board with corners at the left and right. */
private fun hexagon(width: Float, height: Float) = Path().apply {
    val inset = width * .02f
    val slope = width * .27f
    moveTo(slope, inset)
    lineTo(width - slope, inset)
    lineTo(width - inset / 2, height / 2)
    lineTo(width - slope, height - inset)
    lineTo(slope, height - inset)
    lineTo(inset / 2, height / 2)
    close()
}

private fun DrawScope.drawTrays(layout: BoardLayout, geometry: BoardGeometry, hexagon: Path?) {
    if (hexagon != null) {
        val round = Stroke(geometry.tile * .3f, pathEffect = PathEffect.cornerPathEffect(geometry.tile * .3f))
        val drop = geometry.tile * .08f
        drawContext.transform.translate(0f, drop)
        drawPath(hexagon, Palette.CardEdge)
        drawPath(hexagon, Palette.CardEdge, style = round)
        drawContext.transform.translate(0f, -drop)
        // The rim is what a slightly larger tray shows of itself.
        val line = 1.5.dp.toPx()
        drawPath(hexagon, rim(0f, size.height), style = Stroke(round.width + 2 * line, pathEffect = round.pathEffect))
        val face = Brush.verticalGradient(listOf(Palette.CardTop, Palette.Card), 0f, size.height)
        drawPath(hexagon, face)
        drawPath(hexagon, face, style = round)
        return
    }
    if (geometry.panels.isNotEmpty()) {
        geometry.panels.forEach { tray(geometry, it.x, it.y, it.width, it.height) }
        return
    }
    val cells = layout.cells.size
    val half = geometry.tile / 2
    val left = geometry.x[0] - half
    val top = geometry.y[0] - half
    tray(geometry, left, top, geometry.x[cells - 1] + half - left, geometry.y[cells - 1] + half - top)
    if (layout.launchCells.isNotEmpty()) {
        val y = geometry.y[cells] - half
        drawRoundRect(
            Palette.Panel,
            Offset(left, y),
            Size(size.width - 2 * geometry.frame, geometry.tile),
            CornerRadius(geometry.tile * .22f),
        )
        drawRoundRect(
            Palette.PanelRim,
            Offset(left, y),
            Size(size.width - 2 * geometry.frame, geometry.tile),
            CornerRadius(geometry.tile * .22f),
            style = Stroke(1.dp.toPx()),
        )
    }
}

private fun DrawScope.tray(geometry: BoardGeometry, x: Float, y: Float, width: Float, height: Float) {
    val around = geometry.frame * .8f
    val drop = geometry.frame * .5f
    val radius = CornerRadius(geometry.tile * .26f)
    val corner = Offset(x - around, y - around)
    val area = Size(width + 2 * around, height + 2 * around)
    drawRoundRect(Palette.CardEdge, corner + Offset(0f, drop), area, radius)
    drawRoundRect(Brush.verticalGradient(listOf(Palette.CardTop, Palette.Card), corner.y, corner.y + area.height), corner, area, radius)
    val line = 1.5.dp.toPx()
    drawRoundRect(
        rim(corner.y, area.height),
        corner,
        area,
        radius,
        style = Stroke(line),
    )
}

/** Light that falls on the upper edge of a tray. */
private fun rim(top: Float, height: Float) =
    Brush.verticalGradient(listOf(Color.White.copy(alpha = .35f), Color.White.copy(alpha = .04f)), top, top + height * .5f)

private fun DrawScope.drawSockets(layout: BoardLayout, geometry: BoardGeometry, tiles: TileSet) = drawIntoCanvas { canvas ->
    layout.cells.indices.forEach { index ->
        val x = geometry.x[index] - tiles.width / 2f
        val y = geometry.y[index] - tiles.height / 2f
        canvas.nativeCanvas.drawBitmap(tiles.socket, x, y, null)
    }
}

/** Names the layers of the cube, in the free room beside or above each of them. */
private fun DrawScope.drawNames(geometry: BoardGeometry, names: List<String>, text: Paint) = drawIntoCanvas { canvas ->
    geometry.panels.forEachIndexed { index, panel ->
        if (geometry.sideBySide) {
            val y = panel.y - geometry.frame - text.textSize * .35f
            canvas.nativeCanvas.drawText(names[index], panel.x + panel.width / 2, y, text)
        } else {
            val roomRight = size.width - panel.x - panel.width
            val x = if (roomRight > panel.x + 1) panel.x + panel.width + roomRight / 2 else panel.x / 2
            val middle = panel.y + panel.height / 2
            names[index].split(' ').forEachIndexed { line, word ->
                canvas.nativeCanvas.drawText(word, x, middle + line * text.textSize * 1.1f, text)
            }
        }
    }
}

/** Reports swipes on everything inside, buttons included, while the finger is still moving. */
@Composable
fun Modifier.swipes(directions: List<Direction>, onSwipe: (Direction) -> Unit): Modifier {
    val swipe by rememberUpdatedState(onSwipe)
    if (directions.isEmpty()) return this
    return pointerInput(directions) {
        val tracker = SwipeTracker(SWIPE.toPx(), directions)
        awaitPointerEventScope {
            while (true) {
                for (change in awaitPointerEvent().changes) {
                    val id = change.id.value
                    val (x, y) = change.position
                    if (change.changedToDownIgnoreConsumed()) {
                        tracker.down(id, x, y)
                        continue
                    }
                    // A finger may come and go between two events; one that was called off counts for nothing.
                    if (change.pressed || !change.isConsumed) tracker.move(id, x, y)?.let { swipe(it) }
                    if (tracker.isUsed(id)) change.consume()
                    if (!change.pressed) tracker.up(id)
                }
            }
        }
    }
}

/**
 * Reports the lane under the finger while it is down, and the lane it is lifted from; null is off the board.
 * The board lies in the middle of the area that has this modifier.
 */
@Composable
fun Modifier.lanes(geometry: BoardGeometry, count: Int, onAim: (Int?) -> Unit, onShoot: (Int) -> Unit): Modifier {
    val aim by rememberUpdatedState(onAim)
    val shoot by rememberUpdatedState(onShoot)
    return pointerInput(geometry, count) {
        fun laneUnder(finger: Offset) =
            laneAt(geometry, count, finger.x - (size.width - geometry.width) / 2, finger.y - (size.height - geometry.height) / 2)
        awaitEachGesture {
            val down = awaitFirstDown()
            var lane = laneUnder(down.position)
            var lifted = false
            try {
                aim(lane)
                while (!lifted) {
                    val change = awaitPointerEvent().changes.firstOrNull { it.id == down.id } ?: break
                    if (!change.pressed) {
                        lifted = !change.isConsumed
                        break
                    }
                    change.consume()
                    lane = laneUnder(change.position)
                    aim(lane)
                }
            } finally {
                aim(null)
            }
            if (lifted) lane?.let { shoot(it) }
        }
    }
}
