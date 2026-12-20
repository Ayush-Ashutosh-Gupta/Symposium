package com.aagstudios.symposium.ui.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.CHAT_MAX_INPUT
import com.aagstudios.symposium.domain.ChatMessage
import com.aagstudios.symposium.domain.ChatRole
import com.aagstudios.symposium.ui.components.GlassShapeSmall
import com.aagstudios.symposium.ui.components.GlassSurface
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type

/** One chat message. User messages sit on the right, Symposium-AI on the left. */
@Composable
fun ChatBubble(message: ChatMessage, modifier: Modifier = Modifier) {
    val c = SymposiumTheme.colors
    val isUser = message.role == ChatRole.USER
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start,
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(0.9f),
            horizontalAlignment = if (isUser) Alignment.End else Alignment.Start,
        ) {
            if (!isUser) {
                Text("Symposium-AI", style = Type.label, color = c.mutedText)
                Spacer(Modifier.height(4.dp))
                GlassSurface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = GlassShapeSmall,
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
                ) {
                    Text(message.content, style = Type.body, color = c.text)
                }
            } else {
                val shape = RoundedCornerShape(16.dp)
                Box(
                    modifier = Modifier
                        .clip(shape)
                        .background(c.accent, shape)
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                ) {
                    Text(message.content, style = Type.body, color = c.background)
                }
            }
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
        GlassSurface(
            shape = GlassShapeSmall,
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                CircularProgressIndicator(
                    modifier = Modifier.size(14.dp),
                    color = c.accent,
                    strokeWidth = 2.dp,
                )
                Spacer(Modifier.width(10.dp))
                Text(
                    note ?: "Symposium-AI is thinking…",
                    style = Type.small,
                    color = c.mutedText,
                )
            }
        }
    }
}

/** Message input with a send button. Multi-line up to four lines. */
@Composable
fun ChatInputBar(
    value: String,
    onValueChange: (String) -> Unit,
    onSend: () -> Unit,
    enabled: Boolean,
    placeholder: String,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    val canSend = enabled && value.isNotBlank()
    val shape = RoundedCornerShape(16.dp)
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Bottom,
    ) {
        BasicTextField(
            value = value,
            onValueChange = { if (it.length <= CHAT_MAX_INPUT + 200) onValueChange(it) },
            enabled = enabled,
            modifier = Modifier.weight(1f),
            textStyle = Type.body.copy(color = if (enabled) c.text else c.mutedText),
            cursorBrush = SolidColor(c.accent),
            maxLines = 4,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
            keyboardActions = KeyboardActions(onSend = { if (canSend) onSend() }),
            decorationBox = { inner ->
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 50.dp)
                        .clip(shape)
                        .background(c.glassHighlight.copy(alpha = 0.4f * c.glassHighlight.alpha + 0.04f), shape)
                        .border(1.dp, c.border, shape)
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                ) {
                    if (value.isEmpty()) {
                        Text(placeholder, style = Type.body, color = c.mutedText.copy(alpha = 0.7f))
                    }
                    inner()
                }
            },
        )
        Spacer(Modifier.width(10.dp))
        RoundIconButton(
            icon = Icons.Rounded.Send,
            contentDescription = "Send",
            onClick = { if (canSend) onSend() },
            size = 50.dp,
            tint = if (canSend) c.accent else c.mutedText.copy(alpha = 0.5f),
        )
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
        GlassSurface(modifier = Modifier.fillMaxWidth(), strong = true) {
            Text(title, style = Type.title, color = c.text)
            Spacer(Modifier.height(6.dp))
            Text(body, style = Type.body, color = c.mutedText)
        }
        Text(suggestionsTitle, style = Type.label, color = c.mutedText)
        for (item in suggestions) {
            val shape = RoundedCornerShape(14.dp)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(c.glassHighlight.copy(alpha = 0.4f * c.glassHighlight.alpha + 0.04f), shape)
                    .border(1.dp, c.border, shape)
                    .clickable(enabled = enabled) { onPick(item) }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Text(
                    item,
                    style = Type.bodyStrong,
                    color = if (enabled) c.text else c.mutedText,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}
