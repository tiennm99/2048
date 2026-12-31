package com.miti99.twopoweleven.ui.home

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.data.Overview
import com.miti99.twopoweleven.data.Progress
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.play.groupDigits
import com.miti99.twopoweleven.ui.ModeGroup
import com.miti99.twopoweleven.ui.common.BlockSurface
import com.miti99.twopoweleven.ui.common.Icon
import com.miti99.twopoweleven.ui.common.IconButton
import com.miti99.twopoweleven.ui.common.Picture
import com.miti99.twopoweleven.ui.common.Tone
import com.miti99.twopoweleven.ui.common.Tones
import com.miti99.twopoweleven.ui.group
import com.miti99.twopoweleven.ui.texts
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type
import com.miti99.twopoweleven.ui.theme.accent

private val GAP = 14.dp

/** All modes, the challenge of the day, and the way back into the last unfinished game. */
@Composable
fun HomeScreen(
    overview: Overview?,
    today: Long,
    scroll: ScrollState,
    onOpen: (ModeId) -> Unit,
    onDaily: () -> Unit,
    onStats: () -> Unit,
    onSettings: () -> Unit,
    modifier: Modifier = Modifier,
) {
    BoxWithConstraints(modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        val columns = if (maxWidth < 560.dp) 2 else 3
        Column(
            verticalArrangement = Arrangement.spacedBy(GAP),
            modifier = Modifier
                .verticalScroll(scroll)
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .widthIn(max = 880.dp)
                .padding(horizontal = 16.dp, vertical = 8.dp),
        ) {
            Box(Modifier.fillMaxWidth()) {
                val name = stringResource(R.string.logo)
                Picture(
                    R.drawable.logo,
                    Modifier
                        .align(Alignment.Center)
                        .padding(top = 12.dp, start = 54.dp, end = 54.dp)
                        .widthIn(max = 300.dp)
                        .aspectRatio(1000f / 420)
                        .semantics { contentDescription = name },
                )
                IconButton(R.drawable.ic_stats, stringResource(R.string.stats_open), onStats, Modifier.align(Alignment.TopStart))
                IconButton(R.drawable.ic_settings, stringResource(R.string.settings), onSettings, Modifier.align(Alignment.TopEnd))
            }
            val last = overview?.last
            if (last != null) {
                ContinueButton(last, overview.modes.getValue(last), onClick = { onOpen(last) })
            }
            DailyCard(today, overview?.daily, onDaily)
            ModeGroup.entries.forEach { group ->
                BasicText(
                    stringResource(group.title),
                    style = Type.Title,
                    modifier = Modifier.padding(start = 4.dp, top = 6.dp).semantics { heading() },
                )
                ModeId.entries.filter { it.group == group }.chunked(columns).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(GAP), modifier = Modifier.height(IntrinsicSize.Max)) {
                        row.forEach { mode ->
                            ModeCard(mode, overview?.modes?.get(mode), { onOpen(mode) }, Modifier.weight(1f).fillMaxHeight())
                        }
                        repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
private fun ContinueButton(mode: ModeId, progress: Progress, onClick: () -> Unit) {
    BlockSurface(onClick, Modifier.fillMaxWidth().testTag("continue"), Tones.Gold, corner = 22.dp, edge = 6.dp) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 10.dp),
        ) {
            Icon(R.drawable.ic_play, Tones.Gold.ink, 34.dp)
            Column(Modifier.weight(1f)) {
                BasicText(stringResource(R.string.home_continue), style = Type.Title.copy(color = Tones.Gold.ink))
                BasicText(
                    stringResource(R.string.home_continue_detail, stringResource(mode.texts.name), groupDigits(progress.score)),
                    style = Type.Label.copy(color = Tones.Gold.ink),
                )
            }
        }
    }
}

@Composable
private fun ModeCard(mode: ModeId, progress: Progress?, onClick: () -> Unit, modifier: Modifier) {
    val texts = mode.texts
    val edge = mode.accent.copy(alpha = .55f).compositeOver(Color.Black)
    BlockSurface(onClick, modifier.testTag("mode-${mode.key}"), Tone(Palette.CardTop, Palette.Card, edge, Color.White), corner = 22.dp, edge = 6.dp) {
        Column(Modifier.padding(6.dp)) {
            Picture(
                texts.art,
                Modifier.fillMaxWidth().aspectRatio(1.5f).clip(RoundedCornerShape(17.dp)),
                contentScale = ContentScale.Crop,
            )
            Column(Modifier.padding(start = 8.dp, end = 8.dp, top = 8.dp, bottom = 6.dp).weight(1f, fill = true)) {
                BasicText(stringResource(texts.name), style = Type.Label.copy(fontSize = Type.Button.fontSize))
                BasicText(stringResource(texts.tagline), style = Type.Small.copy(color = Palette.Muted))
                Spacer(Modifier.weight(1f).padding(top = 6.dp))
                val best = progress?.best ?: 0
                FlowRow(
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    itemVerticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(R.drawable.ic_trophy, if (best > 0) Palette.Gold else Palette.Muted, 18.dp)
                        Spacer(Modifier.width(6.dp))
                        val spoken = stringResource(R.string.home_best, groupDigits(best))
                        BasicText(
                            if (best > 0) groupDigits(best) else stringResource(R.string.home_no_best),
                            style = if (best > 0) Type.Label.copy(color = Palette.Gold) else Type.Small.copy(color = Palette.Muted),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = if (best > 0) Modifier.semantics { contentDescription = spoken } else Modifier,
                        )
                    }
                    if (progress?.playing == true) {
                        BasicText(
                            stringResource(R.string.home_playing),
                            style = Type.Small.copy(color = Palette.Gold),
                            maxLines = 1,
                            modifier = Modifier.background(Palette.Gold.copy(alpha = .16f), RoundedCornerShape(8.dp)).padding(horizontal = 7.dp),
                        )
                    }
                }
            }
        }
    }
}
