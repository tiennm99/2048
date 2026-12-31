package com.miti99.twopoweleven.ui.game

import android.graphics.Paint
import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.core.content.res.ResourcesCompat
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.feedback.Sound
import com.miti99.twopoweleven.play.CLOCK_WARNING_MILLIS
import com.miti99.twopoweleven.play.Move
import com.miti99.twopoweleven.play.clockText
import com.miti99.twopoweleven.play.groupDigits
import com.miti99.twopoweleven.ui.common.Icon
import com.miti99.twopoweleven.ui.common.LocalFeedback
import com.miti99.twopoweleven.ui.common.TileImage
import com.miti99.twopoweleven.ui.common.Tones
import com.miti99.twopoweleven.ui.theme.LocalReducedMotion
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type

private val PANEL = RoundedCornerShape(16.dp)

/** A number under its name. [move] lets the points of a turn float off it. */
@Composable
fun ScorePanel(name: String, value: Long, modifier: Modifier = Modifier, color: Color = Palette.Text, move: Move? = null) {
    val spoken = "$name ${groupDigits(value)}"
    Box(modifier.background(Palette.Panel, PANEL).border(1.dp, Palette.PanelRim, PANEL).clearAndSetSemantics { contentDescription = spoken }) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 5.dp),
        ) {
            FittedText(name, Type.Small.copy(color = Palette.Muted))
            CountingNumber(value, color)
        }
        if (move != null) FloatingGain(move, Modifier.align(Alignment.TopEnd))
    }
}

/** The block that comes after the current one, in a panel as high as those of the scores. */
@Composable
fun NextPanel(value: Long, modifier: Modifier = Modifier) {
    val name = stringResource(R.string.next)
    val size = with(LocalDensity.current) { Type.Number.lineHeight.toDp() } + 6.dp
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = modifier
            .background(Palette.Panel, PANEL)
            .border(1.dp, Palette.PanelRim, PANEL)
            .clearAndSetSemantics { contentDescription = "$name $value" }
            .padding(horizontal = 2.dp, vertical = 2.dp),
    ) {
        FittedText(name, Type.Small.copy(color = Palette.Muted))
        TileImage(value, size)
    }
}

/** One line that gets smaller rather than being cut. */
@Composable
fun FittedText(text: String, style: TextStyle, modifier: Modifier = Modifier) {
    BasicText(
        text,
        style = style,
        maxLines = 1,
        autoSize = TextAutoSize.StepBased(minFontSize = 8.sp, maxFontSize = style.fontSize, stepSize = .5.sp),
        modifier = modifier,
    )
}

/** Counts to a new value. The digits are painted, so counting composes nothing. */
@Composable
private fun CountingNumber(value: Long, color: Color) {
    val context = LocalContext.current
    val size = with(LocalDensity.current) { Type.Number.fontSize.toPx() }
    val line = with(LocalDensity.current) { Type.Number.lineHeight.toDp() }
    val quick = LocalReducedMotion.current
    val paint = remember(size, color) {
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = ResourcesCompat.getFont(context, R.font.baloo2)
            fontVariationSettings = "'wght' 800"
            textAlign = Paint.Align.CENTER
            this.color = color.toArgb()
        }
    }
    var from by remember { mutableLongStateOf(value) }
    var to by remember { mutableLongStateOf(value) }
    val progress = remember { Animatable(1f) }
    fun shown() = if (progress.value >= 1f) to else from + ((to - from) * progress.value.toDouble()).toLong()
    LaunchedEffect(value) {
        if (value == to) return@LaunchedEffect
        from = shown()
        progress.snapTo(if (quick) 1f else 0f)
        to = value
        progress.animateTo(1f, tween(320, easing = FastOutSlowInEasing))
    }
    Spacer(
        Modifier.fillMaxWidth().height(line).drawBehind {
            val text = groupDigits(shown())
            paint.textSize = size
            val length = paint.measureText(text)
            if (length > this.size.width) paint.textSize = size * this.size.width / length
            val baseline = this.size.height / 2 + paint.textSize * .3f
            drawIntoCanvas { it.nativeCanvas.drawText(text, this.size.width / 2, baseline, paint) }
        },
    )
}

