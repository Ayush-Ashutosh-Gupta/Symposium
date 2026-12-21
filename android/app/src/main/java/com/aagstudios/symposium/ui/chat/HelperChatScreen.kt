package com.aagstudios.symposium.ui.chat

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.data.HelperChatStore
import com.aagstudios.symposium.domain.ChatMessage
import com.aagstudios.symposium.domain.ChatPrompts
import com.aagstudios.symposium.domain.ChatRole
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.RetryOptions
import com.aagstudios.symposium.domain.askChatReply
import com.aagstudios.symposium.domain.cleanChatInput
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassDialog
import com.aagstudios.symposium.ui.components.GlassSkeletonCard
import com.aagstudios.symposium.ui.components.GlassTopBar
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

private val HELPER_SUGGESTIONS = listOf(
    "How do I create an observation?",
    "What is the Playground?",
    "How does Stage 2 work?",
    "How do I change the theme?",
)

/** General helper chat. Conversation history stays on this device. */
@Composable
fun HelperChatScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val context = LocalContext.current
    val userId = state.session?.user?.id?.takeIf { it.isNotBlank() } ?: "local"
    val store = remember(userId) { HelperChatStore(context, userId) }
    val ai by lazy { vm.aiClient() }
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()

    var messages by remember(userId) { mutableStateOf(emptyList<ChatMessage>()) }
    var input by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    var retryNote by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var nextId by remember(userId) { mutableLongStateOf(1L) }
    var generation by remember { mutableIntStateOf(0) }
    var askJob by remember { mutableStateOf<Job?>(null) }
    var historyLoading by remember(userId) { mutableStateOf(true) }
    var showClearDialog by remember { mutableStateOf(false) }

    LaunchedEffect(userId) {
        val loaded = store.load()
        messages = loaded
        nextId = (loaded.maxOfOrNull { it.id } ?: 0L) + 1L
        historyLoading = false
    }

    val isAtBottom by remember {
        derivedStateOf {
            val info = listState.layoutInfo
            val lastVisible = info.visibleItemsInfo.lastOrNull()?.index ?: -1
            lastVisible >= info.totalItemsCount - 2
        }
    }

    fun updateMessages(next: List<ChatMessage>) {
        messages = next
        store.save(next)
    }

    fun clearHistory() {
        generation++
        askJob?.cancel()
        askJob = null
        messages = emptyList()
        store.clear()
        input = ""
        sending = false
        retryNote = null
        error = null
        nextId = 1L
    }

    fun stop() {
        askJob?.cancel()
        askJob = null
        sending = false
        retryNote = null
    }

    fun send(raw: String, retry: Boolean = false) {
        if (sending) return
        if (retry) {
            if (messages.lastOrNull()?.role != ChatRole.USER) return
        }
        val clean = cleanChatInput(raw)
        if (clean.isEmpty()) return
        if (!retry) {
            updateMessages(messages + ChatMessage(nextId++, ChatRole.USER, clean))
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
                system = ChatPrompts.helperSystem(),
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
                    updateMessages(messages + ChatMessage(nextId++, ChatRole.ASSISTANT, result.data))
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
        if (itemCount > 0 && isAtBottom) listState.animateScrollToItem(itemCount - 1)
    }

    val c = SymposiumTheme.colors

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
    Column(modifier = Modifier.fillMaxHeight().widthIn(max = 860.dp).fillMaxWidth().imePadding()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp)
                .padding(top = 14.dp, bottom = 4.dp),
        ) {
            GlassTopBar(
                eyebrow = "SYMPOSIUM-AI",
                title = "Helper",
                subtitle = "Ask about Symposium or your studies",
                onBack = { vm.back() },
                trailing = {
                    if (messages.isNotEmpty()) {
                        RoundIconButton(
                            icon = Icons.Rounded.DeleteOutline,
                            contentDescription = "Clear chat history",
                            onClick = { showClearDialog = true },
                            size = 40.dp,
                        )
                    }
                },
            )
        }

        if (historyLoading) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 18.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                repeat(3) { GlassSkeletonCard(lines = 3) }
            }
        } else if (messages.isEmpty()) {
            ChatWelcome(
                title = "How can I help?",
                body = "Ask me how to use Symposium, or ask a study question. Your chat history is saved on this phone.",
                suggestionsTitle = "TRY ONE OF THESE",
                suggestions = HELPER_SUGGESTIONS,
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
                contentPadding = PaddingValues(start = 18.dp, top = 12.dp, end = 18.dp, bottom = 96.dp),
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
                        ChatErrorBubble(
                            message = error!!,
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
            placeholder = "Ask a question",
            sending = sending,
            onStop = { stop() },
            modifier = Modifier.padding(horizontal = 18.dp, vertical = 10.dp),
        )
    }
    }

    if (showClearDialog) {
        GlassDialog(onDismissRequest = { showClearDialog = false }) {
            Text("Clear chat history?", style = Type.title, color = c.text)
            Spacer(Modifier.height(8.dp))
            Text("This removes all saved messages from this phone.", style = Type.small, color = c.mutedText)
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                com.aagstudios.symposium.ui.components.GhostButton(text = "Cancel", onClick = { showClearDialog = false }, modifier = Modifier.weight(1f))
                PrimaryButton(text = "Clear", onClick = { showClearDialog = false; clearHistory() }, modifier = Modifier.weight(1f))
            }
        }
    }
}
