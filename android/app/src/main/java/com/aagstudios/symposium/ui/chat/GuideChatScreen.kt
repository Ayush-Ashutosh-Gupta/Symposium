package com.aagstudios.symposium.ui.chat

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.ChatMessage
import com.aagstudios.symposium.domain.ChatPrompts
import com.aagstudios.symposium.domain.ChatRole
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.RetryOptions
import com.aagstudios.symposium.domain.askChatReply
import com.aagstudios.symposium.domain.cleanChatInput
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.components.GlassTopBar
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

private val GUIDE_SUGGESTIONS = listOf(
    "Pythagoras theorem",
    "Photosynthesis in plants",
    "Newton's laws of motion",
    "Quadratic equations",
    "The French Revolution",
    "Cell structure and organelles",
)

/** Study guide chat: the student picks a topic and gets step-by-step help. */
@Composable
fun GuideChatScreen(vm: SymposiumRootViewModel) {
    val ai = remember(vm) { vm.aiClient() }
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()
    var messages by remember { mutableStateOf<List<ChatMessage>>(emptyList()) }
    var input by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    var retryNote by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var nextId by remember { mutableLongStateOf(1L) }
    var generation by remember { mutableIntStateOf(0) }
    var askJob by remember { mutableStateOf<Job?>(null) }

    fun reset() {
        generation++
        askJob?.cancel()
        askJob = null
        messages = emptyList()
        input = ""
        sending = false
        retryNote = null
        error = null
        nextId = 1L
    }

    fun send(raw: String, retry: Boolean = false) {
        if (sending) return
        if (retry) {
            if (messages.lastOrNull()?.role != ChatRole.USER) return
        }
        val clean = cleanChatInput(raw)
        if (clean.isEmpty()) return
        if (!retry) {
            messages = messages + ChatMessage(nextId++, ChatRole.USER, clean)
            input = ""
        }
        error = null
        retryNote = null
        sending = true
        val gen = generation
        val history = messages
        askJob = scope.launch {
            val result = askChatReply(
                ask = { list -> ai.askMessages(list) },
                system = ChatPrompts.guideSystem(),
                history = history,
                options = RetryOptions(
                    onRetry = { info ->
                        if (gen == generation) {
                            retryNote = "No reply yet. Trying again (attempt ${info.nextAttempt})."
                        }
                    },
                ),
            )
            if (gen != generation) return@launch
            when (result) {
                is FlowResult.Ok -> {
                    messages = messages + ChatMessage(nextId++, ChatRole.ASSISTANT, result.data)
                    error = null
                }
                is FlowResult.Fail -> error = result.message
            }
            sending = false
            retryNote = null
        }
    }

    val lastUser = messages.lastOrNull { it.role == ChatRole.USER }?.content.orEmpty()
    val itemCount = messages.size + (if (sending) 1 else 0) + (if (error != null) 1 else 0)
    LaunchedEffect(itemCount) {
        if (itemCount > 0) listState.scrollToItem(itemCount - 1)
    }

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
    Column(modifier = Modifier.fillMaxHeight().widthIn(max = 860.dp).fillMaxWidth()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp)
                .padding(top = 14.dp, bottom = 4.dp),
        ) {
            GlassTopBar(
                eyebrow = "SYMPOSIUM-AI",
                title = "Study guide",
                subtitle = "Step-by-step help from Symposium-AI",
                onBack = { vm.back() },
                trailing = {
                    if (messages.isNotEmpty()) {
                        RoundIconButton(
                            icon = Icons.Rounded.Refresh,
                            contentDescription = "New topic",
                            onClick = { reset() },
                            size = 40.dp,
                        )
                    }
                },
            )
        }

        if (messages.isEmpty()) {
            ChatWelcome(
                title = "Learn one step at a time",
                body = "Pick a study topic or write your own question. The guide explains it step by step and asks you a short check question at the end of each step.",
                suggestionsTitle = "POPULAR TOPICS",
                suggestions = GUIDE_SUGGESTIONS,
                onPick = { send(it) },
                enabled = !sending,
                modifier = Modifier.weight(1f),
            )
        } else {
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                contentPadding = PaddingValues(horizontal = 18.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(messages, key = { it.id }) { message ->
                    ChatBubble(message)
                }
                if (sending) {
                    item(key = "thinking") { ChatThinking(note = retryNote) }
                }
                if (error != null) {
                    item(key = "error") {
                        MessageBanner(
                            message = error,
                            onRetry = { send(lastUser, retry = true) },
                        )
                    }
                }
            }
        }

        ChatInputBar(
            value = input,
            onValueChange = { input = it },
            onSend = { send(input) },
            enabled = !sending,
            placeholder = "Ask about any topic",
            modifier = Modifier.padding(horizontal = 18.dp, vertical = 10.dp),
        )
    }
    }
}
