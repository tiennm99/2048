package com.miti99.twopoweleven.ui.stats

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.data.Achievement
import com.miti99.twopoweleven.data.DailyProgress
import com.miti99.twopoweleven.data.Overview
import com.miti99.twopoweleven.data.Progress
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.Modes
import com.miti99.twopoweleven.play.groupDigits
import com.miti99.twopoweleven.play.shareText
import com.miti99.twopoweleven.ui.common.Icon
import com.miti99.twopoweleven.ui.common.IconButton
import com.miti99.twopoweleven.ui.common.LocalFeedback
import com.miti99.twopoweleven.ui.common.Picture
import com.miti99.twopoweleven.ui.common.TileImage
import com.miti99.twopoweleven.ui.common.Tones
import com.miti99.twopoweleven.ui.game.BodyText
import com.miti99.twopoweleven.ui.game.FittedText
import com.miti99.twopoweleven.ui.texts
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type

private val ROW = RoundedCornerShape(18.dp)
private val PICTURE = 46.dp
private val GAP = 12.dp

/** The statistics of every mode and of the daily challenge, and the achievements on a second page. Lies on top of home. */
@Composable
fun StatsScreen(visible: Boolean, overview: Overview?, today: Long, onClose: () -> Unit) {
    BackHandler(visible, onClose)
    AnimatedVisibility(visible, enter = fadeIn(tween(160)), exit = fadeOut(tween(120))) {
        val title = stringResource(R.string.stats_title)
        var showAchievements by rememberSaveable { mutableStateOf(false) }
        BoxWithConstraints(
            contentAlignment = Alignment.TopCenter,
            modifier = Modifier
                .fillMaxSize()
                .background(Palette.Night)
                // Touches must not reach home below.
                .pointerInput(Unit) { detectTapGestures { } }
                .semantics { paneTitle = title },
        ) {
            Picture(R.drawable.bg_home, Modifier.fillMaxSize(), ContentScale.Crop)
            val wide = maxWidth >= 560.dp
            Column(
                verticalArrangement = Arrangement.spacedBy(GAP),
                modifier = Modifier
                    .windowInsetsPadding(WindowInsets.safeDrawing)
                    .widthIn(max = 880.dp)
                    .padding(start = 16.dp, end = 16.dp, top = 8.dp),
            ) {
                val pages: @Composable (Modifier) -> Unit = { Pages(showAchievements, it) { page -> showAchievements = page } }
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconButton(R.drawable.ic_back, stringResource(R.string.back), onClose)
                    BasicText(title, style = Type.Title, modifier = Modifier.weight(1f).semantics { heading() })
                    // Beside the title they leave a low screen more room.
                    if (wide) pages(Modifier.weight(1.5f))
                }
                if (!wide) pages(Modifier.fillMaxWidth())
                key(showAchievements) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(GAP),
                        modifier = Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(bottom = 16.dp),
                    ) {
                        val columns = if (wide) 2 else 1
                        when {
                            overview == null -> Unit
                            showAchievements -> Achievements(overview, columns)
                            else -> Statistics(overview, today, columns)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Statistics(overview: Overview, today: Long, columns: Int) {
    Totals(overview, columns)
    DailyStats(overview.daily, today, columns)
    ModeId.entries.chunked(columns).forEach { row ->
        Row(horizontalArrangement = Arrangement.spacedBy(GAP)) {
            row.forEach { ModeStats(it, overview.modes.getValue(it), Modifier.weight(1f)) }
        }
    }
}

@Composable
private fun Achievements(overview: Overview, columns: Int) {
    BodyText(
        stringResource(R.string.achievements_count, overview.achievements.size, Achievement.entries.size),
        Modifier.fillMaxWidth(),
    )
    Achievement.entries.chunked(columns).forEach { row ->
        Row(horizontalArrangement = Arrangement.spacedBy(GAP), modifier = Modifier.height(IntrinsicSize.Max)) {
            row.forEach { AchievementRow(it, it in overview.achievements, Modifier.weight(1f).fillMaxHeight()) }
        }
    }
    BasicText(
        stringResource(R.string.achievements_undo),
        style = Type.Small.copy(color = Palette.Muted, textAlign = TextAlign.Center),
        modifier = Modifier.fillMaxWidth(),
    )
}

@Composable
private fun Pages(achievements: Boolean, modifier: Modifier, onChange: (Boolean) -> Unit) {
    val feedback = LocalFeedback.current
    Row(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = modifier.background(Palette.Panel, ROW).border(1.dp, Palette.PanelRim, ROW).padding(6.dp).height(IntrinsicSize.Max).selectableGroup(),
    ) {
        listOf(false to R.string.stats, true to R.string.achievements).forEach { (page, name) ->
            val selected = page == achievements
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(14.dp))
                    .background(if (selected) Palette.Gold else Color.Transparent)
                    .selectable(selected, role = Role.Tab) {
                        feedback.tap()
                        onChange(page)
                    }
                    .heightIn(min = 48.dp)
                    .padding(horizontal = 6.dp),
            ) {
                BasicText(
                    stringResource(name),
                    style = Type.Label.copy(color = if (selected) Tones.Gold.ink else Palette.Text, textAlign = TextAlign.Center),
                )
            }
        }
    }
}

@Composable
private fun Totals(overview: Overview, columns: Int) {
    val games = overview.modes.values + overview.daily.progress
    StatsCard(
        testTag = "stats-total",
        inRow = 2 * columns,
        header = { BasicText(stringResource(R.string.stats_total), style = Type.Label, modifier = Modifier.semantics { heading() }) },
        cells = listOf(
            R.string.stats_played to groupDigits(games.sumOf { it.played }),
            R.string.stats_won to groupDigits(games.sumOf { it.won }),
            R.string.largest to tile(games.maxOf { it.largest }),
            R.string.achievements to "${overview.achievements.size}/${Achievement.entries.size}",
        ),
    )
}

@Composable
private fun DailyStats(daily: DailyProgress, today: Long, columns: Int) {
    val progress = daily.progress
    StatsCard(
        testTag = "stats-daily",
        inRow = if (columns == 1) 2 else 3,
        header = {
            Icon(R.drawable.ic_streak, Palette.Gold, 26.dp)
            BasicText(stringResource(R.string.daily), style = Type.Label, modifier = Modifier.weight(1f).semantics { heading() })
        },
        cells = listOf(
            R.string.stats_played to groupDigits(progress.played),
            R.string.stats_share to shareText(progress.won, progress.played),
            R.string.stats_streak to stringResource(R.string.stats_days, groupDigits(daily.done.streak(today))),
            R.string.stats_streak_longest to stringResource(R.string.stats_days, groupDigits(daily.done.longest)),
            R.string.stats_days_done to groupDigits(daily.done.count),
            R.string.largest to tile(progress.largest),
        ),
    )
}

@Composable
private fun ModeStats(mode: ModeId, progress: Progress, modifier: Modifier) {
    StatsCard(
        testTag = "stats-${mode.key}",
        modifier = modifier,
        header = {
            Picture(mode.texts.art, Modifier.size(48.dp, 32.dp).clip(RoundedCornerShape(9.dp)), ContentScale.Crop)
            BasicText(stringResource(mode.texts.name), style = Type.Label, modifier = Modifier.weight(1f).semantics { heading() })
        },
        cells = listOfNotNull(
            R.string.stats_played to groupDigits(progress.played),
            // Without a goal there is nothing to win.
            (R.string.stats_share to shareText(progress.won, progress.played)).takeIf { Modes.of(mode).goal != null },
            R.string.largest to tile(progress.largest),
            R.string.best to groupDigits(progress.best).takeIf { progress.best > 0 },
        ),
    )
}

private fun tile(value: Long): String? = value.toString().takeIf { value > 0 }

/** A few named values, [inRow] next to each other; a value of null is one that is not there yet. */
@Composable
private fun StatsCard(
    testTag: String,
    header: @Composable RowScope.() -> Unit,
    cells: List<Pair<Int, String?>>,
    modifier: Modifier = Modifier,
    inRow: Int = 2,
) {
    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = modifier
            .fillMaxWidth()
            .testTag(testTag)
            .background(Palette.Panel, ROW)
            .border(1.dp, Palette.PanelRim, ROW)
            .padding(horizontal = 14.dp, vertical = 12.dp),
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically, content = header)
        cells.chunked(inRow).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                row.forEach { (name, value) -> Value(stringResource(name), value, Modifier.weight(1f)) }
                repeat(inRow - row.size) { Box(Modifier.weight(1f)) }
            }
        }
    }
}

