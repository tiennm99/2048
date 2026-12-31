package com.miti99.twopoweleven.ui.game

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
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
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.data.Achievement
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.play.GameUi
import com.miti99.twopoweleven.play.Outcome
import com.miti99.twopoweleven.play.groupDigits
import com.miti99.twopoweleven.ui.common.ButtonPair
import com.miti99.twopoweleven.ui.common.Confetti
import com.miti99.twopoweleven.ui.common.Icon
import com.miti99.twopoweleven.ui.common.IconButton
import com.miti99.twopoweleven.ui.common.Overlay
import com.miti99.twopoweleven.ui.common.Picture
import com.miti99.twopoweleven.ui.common.TextButton
import com.miti99.twopoweleven.ui.common.TileImage
import com.miti99.twopoweleven.ui.common.Tones
import com.miti99.twopoweleven.ui.texts
import com.miti99.twopoweleven.ui.theme.LocalReducedMotion
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type

/** From this width of the screen in dp on, a dialog is as wide as it gets. */
private const val FULL_CARD = 472

/** The smallest letters of a text that has to be brief. The system enlarges small letters more than large ones. */
private val SMALLEST = 8.sp

@Composable
fun ConfirmNewGame(visible: Boolean, score: Long, daily: Boolean, onKeep: () -> Unit, onNew: () -> Unit) {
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
        BodyText(stringResource(if (daily) R.string.daily_confirm_new_text else R.string.confirm_new_text, groupDigits(score)))
    }
}

/**
 * The dialog for a goal reached or a game that has ended; [outcome] null closes it.
 *
 * @param outdated Whether a new game would be the challenge of another day.
 */
