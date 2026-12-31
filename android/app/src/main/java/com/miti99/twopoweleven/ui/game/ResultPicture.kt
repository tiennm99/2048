package com.miti99.twopoweleven.ui.game

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Paint
import android.graphics.Rect
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Canvas
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.createBitmap
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.game.BoardLayout
import com.miti99.twopoweleven.game.GameMode
import com.miti99.twopoweleven.play.GameUi
import com.miti99.twopoweleven.play.dateText
import com.miti99.twopoweleven.play.groupDigits
import com.miti99.twopoweleven.ui.common.Pictures
import com.miti99.twopoweleven.ui.common.TileSet
import com.miti99.twopoweleven.ui.texts
import com.miti99.twopoweleven.ui.theme.Palette
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Size of a shared picture in pixels, whatever the screen: 4 to 5, the tallest that feeds show in full. */
const val PICTURE_WIDTH = 1080
const val PICTURE_HEIGHT = 1350

/** As if the picture filled the width of a phone of 360 dp. */
private const val SCALE = PICTURE_WIDTH / 360f

private const val MARGIN = 48f

/** The logo has empty edges, so it may begin close to the top and its second line may lie on it. */
private const val LOGO_TOP = 8f
private const val LOGO_WIDTH = 460
private const val SECOND_LINE = 216f
private const val WORDS_TOP = 252f
private const val WORDS_HEIGHT = 138f
private const val SCORE_WIDTH = 380f
private const val BOARD_TOP = 426f

/** The board of a shared picture and the place of its top left corner. */
class PlacedBoard(val geometry: BoardGeometry, val left: Float, val top: Float)

/** Puts a board into the middle of the room that the words above it leave. */
fun placeBoard(layout: BoardLayout): PlacedBoard {
    val roomX = PICTURE_WIDTH - 2 * MARGIN
    val roomY = PICTURE_HEIGHT - MARGIN - BOARD_TOP
    val geometry = boardGeometry(layout, roomX, roomY, Float.MAX_VALUE)
    return PlacedBoard(geometry, (PICTURE_WIDTH - geometry.width) / 2, BOARD_TOP + (roomY - geometry.height) / 2)
}

/** Draws the picture of a game that a player shares: name of the app, mode, score and board. */
suspend fun drawResult(context: Context, pictures: Pictures, mode: GameMode, ui: GameUi): Bitmap = withContext(Dispatchers.Default) {
    val board = placeBoard(mode.layout)
    val font = checkNotNull(ResourcesCompat.getFont(context, R.font.baloo2))
    val tiles = TileSet(pictures.tiles(mode.layout.shape), tileWidth(board.geometry), font, readable = 32 * SCALE)
    val night = pictures.drawable(R.drawable.bg_home, PICTURE_WIDTH)
    val logo = pictures.drawable(R.drawable.logo, LOGO_WIDTH)
    val name = context.getString(mode.id.texts.name)
    val title = ui.day?.let { context.getString(R.string.daily_date, dateText(it)) } ?: name
    val score = context.getString(R.string.score)
    val layers = LAYER_NAMES.map(context::getString)

    val result = createBitmap(PICTURE_WIDTH, PICTURE_HEIGHT)
    val size = Size(PICTURE_WIDTH.toFloat(), PICTURE_HEIGHT.toFloat())
    CanvasDrawScope().draw(Density(SCALE), LayoutDirection.Ltr, Canvas(result.asImageBitmap()), size) {
        drawPicture(night, 0f, 0f, PICTURE_WIDTH)
        drawPicture(logo, (PICTURE_WIDTH - LOGO_WIDTH) / 2f, LOGO_TOP, LOGO_WIDTH)

        drawWords(context.getString(R.string.logo_second_line), PICTURE_WIDTH / 2f, SECOND_LINE, PICTURE_WIDTH - 2 * MARGIN, boardPaint(context, Palette.Text, 46f))

        val wordsWidth = PICTURE_WIDTH - 2 * MARGIN - SCORE_WIDTH - 24
        val words = boardPaint(context, Palette.Text, 68f).apply { textAlign = Paint.Align.LEFT }
        if (ui.day == null) {
            drawWords(title, MARGIN, WORDS_TOP + 90, wordsWidth, words)
        } else {
            drawWords(title, MARGIN, WORDS_TOP + 64, wordsWidth, words)
            drawWords(name, MARGIN, WORDS_TOP + 120, wordsWidth, boardPaint(context, Palette.Muted, 44f).apply { textAlign = Paint.Align.LEFT })
        }
        val panel = Offset(PICTURE_WIDTH - MARGIN - SCORE_WIDTH, WORDS_TOP)
        val panelSize = Size(SCORE_WIDTH, WORDS_HEIGHT)
        val corner = CornerRadius(16.dp.toPx())
        drawRoundRect(Palette.Panel, panel, panelSize, corner)
        drawRoundRect(Palette.PanelRim, panel, panelSize, corner, style = Stroke(1.dp.toPx()))
        val middle = panel.x + SCORE_WIDTH / 2
        drawWords(score, middle, WORDS_TOP + 44, SCORE_WIDTH - 40, boardPaint(context, Palette.Muted, 38f))
        drawWords(groupDigits(ui.score), middle, WORDS_TOP + 114, SCORE_WIDTH - 40, boardPaint(context, Color.White, 76f))

        translate(board.left, board.top) {
            drawBoard(mode, ui, board.geometry, tiles, layers, boardPaint(context, Palette.Muted, layerNameSize(board.geometry, 16 * SCALE)))
        }
    }
    result
}

/** The board at rest. The size of the canvas is that of the picture, while the trays measure themselves by it. */
private fun DrawScope.drawBoard(mode: GameMode, ui: GameUi, geometry: BoardGeometry, tiles: TileSet, layers: List<String>, text: Paint) {
    val whole = drawContext.size
    drawContext.size = Size(geometry.width, geometry.height)
    drawEmptyBoard(mode.layout, geometry, boardOutline(mode.layout, size), tiles, layers, text)
    drawContext.size = whole
    val places = mode.layout.cells.withIndex().associate { (index, cell) -> cell.id to index }
    ui.tiles.forEach { drawTile(tiles, it.value, geometry, places.getValue(it.cell)) }
    ui.status.current?.let { drawTile(tiles, it, geometry, mode.layout.cells.size + mode.layout.launchCells.size / 2) }
}

private fun DrawScope.drawTile(tiles: TileSet, value: Long, geometry: BoardGeometry, place: Int) = drawIntoCanvas {
    it.nativeCanvas.drawBitmap(tiles.tile(value), geometry.x[place] - tiles.width / 2f, geometry.y[place] - tiles.height / 2f, null)
}

/** What does not fit below is cut off. */
private fun DrawScope.drawPicture(picture: Bitmap, left: Float, top: Float, width: Int) = drawIntoCanvas {
    val height = (width.toFloat() * picture.height / picture.width).roundToInt()
    val area = Rect(left.roundToInt(), top.roundToInt(), left.roundToInt() + width, top.roundToInt() + height)
    it.nativeCanvas.drawBitmap(picture, null, area, Paint(Paint.FILTER_BITMAP_FLAG))
}

/** One line that gets smaller rather than being cut. */
private fun DrawScope.drawWords(text: String, x: Float, baseline: Float, room: Float, paint: Paint) = drawIntoCanvas {
    val length = paint.measureText(text)
    if (length > room) paint.textSize *= room / length
    it.nativeCanvas.drawText(text, x, baseline, paint)
}
