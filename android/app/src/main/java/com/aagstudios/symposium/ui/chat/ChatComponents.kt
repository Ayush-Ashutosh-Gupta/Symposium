package com.aagstudios.symposium.ui.chat

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.CHAT_MAX_INPUT
import com.aagstudios.symposium.domain.ChatMessage
import com.aagstudios.symposium.domain.ChatRole
import com.aagstudios.symposium.ui.components.GhostButton
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassReveal
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.LoadingIndicator
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type

/** One chat message. User messages sit on the right, Symposium-AI on the left. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun ChatBubble(message: ChatMessage, modifier: Modifier = Modifier) {
    val c = SymposiumTheme.colors
    val isUser = message.role == ChatRole.USER
    val clipboard = LocalClipboardManager.current
    GlassReveal(modifier = modifier, offsetDp = 10.dp) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start,
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(0.9f),
            horizontalAlignment = if (isUser) Alignment.End else Alignment.Start,
        ) {
            if (!isUser) {
                Text("SYMPOSIUM-AI", style = Type.label, color = c.accent, modifier = Modifier.padding(start = 4.dp))
                Spacer(Modifier.height(5.dp))
                Box(
                    modifier = Modifier.combinedClickable(
                        onClick = {},
                        onLongClick = { clipboard.setText(AnnotatedString(message.content)) },
                    ),
                ) {
                    GlassCard(
                        modifier = Modifier.fillMaxWidth(),
                        shape = GlassRadii.smallCard,
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
                        elevated = false,
                        edgeLine = false,
                    ) {
                        Text(message.content, style = Type.body, color = c.text)
                    }
                }
            } else {
                GlassTile(
                    modifier = Modifier.combinedClickable(
                        onClick = {},
                        onLongClick = { clipboard.setText(AnnotatedString(message.content)) },
                    ),
                    shape = GlassRadii.smallCard,
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
                    elevated = false,
                    edgeLine = false,
                    borderColor = c.accent,
                    shimmer = false,
                ) {
                    Text(message.content, style = Type.body, color = c.text)
                }
            }
        }
    }
    }
}

/** A calm error bubble with a retry action. */
@Composable
fun ChatErrorBubble(
    message: String,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    GlassCard(
        modifier = modifier.fillMaxWidth(),
        shape = GlassRadii.smallCard,
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
        elevated = false,
        edgeLine = false,
        borderColor = c.error.copy(alpha = 0.55f),
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("SYMPOSIUM-AI", style = Type.label, color = c.error)
            Text(message, style = Type.body, color = c.text)
            GhostButton(text = "Try again", onClick = onRetry, tint = c.error)
        }
    }
}

/** Loading row shown while Symposium-AI writes a reply. */
@Composable
fun ChatThinking(note: String?, modifier: Modifier = Modifier) {
    val c = SymposiumTheme.colors
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.Start,
    ) {
        GlassCard(
            shape = GlassRadii.smallCard,
            quiet = true,
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
            elevated = false,
            edgeLine = false,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                LoadingIndicator(color = c.accent, size = 14.dp)
                Spacer(Modifier.width(10.dp))
                Text(
                    note ?: "Symposium-AI is typing…",
                    style = Type.small,
                    color = c.mutedText,
                )
            }
        }
    }
}

/** Message input with a visible send or stop button. */
@Composable
fun ChatInputBar(
    value: String,
    onValueChange: (String) -> Unit,
    onSend: () -> Unit,
    enabled: Boolean,
    placeholder: String,
    sending: Boolean = false,
    onStop: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    val canSend = enabled && !sending && value.isNotBlank()
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Bottom,
    ) {
        GlassTextField(
            label = "",
            value = value,
            onValueChange = { if (it.length <= CHAT_MAX_INPUT + 200) onValueChange(it) },
            modifier = Modifier.weight(1f),
            placeholder = placeholder,
            singleLine = false,
            maxLines = 4,
            minHeight = 50.dp,
            enabled = enabled && !sending,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
            keyboardActions = KeyboardActions(onSend = { if (canSend) onSend() }),
        )
        Spacer(Modifier.width(10.dp))
        if (sending && onStop != null) {
            RoundIconButton(
                icon = Icons.Rounded.Stop,
                contentDescription = "Stop",
                onClick = onStop,
                size = 50.dp,
                tint = c.error,
            )
        } else {
            RoundIconButton(
                icon = Icons.Rounded.Send,
                contentDescription = "Send",
                onClick = { if (canSend) onSend() },
                size = 50.dp,
                tint = if (canSend) c.accent else c.mutedText.copy(alpha = 0.5f),
            )
        }
    }
}

/** Welcome card and a list of topics or questions to start the chat. */
@Composable
fun ChatWelcome(
    title: String,
    body: String,
    suggestionsTitle: String,
    suggestions: List<String>,
    onPick: (String) -> Unit,
    enabled: Boolean,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        GlassCard(modifier = Modifier.fillMaxWidth(), strong = true) {
            GlassSectionHeader(
                eyebrow = "SYMPOSIUM-AI",
                title = title,
                subtitle = body,
            )
        }
        Spacer(Modifier.height(2.dp))
        Text(suggestionsTitle, style = Type.label, color = c.mutedText)
        for (item in suggestions) {
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                shape = GlassRadii.smallCard,
                quiet = true,
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
                elevated = false,
                edgeLine = false,
                onClick = { onPick(item) },
                enabled = enabled,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        item,
                        style = Type.bodyStrong,
                        color = if (enabled) c.text else c.mutedText,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    Spacer(Modifier.width(8.dp))
                    Box(
                        modifier = Modifier
                            .size(5.dp)
                            .clip(GlassRadii.pill)
                            .background(if (enabled) c.accent else c.mutedText.copy(alpha = 0.4f)),
                    )
                }
            }
        }
    }
}