@Composable
private fun Value(name: String, value: String?, modifier: Modifier) {
    val spoken = "$name: ${value ?: stringResource(R.string.stats_none_spoken)}"
    Column(modifier.clearAndSetSemantics { contentDescription = spoken }) {
        FittedText(name, Type.Small.copy(color = Palette.Muted))
        FittedText(value ?: "–", Type.Title.copy(color = if (value == null) Palette.Muted else Palette.Text))
    }
}

@Composable
private fun AchievementRow(achievement: Achievement, earned: Boolean, modifier: Modifier) {
    val state = stringResource(if (earned) R.string.achievement_earned else R.string.achievement_open)
    Row(
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .testTag("achievement-${achievement.key}")
            .semantics(mergeDescendants = true) { stateDescription = state }
            .background(Palette.Panel, ROW)
            .border(1.dp, Palette.PanelRim, ROW)
            .padding(12.dp),
    ) {
        AchievementPicture(achievement, Modifier.size(PICTURE).alpha(if (earned) 1f else .4f))
        Column(Modifier.weight(1f)) {
            BasicText(
                stringResource(achievement.texts.name),
                style = Type.Label.copy(color = if (earned) Palette.Gold else Palette.Text),
            )
            BasicText(stringResource(achievement.texts.task), style = Type.Small.copy(color = Palette.Muted))
        }
        if (earned) Icon(R.drawable.ic_check, Palette.Gold, 24.dp)
    }
}

