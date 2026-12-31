package com.miti99.twopoweleven.ui.settings

import android.content.ActivityNotFoundException
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.dp
import com.miti99.twopoweleven.R
import com.miti99.twopoweleven.data.Settings
import com.miti99.twopoweleven.ui.common.ButtonPair
import com.miti99.twopoweleven.ui.common.LocalFeedback
import com.miti99.twopoweleven.ui.common.Overlay
import com.miti99.twopoweleven.ui.common.TextButton
import com.miti99.twopoweleven.ui.common.Tones
import com.miti99.twopoweleven.ui.common.coveredBy
import com.miti99.twopoweleven.ui.game.BodyText
import com.miti99.twopoweleven.ui.theme.Palette
import com.miti99.twopoweleven.ui.theme.Type
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private val ROW = RoundedCornerShape(18.dp)
private const val AUTHOR = "https://miti99.com"
private const val FONT_LICENCE = "Baloo2-OFL.txt"
private val PRIVACY = listOf(
    R.string.privacy_summary_title to R.string.privacy_summary,
    R.string.privacy_stored_title to R.string.privacy_stored,
    R.string.privacy_share_title to R.string.privacy_share,
    R.string.privacy_backup_title to R.string.privacy_backup,
    R.string.privacy_permissions_title to R.string.privacy_permissions,
    R.string.privacy_links_title to R.string.privacy_links,
    R.string.privacy_delete_title to R.string.privacy_delete,
    R.string.privacy_children_title to R.string.privacy_children,
    R.string.privacy_contact_title to R.string.privacy_contact,
)

@Composable
fun SettingsOverlay(visible: Boolean, settings: Settings, onChange: ((Settings) -> Settings) -> Unit, onWipe: () -> Unit, onClose: () -> Unit) {
    var askWipe by rememberSaveable { mutableStateOf(false) }
    var showLicence by rememberSaveable { mutableStateOf(false) }
    var showPrivacy by rememberSaveable { mutableStateOf(false) }
    Overlay(
        visible = visible,
        title = stringResource(R.string.settings),
        onDismiss = onClose,
        modifier = Modifier.coveredBy(askWipe || showLicence || showPrivacy),
        actions = { TextButton(stringResource(R.string.settings_close), onClose, Modifier.fillMaxWidth(), Tones.Gold) },
    ) {
        Toggle(stringResource(R.string.settings_sound), settings.sound) { on -> onChange { it.copy(sound = on) } }
        Toggle(stringResource(R.string.settings_vibration), settings.vibration) { on -> onChange { it.copy(vibration = on) } }
        MotionChoice(settings.reducedMotion) { choice -> onChange { it.copy(reducedMotion = choice) } }
        About(onLicence = { showLicence = true }, onPrivacy = { showPrivacy = true })
        TextButton(stringResource(R.string.settings_wipe), { askWipe = true }, Modifier.fillMaxWidth(), Tones.Careful)
    }
    Overlay(
        visible = visible && askWipe,
        title = stringResource(R.string.settings_wipe_title),
        onDismiss = { askWipe = false },
        actions = {
            ButtonPair(
                {
                    TextButton(stringResource(R.string.settings_wipe_yes), {
                        askWipe = false
                        onWipe()
                    }, it, Tones.Red)
                },
                { TextButton(stringResource(R.string.settings_wipe_no), { askWipe = false }, it, Tones.Gold) },
            )
        },
    ) {
        BodyText(stringResource(R.string.settings_wipe_text))
    }
    Overlay(
        visible = visible && showLicence,
        title = "Baloo 2",
        onDismiss = { showLicence = false },
        actions = {
            TextButton(stringResource(R.string.settings_close), { showLicence = false }, Modifier.fillMaxWidth(), Tones.Gold)
        },
    ) {
        val assets = LocalContext.current.assets
        val text by produceState("") {
            value = withContext(Dispatchers.IO) { assets.open(FONT_LICENCE).bufferedReader().use { it.readText() } }
        }
        BasicText(text, style = Type.Small.copy(color = Palette.Muted))
    }
    Overlay(
        visible = visible && showPrivacy,
        title = stringResource(R.string.privacy_title),
        onDismiss = { showPrivacy = false },
        actions = {
            TextButton(stringResource(R.string.settings_close), { showPrivacy = false }, Modifier.fillMaxWidth(), Tones.Gold)
        },
    ) {
        BasicText(stringResource(R.string.privacy_meta), style = Type.Small.copy(color = Palette.Muted), modifier = Modifier.fillMaxWidth())
        PRIVACY.forEach { (title, text) ->
            Column(verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.fillMaxWidth()) {
                BasicText(stringResource(title), style = Type.Label, modifier = Modifier.semantics { heading() })
                BasicText(stringResource(text), style = Type.Small.copy(color = Palette.Muted))
            }
        }
    }
}

