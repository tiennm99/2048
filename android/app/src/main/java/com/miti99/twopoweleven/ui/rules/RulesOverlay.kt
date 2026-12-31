package com.miti99.twopoweleven.ui.rules

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.game.CellShape
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.ui.common.Icon
import com.miti99.twopoweleven.ui.common.Overlay
import com.miti99.twopoweleven.ui.common.TextButton
import com.miti99.twopoweleven.ui.common.TileImage
import com.miti99.twopoweleven.ui.common.Tones
import com.miti99.twopoweleven.ui.common.rememberTiles
import com.miti99.twopoweleven.ui.texts
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type
import kotlin.math.roundToInt

private val TILE = 38.dp
private val SHAPE = RoundedCornerShape(18.dp)

/** How a mode is played, with examples made of real tiles. [first] is the visit that opens it by itself. */
@Composable
fun RulesOverlay(id: ModeId, goal: Long?, daily: Boolean, visible: Boolean, first: Boolean, onClose: () -> Unit) {
    // The label must not change while the card goes away.
    val label = remember(visible) { if (first) R.string.rules_start else R.string.settings_close }
    Overlay(
        visible = visible,
        title = stringResource(id.texts.name),
        onDismiss = onClose,
        actions = { TextButton(stringResource(label), onClose, Modifier.fillMaxWidth(), Tones.Gold) },
    ) {
        if (daily) DailyRules(goal)
        if (id == ModeId.SHOOTER) ShooterRules(goal) else SlideRules(id, goal)
    }
}

@Composable
private fun DailyRules(goal: Long?) {
    Rule(R.string.daily, stringResource(R.string.daily_rules, goal.toString())) { Icon(R.drawable.ic_trophy, Palette.Gold, 44.dp) }
    Rule(R.string.daily_rules_streak_title, stringResource(R.string.daily_rules_streak)) { Icon(R.drawable.ic_streak, Palette.Gold, 44.dp) }
}

@Composable
private fun SlideRules(id: ModeId, goal: Long?) {
    val shape = if (id == ModeId.HEX) CellShape.HEX else CellShape.SQUARE
    when (id) {
        ModeId.HEX -> Rule(R.string.rules_hex_title, stringResource(R.string.rules_hex)) { SixWays() }
        ModeId.CUBE -> {
            Rule(R.string.rules_cube_title, stringResource(R.string.rules_cube)) { Layers(listOf(2, 0, 4)) }
            Rule(R.string.rules_cube_depth_title, stringResource(R.string.rules_cube_depth)) {
                Layers(listOf(8, 8, 0))
                Arrow()
                Layers(listOf(16, 0, 0))
            }
        }
        else -> Rule(R.string.rules_slide_title, stringResource(R.string.rules_slide)) {
            Tiles(shape, 2, 0, 4)
            Arrow()
            Tiles(shape, 0, 2, 4)
        }
    }
    Rule(R.string.rules_merge_title, stringResource(R.string.rules_merge)) {
        Tiles(shape, 4, 4)
        Arrow()
        Tiles(shape, 0, 8)
    }
    Rule(R.string.rules_new_title, stringResource(if (id == ModeId.CUBE) R.string.rules_new_cube else R.string.rules_new)) {
        Tiles(shape, 2)
        Tiles(shape, 4)
    }
    if (goal == null) {
        Rule(R.string.rules_rush_title, stringResource(R.string.rules_rush)) { Icon(R.drawable.ic_clock, Palette.Gold, 44.dp) }
    } else {
        Rule(R.string.rules_goal_title, stringResource(R.string.rules_goal, goal.toString())) { Tiles(shape, goal, size = 54.dp) }
    }
}

