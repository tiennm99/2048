package com.miti99.twopoweleven.ui.game

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.play.GameUi
import com.miti99.twopoweleven.play.Outcome
import com.miti99.twopoweleven.play.groupDigits
import com.miti99.twopoweleven.ui.common.ButtonPair
import com.miti99.twopoweleven.ui.common.Confetti
import com.miti99.twopoweleven.ui.common.Overlay
import com.miti99.twopoweleven.ui.common.Picture
import com.miti99.twopoweleven.ui.common.TextButton
import com.miti99.twopoweleven.ui.common.TileImage
import com.miti99.twopoweleven.ui.common.Tones
import com.miti99.twopoweleven.ui.theme.LocalReducedMotion
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type

@Composable
fun ConfirmNewGame(visible: Boolean, score: Long, onKeep: () -> Unit, onNew: () -> Unit) {
    Overlay(
        visible = visible,
        title = stringResource(R.string.confirm_new_title),
        onDismiss = onKeep,
        actions = {
            ButtonPair(
                { TextButton(stringResource(R.string.confirm_new_yes), onNew, it, Tones.Red) },
                { TextButton(stringResource(R.string.keep_playing), onKeep, it, Tones.Gold) },
            )
        },
    ) {
        BodyText(stringResource(R.string.confirm_new_text, groupDigits(score)))
    }
}

/** The dialog for a goal reached or a game that has ended; [outcome] null closes it. */
@Composable
fun OutcomeOverlay(
    outcome: Outcome?,
    id: ModeId,
    goal: Long?,
    ui: GameUi,
    onDismiss: () -> Unit,
    onNew: () -> Unit,
    onHome: () -> Unit,
) {
    // What was last shown stays on the card while it goes away.
    var shown by remember { mutableStateOf(outcome) }
    var end by remember { mutableStateOf(ui) }
    if (outcome != null) {
        shown = outcome
        end = ui
    }
    val over = shown as? Outcome.Over
    val title = when {
        over == null -> R.string.won_title
        over.timeUp -> R.string.over_time_title
        id == ModeId.SHOOTER -> R.string.over_shooter_title
        else -> R.string.over_title
    }
    Overlay(
        visible = outcome != null,
        title = stringResource(title),
        onDismiss = onDismiss,
        guarded = true,
        actions = {
            if (over == null) {
                ButtonPair(
                    { TextButton(stringResource(R.string.new_game), onNew, it) },
                    { TextButton(stringResource(R.string.keep_playing), onDismiss, it, Tones.Gold) },
                )
            } else {
                ButtonPair(
                    { TextButton(stringResource(R.string.other_mode), onHome, it) },
                    { TextButton(stringResource(R.string.play_again), onNew, it, Tones.Gold) },
                )
            }
        },
    ) {
        val picture = if (over == null || over.record) R.drawable.trophy else R.drawable.game_over
        val words: @Composable () -> Unit = {
            if (over?.record == true) {
                BasicText(
                    stringResource(R.string.new_record),
                    style = Type.Title.copy(color = Tones.Gold.ink),
                    modifier = Modifier
                        .background(Palette.Gold, RoundedCornerShape(14.dp))
                        .padding(horizontal = 16.dp, vertical = 3.dp),
                )
            }
            BodyText(
                when {
                    over == null -> stringResource(R.string.won_text, maxOf(goal ?: 0, end.largest).toString())
                    over.timeUp -> stringResource(R.string.over_time_text)
                    id == ModeId.SHOOTER -> stringResource(R.string.over_shooter_text, end.status.current.toString())
                    else -> stringResource(R.string.over_text)
                },
            )
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                ScorePanel(stringResource(R.string.score), end.score, Modifier.weight(1f))
                ScorePanel(stringResource(R.string.best), end.best, Modifier.weight(1f), color = Palette.Gold)
            }
        }
        val room = LocalConfiguration.current.screenHeightDp
        val low = room < 480
        val largest: @Composable () -> Unit = {
            if (over != null && end.largest > 0) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    TileImage(end.largest, if (low) 42.dp else 48.dp, label = end.largest.toString())
                    BasicText(stringResource(R.string.largest), style = Type.Small.copy(color = Palette.Muted, textAlign = TextAlign.Center))
                }
            }
        }
        if (low) {
            // A low screen has its room at the sides.
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier.width(104.dp),
                ) {
                    BouncingPicture(picture, Modifier.size(80.dp))
                    largest()
                }
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f),
                ) { words() }
            }
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
                BouncingPicture(picture, Modifier.size(if (room < 640) 100.dp else 128.dp))
                largest()
            }
            words()
        }
    }
    if (outcome != null && (over == null || over.record)) Confetti()
}

@Composable
private fun BouncingPicture(id: Int, modifier: Modifier) {
    val quick = LocalReducedMotion.current
    val size = remember { Animatable(if (quick) 1f else .4f) }
    LaunchedEffect(id) { size.animateTo(1f, spring(Spring.DampingRatioMediumBouncy, Spring.StiffnessMediumLow)) }
    Picture(
        id,
        modifier.graphicsLayer {
            scaleX = size.value
            scaleY = size.value
        },
    )
}

@Composable
fun BodyText(text: String, modifier: Modifier = Modifier) {
    BasicText(text, style = Type.Body.copy(color = Palette.Muted, textAlign = TextAlign.Center), modifier = modifier)
}
