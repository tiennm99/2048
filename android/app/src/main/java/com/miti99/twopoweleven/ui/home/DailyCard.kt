package com.miti99.twopoweleven.ui.home

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.data.DailyProgress
import com.miti99.twopoweleven.game.DAILY_GOAL
import com.miti99.twopoweleven.game.dailyChallenge
import com.miti99.twopoweleven.play.dateText
import com.miti99.twopoweleven.play.groupDigits
import com.miti99.twopoweleven.ui.common.BlockSurface
import com.miti99.twopoweleven.ui.common.ButtonPair
import com.miti99.twopoweleven.ui.common.Icon
import com.miti99.twopoweleven.ui.common.Overlay
import com.miti99.twopoweleven.ui.common.Picture
import com.miti99.twopoweleven.ui.common.TextButton
import com.miti99.twopoweleven.ui.common.Tone
import com.miti99.twopoweleven.ui.common.Tones
import com.miti99.twopoweleven.ui.game.BodyText
import com.miti99.twopoweleven.ui.texts
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type
import com.miti99.twopoweleven.ui.theme.accent

/** The challenge of [today], how far it has got, and the streak. [daily] is null until it has been read. */
@Composable
fun DailyCard(today: Long, daily: DailyProgress?, onClick: () -> Unit) {
    val mode = dailyChallenge(today).mode
    val known = daily ?: DailyProgress()
    val done = today in known.done
    val streak = known.done.streak(today)
    val best = known.bestOn(today)
    val edge = mode.accent.copy(alpha = .55f).compositeOver(Color.Black)
    BlockSurface(
        onClick,
        Modifier.fillMaxWidth().testTag("daily"),
        Tone(Palette.CardTop, Palette.Card, edge, Color.White),
        // Before that nobody knows whether a game would be lost.
        enabled = daily != null,
        corner = 22.dp,
        edge = 6.dp,
    ) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(start = 6.dp, end = 14.dp, top = 6.dp, bottom = 6.dp),
        ) {
            Picture(mode.texts.art, Modifier.size(84.dp).clip(RoundedCornerShape(17.dp)), ContentScale.Crop)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                BasicText(stringResource(R.string.daily_today), style = Type.Button)
                BasicText(
                    stringResource(R.string.daily_detail, stringResource(mode.texts.name), DAILY_GOAL.toString()),
                    style = Type.Small.copy(color = Palette.Muted),
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                    itemVerticalAlignment = Alignment.CenterVertically,
                ) {
                    when {
                        done -> Fact(R.drawable.ic_check, stringResource(R.string.daily_done), Palette.Gold)
                        known.isPlaying(today) -> BasicText(
                            stringResource(R.string.home_playing),
                            style = Type.Small.copy(color = Palette.Gold),
                            modifier = Modifier.background(Palette.Gold.copy(alpha = .16f), RoundedCornerShape(8.dp)).padding(horizontal = 7.dp),
                        )
                        else -> BasicText(stringResource(R.string.daily_open), style = Type.Small.copy(color = Palette.Muted))
                    }
                    Fact(R.drawable.ic_streak, stringResource(R.string.daily_streak, streak), if (streak > 0) Palette.Gold else Palette.Muted)
                    if (best > 0) Fact(R.drawable.ic_trophy, stringResource(R.string.daily_best_score, groupDigits(best)), Palette.Muted)
                }
            }
        }
    }
}

@Composable
private fun Fact(icon: Int, text: String, color: Color) {
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, color, 18.dp)
        BasicText(text, style = Type.Small.copy(color = color))
    }
}

/** Asks before the challenge of today takes the place of a game that began on another day. */
@Composable
fun ConfirmToday(visible: Boolean, day: Long, score: Long, onDismiss: () -> Unit, onKeep: () -> Unit, onToday: () -> Unit) {
    Overlay(
        visible = visible,
        title = stringResource(R.string.daily_other_title, dateText(day)),
        onDismiss = onDismiss,
        actions = {
            ButtonPair(
                { TextButton(stringResource(R.string.daily_play_today), onToday, it, Tones.Red) },
                { TextButton(stringResource(R.string.keep_playing), onKeep, it, Tones.Gold) },
            )
        },
    ) {
        BodyText(stringResource(R.string.daily_other_text, groupDigits(score), dateText(day)))
    }
}