/** "+n" that rises and fades after every turn that scored. */
@Composable
private fun FloatingGain(move: Move, modifier: Modifier) {
    if (LocalReducedMotion.current) return
    val time = remember { Animatable(1f) }
    // The last move that scored. Any other must not cut the fade short, or the text would stay.
    val scored = remember { arrayOfNulls<Move>(1) }
    if (move.gained > 0) scored[0] = move
    // Points that were taken back must not go on rising.
    if (move.undone) scored[0] = null
    val shown = scored[0]
    LaunchedEffect(shown?.id) {
        if (shown == null) return@LaunchedEffect
        time.snapTo(0f)
        time.animateTo(1f, tween(800))
    }
    BasicText(
        "+" + groupDigits(shown?.gained ?: 0),
        style = Type.Label.copy(color = Palette.Gold),
        maxLines = 1,
        softWrap = false,
        modifier = modifier.padding(end = 8.dp).graphicsLayer {
            alpha = if (shown == null) 0f else ((1 - time.value) * 2).coerceIn(0f, 1f)
            translationY = -time.value * 22.dp.toPx()
        },
    )
}

/**
 * The time left as a bar and a number, which turns red and ticks in the last ten seconds.
 *
 * @param ticking Whether the clock is running at the moment.
 */
@Composable
fun ClockBar(timeLeft: State<Long?>, total: Long, ticking: Boolean, modifier: Modifier = Modifier) {
    val sounds = LocalFeedback.current.sounds
    val quick = LocalReducedMotion.current
    val text by remember { derivedStateOf { clockText(timeLeft.value ?: 0) } }
    val seconds by remember { derivedStateOf { ((timeLeft.value ?: 0) + 999) / 1000 } }
    val low by remember { derivedStateOf { (timeLeft.value ?: 0) <= CLOCK_WARNING_MILLIS } }
    val beat = remember { Animatable(1f) }
    LaunchedEffect(seconds) {
        if (!ticking || !low || seconds == 0L) return@LaunchedEffect
        sounds.play(Sound.TICK)
        if (quick) return@LaunchedEffect
        beat.snapTo(1.18f)
        beat.animateTo(1f, tween(350))
    }
    val color = if (low) Palette.Alert else Palette.Gold
    val spoken = stringResource(R.string.clock_label, seconds.toString())
    val warning = stringResource(R.string.clock_low)
    Box(modifier.fillMaxWidth().height(38.dp), contentAlignment = Alignment.Center) {
        Spacer(
            Modifier.fillMaxSize().clip(PANEL).background(Palette.Panel).drawBehind {
                val part = (timeLeft.value ?: 0).toFloat() / total
                drawRect(color.copy(alpha = .3f), size = Size(size.width * part, size.height))
            }.border(1.dp, Palette.PanelRim, PANEL),
        )
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .graphicsLayer {
                    scaleX = beat.value
                    scaleY = beat.value
                }
                .clearAndSetSemantics { contentDescription = spoken },
        ) {
            Icon(R.drawable.ic_clock, color, 22.dp)
            BasicText(text, style = Type.Title.copy(color = color), maxLines = 1)
        }
        // Said once, when the last ten seconds begin.
        if (low && ticking) {
            Spacer(
                Modifier.align(Alignment.BottomEnd).size(1.dp).semantics {
                    liveRegion = LiveRegionMode.Assertive
                    contentDescription = warning
                },
            )
        }
    }
}

/** A short text that covers a place for a while and gets smaller to fit into it; null takes it away. */
@Composable
fun Notice(text: String?, modifier: Modifier = Modifier) {
    // What was last said stays while it fades.
    var shown by remember { mutableStateOf(text.orEmpty()) }
    if (text != null) shown = text
    AnimatedVisibility(text != null, modifier, enter = fadeIn(tween(160)), exit = fadeOut(tween(240))) {
        Box(
            Modifier.fillMaxSize().background(Palette.Gold, PANEL).padding(horizontal = 8.dp, vertical = 2.dp),
            contentAlignment = Alignment.Center,
        ) {
            BasicText(
                shown,
                // The lines move together as the letters get smaller.
                style = Type.Small.copy(color = Tones.Gold.ink, textAlign = TextAlign.Center, lineHeight = 1.3.em),
                maxLines = 3,
                autoSize = TextAutoSize.StepBased(minFontSize = 8.sp, maxFontSize = Type.Small.fontSize, stepSize = .5.sp),
            )
        }
    }
}

/** A short line on how to begin. Its room stays when the text goes, so that nothing jumps. */
@Composable
fun Hint(text: String, visible: Boolean, modifier: Modifier = Modifier, @DrawableRes icon: Int? = null) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier.fillMaxWidth().graphicsLayer { alpha = if (visible) 1f else 0f }
            .then(if (visible) Modifier else Modifier.clearAndSetSemantics {}),
    ) {
        if (icon != null) Icon(icon, Palette.Muted, 20.dp)
        BasicText(text, style = Type.Small.copy(color = Palette.Muted), modifier = Modifier.widthIn(max = 420.dp))
    }
}