@Composable
private fun ShooterRules(goal: Long?) {
    Rule(R.string.rules_shoot_title, stringResource(R.string.rules_shoot)) {
        Grid(3, 4, listOf(Spot(1, 0, 4), Spot(1, 3, 4)))
        Arrow()
        Grid(3, 4, listOf(Spot(1, 0, 8)))
    }
    Rule(R.string.rules_shoot_merge_title, stringResource(R.string.rules_shoot_merge)) {
        Grid(3, 1, listOf(Spot(0, 0, 2), Spot(1, 0, 2), Spot(2, 0, 2)))
        Arrow()
        Grid(3, 1, listOf(Spot(1, 0, 8)))
    }
    Rule(R.string.rules_shoot_chain_title, stringResource(R.string.rules_shoot_chain)) {
        Grid(1, 3, listOf(Spot(0, 0, 8), Spot(0, 1, 4), Spot(0, 2, 4)))
        Arrow()
        Grid(1, 3, listOf(Spot(0, 0, 8), Spot(0, 1, 8)))
        Arrow()
        Grid(1, 3, listOf(Spot(0, 0, 16)))
    }
    Rule(R.string.rules_shoot_full_title, stringResource(R.string.rules_shoot_full)) {
        Grid(1, 2, listOf(Spot(0, 0, 2), Spot(0, 1, 2)))
        Icon(R.drawable.ic_check, Palette.Gold, 26.dp)
        Grid(1, 2, listOf(Spot(0, 0, 2), Spot(0, 1, 8)))
        Icon(R.drawable.ic_close, Palette.Alert, 26.dp)
    }
    Rule(R.string.rules_shoot_small_title, stringResource(R.string.rules_shoot_small)) {
        Tiles(CellShape.SQUARE, 2048, size = 46.dp)
        Arrow()
        Tiles(CellShape.SQUARE, 2)
        Icon(R.drawable.ic_close, Palette.Alert, 26.dp)
    }
    if (goal == null) return
    Rule(R.string.rules_goal_title, stringResource(R.string.rules_shoot_goal, goal.toString())) {
        Tiles(CellShape.SQUARE, goal, size = 54.dp)
    }
}

/** One rule: its picture over its text. */
@Composable
private fun Rule(title: Int, text: String, picture: @Composable () -> Unit) {
    Column(
        verticalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier.fillMaxWidth().background(Palette.Panel, SHAPE).padding(14.dp),
    ) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp).clearAndSetSemantics {},
        ) { picture() }
        BasicText(stringResource(title), style = Type.Label.copy(color = Palette.Gold), modifier = Modifier.semantics { heading() })
        BasicText(text, style = Type.Body.copy(color = Palette.Text))
    }
}

@Composable
private fun Arrow() = Icon(R.drawable.ic_arrow, Palette.Muted, 22.dp)

/** Cells next to each other; 0 is an empty one. */
@Composable
private fun Tiles(shape: CellShape, vararg values: Long, size: Dp = TILE) {
    Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
        values.forEach { TileImage(it, size, shape = shape) }
    }
}

/** A block with an arrow for each way it can go. */
@Composable
private fun SixWays() {
    Box(Modifier.size(132.dp, 116.dp), contentAlignment = Alignment.Center) {
        TileImage(2, 44.dp, shape = CellShape.HEX)
        listOf(0, 60, 120, 180, 240, 300).forEach { turn ->
            Box(Modifier.rotate(turn.toFloat())) {
                Icon(R.drawable.ic_arrow, Palette.Gold, 24.dp, Modifier.offset(x = 44.dp))
            }
        }
    }
}

/** The same cell in the three layers, from the front at the upper left to the back at the lower right, as on the board. */
@Composable
private fun Layers(values: List<Long>) {
    val size = 32.dp
    val step = 25.dp
    val tiles = rememberTiles(CellShape.SQUARE, with(LocalDensity.current) { size.toPx().roundToInt() })
    Box(Modifier.size(size + step * 2)) {
        values.withIndex().reversed().forEach { (layer, value) ->
            Box(
                Modifier
                    .offset(step * layer, step * layer)
                    .background(if (layer == 0) Palette.CardTop else Palette.Card, RoundedCornerShape(9.dp)),
            ) { TileImage(value, tiles, size) }
        }
    }
}

private class Spot(val column: Int, val row: Int, val value: Long)

/** A piece of the shooter's board. */
@Composable
private fun Grid(columns: Int, rows: Int, spots: List<Spot>) {
    val size = 28.dp
    val tiles = rememberTiles(CellShape.SQUARE, with(LocalDensity.current) { size.toPx().roundToInt() })
    Column {
        repeat(rows) { row ->
            Row {
                repeat(columns) { column ->
                    TileImage(spots.find { it.column == column && it.row == row }?.value ?: 0, tiles, size)
                }
            }
        }
    }
}
