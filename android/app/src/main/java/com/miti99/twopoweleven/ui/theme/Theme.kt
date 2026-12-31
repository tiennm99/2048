package com.miti99.twopoweleven.ui.theme

import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.sp
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.game.ModeId

/** Colours of the app: a calm blue-violet night on which the blocks glow. */
object Palette {
    val Night = Color(0xFF17132E)
    val Card = Color(0xFF2B2452)
    val CardTop = Color(0xFF3A3170)
    val CardEdge = Color(0xFF14102B)
    val Panel = Color(0xCC1D1839)

    /** Keeps a panel visible where the night behind it is as dark as the panel. */
    val PanelRim = Color(0x1FFFFFFF)
    val Text = Color(0xFFFFFFFF)
    val Muted = Color(0xFFC6BFEA)
    val Gold = Color(0xFFFFC54A)
    val Alert = Color(0xFFFF6B5E)
    val Scrim = Color(0xB80B0819)
}

/** Colour that belongs to a mode, for its card. */
val ModeId.accent: Color
    get() = when (this) {
        ModeId.CLASSIC -> Color(0xFFFF9436)
        ModeId.SMALL -> Color(0xFF7FD957)
        ModeId.MEDIUM -> Color(0xFFFFD23D)
        ModeId.LARGE -> Color(0xFF39A9F5)
        ModeId.HUGE -> Color(0xFF7C8CFF)
        ModeId.RUSH -> Color(0xFFFF6B5E)
        ModeId.HEX -> Color(0xFF4FE0CC)
        ModeId.HEX_LARGE -> Color(0xFF2FBF8F)
        ModeId.CUBE -> Color(0xFFB87BF2)
        ModeId.SHOOTER -> Color(0xFFF27DB4)
    }

@OptIn(ExperimentalTextApi::class)
private fun baloo(weight: Int) =
    Font(R.font.baloo2, FontWeight(weight), variationSettings = FontVariation.Settings(FontVariation.weight(weight)))

val Baloo = FontFamily(baloo(500), baloo(600), baloo(700), baloo(800))

/** The letters are centred in lines tighter than the font asks for, which leaves room for Vietnamese marks. */
private fun style(size: Int, line: Int, weight: Int) = TextStyle(
    fontFamily = Baloo,
    fontWeight = FontWeight(weight),
    fontSize = size.sp,
    lineHeight = line.sp,
    lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.None),
    color = Palette.Text,
)

object Type {
    val Display = style(30, 38, 800)
    val Title = style(21, 28, 800)
    val Button = style(18, 24, 700)
    val Label = style(16, 22, 700)
    val Body = style(16, 23, 500)
    val Small = style(14, 19, 500)
    val Number = style(26, 32, 800)
}

/** Whether to leave out movement that is only for show. */
val LocalReducedMotion = staticCompositionLocalOf { false }