@Composable
private fun Toggle(name: String, on: Boolean, onChange: (Boolean) -> Unit) {
    val feedback = LocalFeedback.current
    val place by animateFloatAsState(if (on) 1f else 0f, label = "toggle")
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clip(ROW)
            .background(Palette.Panel)
            .toggleable(on, role = Role.Switch) {
                feedback.tap()
                onChange(it)
            }
            .heightIn(min = 56.dp)
            .padding(horizontal = 16.dp, vertical = 8.dp),
    ) {
        BasicText(name, style = Type.Label, modifier = Modifier.weight(1f))
        Box(
            Modifier.size(56.dp, 32.dp).background(if (on) Palette.Gold else Palette.CardTop, CircleShape).padding(4.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            Box(
                Modifier
                    .size(24.dp)
                    .graphicsLayer { translationX = place * 24.dp.toPx() }
                    .background(if (on) Tones.Gold.ink else Palette.Muted, CircleShape),
            )
        }
    }
}

@Composable
private fun MotionChoice(chosen: Boolean?, onChange: (Boolean?) -> Unit) {
    val feedback = LocalFeedback.current
    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.fillMaxWidth().background(Palette.Panel, ROW).padding(horizontal = 16.dp, vertical = 12.dp),
    ) {
        BasicText(stringResource(R.string.settings_motion), style = Type.Label)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup()) {
            listOf(null to R.string.settings_motion_system, true to R.string.settings_motion_on, false to R.string.settings_motion_off)
                .forEach { (choice, name) ->
                    val selected = choice == chosen
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .weight(if (choice == null) 1.5f else 1f)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (selected) Palette.Gold else Palette.CardTop)
                            .selectable(selected, role = Role.RadioButton) {
                                feedback.tap()
                                onChange(choice)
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
}

@Composable
private fun About(onLicence: () -> Unit, onPrivacy: () -> Unit) {
    val context = LocalContext.current
    val links = LocalUriHandler.current
    val version = context.packageManager.getPackageInfo(context.packageName, 0).versionName.orEmpty()
    val small = Type.Small.copy(color = Palette.Muted, textAlign = TextAlign.Center)
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier.fillMaxWidth().background(Palette.Panel, ROW).padding(16.dp),
    ) {
        BasicText(stringResource(R.string.settings_about), style = Type.Label)
        BasicText(stringResource(R.string.settings_version, version), style = small)
        BasicText(stringResource(R.string.settings_original), style = small)
        BasicText(stringResource(R.string.settings_font), style = small)
        TextButton(stringResource(R.string.settings_font_licence), onLicence)
        TextButton(stringResource(R.string.privacy_title), onPrivacy)
        val before = stringResource(R.string.credit_before)
        val name = stringResource(R.string.credit_name)
        val after = stringResource(R.string.credit_after)
        BasicText(
            buildAnnotatedString {
                append("$before ")
                val look = TextLinkStyles(SpanStyle(color = Palette.Gold, textDecoration = TextDecoration.Underline))
                val link = LinkAnnotation.Url(AUTHOR, look) {
                    // A phone without a browser has nothing to open it with.
                    try {
                        links.openUri(AUTHOR)
                    } catch (_: ActivityNotFoundException) {
                    } catch (_: IllegalArgumentException) {
                    }
                }
                withLink(link) { append(name) }
                append(" $after")
            },
            style = Type.Label.copy(textAlign = TextAlign.Center),
            modifier = Modifier.padding(vertical = 12.dp),
        )
    }
}
