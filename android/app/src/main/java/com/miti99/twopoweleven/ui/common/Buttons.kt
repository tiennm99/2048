package com.miti99.twopoweleven.ui.common

import androidx.annotation.DrawableRes
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type

/** Colours of a block-like surface: its lit top, its face, the edge below it, and what is written on it. */
class Tone(val top: Color, val face: Color, val edge: Color, val ink: Color)

object Tones {
    val Gold = Tone(Color(0xFFFFDD7E), Color(0xFFFFB92E), Color(0xFFB36A08), Color(0xFF3A1D2E))
    val Violet = Tone(Color(0xFF7C68E8), Color(0xFF5B46C9), Color(0xFF32237F), Color.White)
    val Night = Tone(Color(0xFF453B82), Color(0xFF352C68), Color(0xFF1A1538), Color.White)

    /** Leads to something that is asked about once more, so it must not shout. */
    val Careful = Tone(Night.top, Night.face, Night.edge, Palette.Alert)
    val Red = Tone(Color(0xFFE2514F), Color(0xFFC52F3E), Color(0xFF7A1226), Color.White)
}

private val EDGE = 5.dp

/** A block that sinks into the page while it is pressed. */
@Composable
fun BlockSurface(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tone: Tone = Tones.Night,
    enabled: Boolean = true,
    corner: Dp = 18.dp,
    edge: Dp = EDGE,
    label: String? = null,
    content: @Composable BoxScope.() -> Unit,
) {
    val feedback = LocalFeedback.current
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    val focused by source.collectIsFocusedAsState()
    val press = animateFloatAsState(if (pressed) 1f else 0f, tween(if (pressed) 40 else 140), label = "press")
    Box(
        propagateMinConstraints = true,
        modifier = modifier
            .alpha(if (enabled) 1f else .45f)
            .clickable(source, indication = null, enabled = enabled, role = Role.Button) {
                feedback.tap()
                onClick()
            }
            .semantics { if (label != null) contentDescription = label }
            .drawBehind {
                val depth = edge.toPx()
                val radius = CornerRadius(corner.toPx())
                drawRoundRect(tone.edge, Offset(0f, depth), Size(size.width, size.height - depth), radius)
            }
            .padding(bottom = edge),
    ) {
        Box(
            propagateMinConstraints = true,
            modifier = Modifier
                .graphicsLayer { translationY = press.value * edge.toPx() * .8f }
                .drawBehind {
                    val radius = CornerRadius(corner.toPx())
                    val line = 1.5.dp.toPx()
                    drawRoundRect(Brush.verticalGradient(listOf(tone.top, tone.face)), cornerRadius = radius)
                    // Light along the upper rim.
                    drawRoundRect(
                        Brush.verticalGradient(0f to Color.White.copy(alpha = .5f), .45f to Color.Transparent),
                        topLeft = Offset(line / 2, line / 2),
                        size = Size(size.width - line, size.height - line),
                        cornerRadius = radius,
                        style = Stroke(line),
                    )
                    if (focused) drawRoundRect(Color.White, cornerRadius = radius, style = Stroke(3.dp.toPx()))
                },
            content = content,
        )
    }
}

/** @param oneLine Makes a long text smaller instead of breaking it. Not for places that ask for its natural size. */
@Composable
fun TextButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tone: Tone = Tones.Night,
    enabled: Boolean = true,
    @DrawableRes icon: Int? = null,
    oneLine: Boolean = false,
) {
    BlockSurface(onClick, modifier, tone, enabled) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.defaultMinSize(minHeight = 50.dp).padding(horizontal = if (oneLine) 8.dp else 16.dp, vertical = 8.dp),
        ) {
            if (icon != null) Icon(icon, tone.ink, 22.dp)
            BasicText(
                text,
                style = Type.Button.copy(color = tone.ink, textAlign = TextAlign.Center),
                maxLines = if (oneLine) 1 else Int.MAX_VALUE,
                autoSize = if (oneLine) TextAutoSize.StepBased(10.sp, Type.Button.fontSize, .5.sp) else null,
            )
        }
    }
}

/** A square button with a picture only; [label] is what a screen reader says. */
@Composable
fun IconButton(
    @DrawableRes icon: Int,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tone: Tone = Tones.Night,
    enabled: Boolean = true,
) {
    BlockSurface(onClick, modifier.size(48.dp), tone, enabled, corner = 15.dp, edge = 4.dp, label = label) {
        Box(contentAlignment = Alignment.Center) { Icon(icon, tone.ink, 24.dp) }
    }
}

@Composable
fun Icon(@DrawableRes icon: Int, color: Color, size: Dp, modifier: Modifier = Modifier) {
    Image(painterResource(icon), contentDescription = null, colorFilter = ColorFilter.tint(color), modifier = modifier.size(size))
}

/** Two buttons of the same size next to each other, the main one last. */
@Composable
fun ButtonPair(first: @Composable (Modifier) -> Unit, second: @Composable (Modifier) -> Unit) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
    ) {
        val half = Modifier.weight(1f).fillMaxHeight()
        first(half)
        second(half)
    }
}
