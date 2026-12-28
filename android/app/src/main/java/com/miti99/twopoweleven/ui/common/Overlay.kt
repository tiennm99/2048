package com.miti99.twopoweleven.ui.common

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.miti99.twopoweleven.ui.theme.LocalReducedMotion
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type
import kotlinx.coroutines.delay

private const val GUARD_MILLIS = 400L

/**
 * A card over the darkened screen. Back and, unless [guarded], a tap beside the card call [onDismiss].
 *
 * @param title Heading, also announced when the card opens.
 * @param guarded For a card that opens by itself in the middle of play, where a tap may still be meant for the board.
 * @param actions Buttons that stay in view while [content] scrolls.
 */
@Composable
fun Overlay(
    visible: Boolean,
    title: String,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    guarded: Boolean = false,
    actions: @Composable ColumnScope.() -> Unit,
    content: @Composable ColumnScope.() -> Unit,
) {
    val quick = LocalReducedMotion.current
    BackHandler(visible, onDismiss)
    AnimatedVisibility(visible, enter = fadeIn(tween(160)), exit = fadeOut(tween(120))) {
        var early by remember { mutableStateOf(guarded) }
        LaunchedEffect(Unit) {
            delay(GUARD_MILLIS)
            early = false
        }
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .fillMaxSize()
                .background(Palette.Scrim)
                .ignoreTouchesWhile { early }
                .pointerInput(guarded) { detectTapGestures { if (!guarded) onDismiss() } }
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .padding(16.dp),
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = modifier
                    .animateEnterExit(
                        enter = if (quick) fadeIn() else scaleIn(tween(220), initialScale = .86f),
                        exit = if (quick) fadeOut() else scaleOut(tween(120), targetScale = .94f),
                    )
                    .widthIn(max = 440.dp)
                    .fillMaxWidth()
                    // Taps on the card must not reach the scrim.
                    .pointerInput(Unit) { detectTapGestures { } }
                    .semantics { paneTitle = title }
                    .card()
                    .padding(horizontal = 20.dp)
                    .padding(top = 18.dp, bottom = 22.dp),
            ) {
                BasicText(
                    title,
                    style = Type.Display.copy(textAlign = TextAlign.Center),
                    modifier = Modifier.semantics { heading() },
                )
                val scroll = rememberScrollState()
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.weight(1f, fill = false).fadeWhileMoreFollows(scroll).verticalScroll(scroll),
                    content = content,
                )
                actions()
            }
        }
    }
}

/** Swallows touches that were still meant for what was there before. */
fun Modifier.ignoreTouchesWhile(early: () -> Boolean): Modifier = pointerInput(Unit) {
    awaitPointerEventScope {
        while (true) {
            val event = awaitPointerEvent(PointerEventPass.Initial)
            if (early()) event.changes.forEach { it.consume() }
        }
    }
}

/** Lets the lower edge fade while more follows below it, so that it does not look cut off. */
private fun Modifier.fadeWhileMoreFollows(scroll: ScrollState): Modifier =
    graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }.drawWithContent {
        drawContent()
        if (!scroll.canScrollForward) return@drawWithContent
        val fade = Brush.verticalGradient(listOf(Color.Black, Color.Transparent), size.height - 28.dp.toPx(), size.height)
        drawRect(fade, blendMode = BlendMode.DstIn)
    }

/** A thick slab with light on its upper rim. */
fun Modifier.card(corner: Int = 28, top: Color = Palette.CardTop, face: Color = Palette.Card): Modifier = drawBehind {
    val radius = CornerRadius(corner.dp.toPx())
    val edge = 6.dp.toPx()
    val line = 1.5.dp.toPx()
    drawRoundRect(Palette.CardEdge, Offset(0f, edge), Size(size.width, size.height - edge), radius)
    val area = Size(size.width, size.height - edge)
    drawRoundRect(Brush.verticalGradient(listOf(top, face)), size = area, cornerRadius = radius)
    drawRoundRect(
        Brush.verticalGradient(0f to Color.White.copy(alpha = .35f), .3f to Color.White.copy(alpha = .05f)),
        topLeft = Offset(line / 2, line / 2),
        size = Size(area.width - line, area.height - line),
        cornerRadius = radius,
        style = Stroke(line),
    )
}

/** Hides a screen from screen readers while something lies on top of it. */
fun Modifier.coveredBy(covered: Boolean): Modifier = if (covered) clearAndSetSemantics {} else this