@Composable
fun OutcomeOverlay(
    outcome: Outcome?,
    id: ModeId,
    goal: Long?,
    ui: GameUi,
    onDismiss: () -> Unit,
    onUndo: () -> Unit,
    onNew: () -> Unit,
    onHome: () -> Unit,
    onShare: () -> Unit,
    outdated: Boolean = false,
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
        over == null -> if (end.day != null) R.string.daily_won_title else R.string.won_title
        // The title is always in view, while the text may have to be scrolled to.
        over.completed -> R.string.daily_won_title
        over.timeUp -> R.string.over_time_title
        id == ModeId.SHOOTER -> R.string.over_shooter_title
        else -> R.string.over_title
    }
    val newGame = stringResource(
        when {
            outdated -> R.string.daily_play_today
            over == null -> R.string.new_game
            else -> R.string.play_again
        },
    )
    val room = LocalConfiguration.current.screenHeightDp
    val low = room < 480
    val fontScale = LocalDensity.current.fontScale
    Overlay(
        visible = outcome != null,
        title = stringResource(title),
        onDismiss = onDismiss,
        guarded = true,
        // The rows of buttons are full on a small screen.
        corner = { IconButton(R.drawable.ic_share, stringResource(R.string.share), onShare, tone = Tones.Violet) },
        actions = {
            if (over == null) {
                ButtonPair(
                    { TextButton(newGame, onNew, it) },
                    { TextButton(stringResource(R.string.keep_playing), onDismiss, it, Tones.Gold) },
                )
            } else {
                // Three in a row leave a low screen more room for the result, where their texts fit.
                val tight = low && end.canUndo && LocalConfiguration.current.screenWidthDp >= FULL_CARD && fontScale <= 1.8f
                val undo: @Composable (Modifier) -> Unit = {
                    TextButton(stringResource(R.string.undo), onUndo, it, Tones.Violet, icon = R.drawable.ic_undo, oneLine = tight)
                }
                val home: @Composable (Modifier) -> Unit = {
                    TextButton(stringResource(R.string.other_mode), onHome, it, oneLine = tight)
                }
                val again: @Composable (Modifier) -> Unit = {
                    TextButton(newGame, onNew, it, Tones.Gold, oneLine = tight)
                }
                if (tight) {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        listOf(undo, home, again).forEach { it(Modifier.weight(1f)) }
                    }
                } else {
                    if (end.canUndo) undo(Modifier.fillMaxWidth())
                    ButtonPair(home, again)
                }
            }
        },
    ) {
        val picture = if (over == null || over.isGood) R.drawable.trophy else R.drawable.game_over
        // The third button, new achievements and larger text need room. The picture gives up some, and the score comes
        // before the sentence.
        val news = end.newAchievements.size
        val cramped = (end.canUndo || news > 0 || end.day != null) && (low || room < 440 + (190 + 50 * news) * fontScale)
        val scores: @Composable () -> Unit = {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                ScorePanel(stringResource(R.string.score), end.score, Modifier.weight(1f))
                ScorePanel(stringResource(end.bestName), end.best, Modifier.weight(1f), color = Palette.Gold)
            }
        }
        // On a low screen the record goes above a smaller picture, so that the achievements have a whole line.
        val aside = low && news > 0 && over?.record == true
        val record: @Composable () -> Unit = {
            if (over?.record == true) {
                val badge = Modifier.background(Palette.Gold, RoundedCornerShape(14.dp))
                val text = stringResource(if (end.day != null) R.string.daily_new_best else R.string.new_record)
                if (aside) {
                    FittedText(text, Type.Label.copy(color = Tones.Gold.ink), badge.padding(horizontal = 8.dp, vertical = 2.dp))
                } else {
                    BasicText(text, badge.padding(horizontal = 16.dp, vertical = 3.dp), Type.Title.copy(color = Tones.Gold.ink))
                }
            }
        }
        val words: @Composable () -> Unit = {
            if (!aside) record()
            if (low && news > 0) NewAchievements(end.newAchievements, brief = true)
            if (cramped) scores()
            if (!low && news > 0) NewAchievements(end.newAchievements, brief = false)
            BodyText(
                when {
                    over == null && end.day != null ->
                        stringResource(R.string.daily_won_text, maxOf(goal ?: 0, end.largest).toString(), end.streak)
                    over == null -> stringResource(R.string.won_text, maxOf(goal ?: 0, end.largest).toString())
                    over.completed -> stringResource(R.string.daily_over_text, end.streak)
                    over.timeUp -> stringResource(R.string.over_time_text)
                    id == ModeId.SHOOTER -> stringResource(R.string.over_shooter_text, end.status.current.toString())
                    else -> stringResource(R.string.over_text)
                },
            )
            if (!cramped) scores()
        }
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
            Row(
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = if (aside) Alignment.Top else Alignment.CenterVertically,
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier.width(104.dp),
                ) {
                    if (aside) record()
                    BouncingPicture(picture, Modifier.size(if (aside) 48.dp else 80.dp))
                    largest()
                }
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f),
                ) { words() }
            }
        } else {
            val size = when {
                cramped -> 64.dp
                room < 640 -> 100.dp
                else -> 128.dp
            }
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
                BouncingPicture(picture, Modifier.size(size))
                largest()
            }
            words()
        }
    }
    if (outcome != null && (over == null || over.isGood)) Confetti()
}

/** What [GameUi.best] is: the challenge has a new one every day. */
val GameUi.bestName: Int get() = if (day != null) R.string.daily_best else R.string.best

@Composable
fun describeAchievements(achievements: List<Achievement>): String =
    stringResource(R.string.achievement_new, achievements.map { stringResource(it.texts.name) }.joinToString())

/** @param brief For little height: counts more than two instead of naming them, and lets the letters get smaller. */
@Composable
private fun NewAchievements(achievements: List<Achievement>, brief: Boolean) {
    val text = if (brief && achievements.size > 2) stringResource(R.string.achievements_new, achievements.size) else describeAchievements(achievements)
    val style = Type.Label.copy(color = Palette.Gold)
    Row(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.background(Palette.Panel, RoundedCornerShape(14.dp)).padding(horizontal = 12.dp, vertical = 5.dp),
    ) {
        Icon(R.drawable.ic_trophy, Palette.Gold, 20.dp)
        val room = Modifier.weight(1f, fill = false)
        if (brief) {
            // Room for one large line or two lines of the smallest letters, at any text size. The lines move together as the letters get smaller.
            BasicText(
                text,
                room.heightIn(max = with(LocalDensity.current) { SMALLEST.toDp() * 4 }),
                style.copy(lineHeight = 1.3.em),
                autoSize = TextAutoSize.StepBased(minFontSize = SMALLEST, maxFontSize = style.fontSize, stepSize = .5.sp),
            )
        } else {
            BasicText(text, room, style)
        }
    }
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
