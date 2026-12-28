package com.miti99.twopoweleven.ui.common

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.withTransform
import com.miti99.twopoweleven.ui.theme.LocalReducedMotion
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private const val PIECES = 90
private const val SECONDS = 3.6f
private val COLOURS = listOf(0xFFFFC54A, 0xFFFF9436, 0xFFF2542D, 0xFFF27DB4, 0xFFA44FE8, 0xFF39A9F5, 0xFF4FE0CC).map { Color(it) }

/** In 0..1 and evenly spread over consecutive pieces, so every burst is the same and needs no random state. */
private fun spread(piece: Int, step: Float): Float = (piece * step + .5f) % 1f

/** Paper that falls once over the whole screen. Left out with reduced motion. */
@Composable
fun Confetti() {
    if (LocalReducedMotion.current) return
    val seconds = remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) {
        val start = withFrameNanos { it }
        while (seconds.floatValue < SECONDS) withFrameNanos { seconds.floatValue = (it - start) / 1e9f }
    }
    Canvas(Modifier.fillMaxSize()) {
        val time = seconds.floatValue
        if (time >= SECONDS) return@Canvas
        val unit = minOf(size.width, size.height) / 40
        for (piece in 0 until PIECES) {
            val age = time - spread(piece, .414214f) * .7f
            val life = 1.9f + spread(piece, .732051f)
            if (age <= 0f || age >= life) continue
            val fall = age / life
            val sway = sin((age * 2.4f + spread(piece, .302776f)) * 2 * PI.toFloat()) * unit
            val x = size.width * (spread(piece, .618034f) + (spread(piece, .754878f) - .5f) * .25f * fall) + sway
            val y = size.height * (-.06f + 1.14f * fall)
            val width = unit * (.8f + .7f * spread(piece, .236068f))
            val turn = 360 * (spread(piece, .145898f) + age * (spread(piece, .541381f) - .5f) * 2)
            // The width goes through zero as the piece tumbles.
            val tumble = cos(age * 7 + piece)
            withTransform({
                translate(x, y)
                rotate(turn, Offset.Zero)
                scale(1f, tumble, Offset.Zero)
            }) {
                drawRoundRect(
                    COLOURS[piece % COLOURS.size],
                    Offset(-width / 2, -width * .8f),
                    Size(width, width * 1.6f),
                    CornerRadius(width * .2f),
                    alpha = minOf(1f, (1 - fall) * 4),
                )
            }
        }
    }
}