@Composable
private fun AchievementPicture(achievement: Achievement, modifier: Modifier) {
    Box(modifier, contentAlignment = Alignment.Center) {
        when (achievement) {
            Achievement.TILE_128 -> TileImage(128, PICTURE)
            Achievement.TILE_512 -> TileImage(512, PICTURE)
            Achievement.CLASSIC_4096 -> TileImage(4096, PICTURE)
            Achievement.FOUR_PAIRS -> Icon(R.drawable.ic_pairs, Palette.Gold, PICTURE)
            Achievement.SHOT_CHAIN -> Icon(R.drawable.ic_chain, Palette.Gold, PICTURE)
            Achievement.RUSH_SCORE -> ModePicture(ModeId.RUSH)
            Achievement.WIN_CLASSIC -> ModePicture(ModeId.CLASSIC)
            Achievement.WIN_HEX -> ModePicture(ModeId.HEX)
            Achievement.WIN_CUBE -> ModePicture(ModeId.CUBE)
            Achievement.WIN_SHOOTER -> ModePicture(ModeId.SHOOTER)
            Achievement.WIN_LARGE -> ModePicture(ModeId.LARGE)
            Achievement.ALL_WINS -> Picture(R.drawable.trophy, Modifier.fillMaxSize())
        }
    }
}

@Composable
private fun ModePicture(mode: ModeId) =
    Picture(mode.texts.art, Modifier.fillMaxSize().clip(RoundedCornerShape(12.dp)), ContentScale.Crop)
