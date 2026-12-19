package com.aagstudios.symposium.domain

import com.aagstudios.symposium.core.Json
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope

/**
 * Symposium-AI prompts and draft steps for one Observation. This mirrors the
 * website service: one whole-draft call first, then a per-step fallback, with
 * automatic retries owned by each request.
 */
object AiPrompts {
    const val JSON_RULES =
        "Reply with one JSON object only. No markdown. Do not invent sources, links or citations. If you are unsure, use an empty string or an empty list for that field."
    const val CONTEXT_RULE =
        "Use the Attachment notes when they are given. They are the user's own material. Do not invent facts that are not in the topic, the note, or the attachment notes."

    fun systemPromptForObservation(): String =
        "Make one whole Observation in one JSON reply. $JSON_RULES Keys: stage1, stage2, tags, summary, selfString, relatedTitles. stage1: hook, centralQuestion, questions, initialUnderstanding, reasonsToInvestigate. stage2: explanation, principles, mechanisms, history, mathematics, applications, examples, relatedConcepts, furtherQuestions, sources. Keep lists short (max 5 items each). rules: 1. tags must come from the topic text itself. 2. Only link to an entry the user already owns, by exact title from the list. Never invent a title. 3. Link only when the two entries truly share a tag, a word in both texts, the same source, or the same Connection. If unsure, do not link. 4. For each suggested title (at most 3), set shared to the exact quoted tag, word, source or Connection name the two entries share, for example \"sky\". The server checks this and drops the link if it is not true. 5. explanation in stage2 must be a full paragraph of at least 40 characters. If you cannot write it, leave it empty and the whole draft fails. 6. sources: [] unless certain. 7. Self-String: only when truly personal, title must be new."

    const val SYSTEM_EXTRAS =
        "Suggest tags and connections for one Observation. $JSON_RULES Keys: tags (3 to 5 short lowercase single words from the topic, no spaces), summary (1 sentence), selfString ({title, interpretation}; one tentative personal connection, editable), relatedTitles (exact titles from the list only with a shared claim, or []). Link only when the entries truly share a tag, a word in both texts, a source, or a Connection. Quote the shared word inside double quotes in the shared field. If unsure, leave relatedTitles empty."

    const val SYSTEM_STAGE1 =
        "You write heuristic introductions that invite curiosity. $JSON_RULES $CONTEXT_RULE Fields: hook (a short conceptual hook), centralQuestion (one central problem), questions (list of investigative questions), initialUnderstanding (a gentle first explanation), reasonsToInvestigate (list)."

    const val SYSTEM_STAGE2 =
        "You write deep explanations. $JSON_RULES $CONTEXT_RULE Fields: explanation (a full paragraph, at least 40 characters), principles (list), mechanisms, history, mathematics, applications (list), examples (list), relatedConcepts (list), furtherQuestions (list), sources (list of {label,url}; leave empty unless you are certain of the URL)."

    const val MSG_BAD_FIELDS = "The AI reply did not match the expected fields. Nothing was saved."
    const val MSG_STAGE2_MISSING = "Stage 2 came back empty. Nothing was saved. Try the generation again."
    const val MSG_STAGE2_EMPTY_TWICE = "Stage 2 came back empty after two tries. Nothing was saved. Try again."

    fun systemPromptForExpansion(): String =
        "You help develop the user's own notes. $JSON_RULES Field: expansion (a short paragraph that develops the note without changing its meaning)."

    const val MSG_EXPANSION_EMPTY = "No AI draft was returned. Nothing was saved."
    const val MSG_EXPANSION_BAD = "The AI draft did not match the expected fields. Nothing was saved."

    fun contextBlock(context: String?): String {
        val text = (context ?: "").trim()
        if (text.isEmpty()) return ""
        return "\nAttachment notes (the user's own uploaded material):\n" + text.take(12000)
    }

    fun cleanRelatedInput(relatedTitles: List<String>?): List<String> =
        (relatedTitles ?: emptyList()).map { it.trim() }.filter { it.isNotEmpty() }.take(40)
}

private fun AiReply.toFlowFail(): FlowResult.Fail? = when (this) {
    is AiReply.Fail -> FlowResult.Fail(message, code, retryAfterMs)
    is AiReply.Ok -> null
}

private fun AiReply.isTerminal(): Boolean = this is AiReply.Fail && code != null && isTerminalFailureCode(code)

private fun FlowResult.Fail.isTerminal(): Boolean = code != null && isTerminalFailureCode(code)

private suspend fun askJsonResilient(
    ask: AskJson,
    system: String,
    user: String,
    options: RetryOptions,
    sleep: suspend (Long) -> Unit,
): FlowResult<org.json.JSONObject> = runWithRetry(options, sleep) { attempt ->
    when (val reply = ask(system, user)) {
        is AiReply.Ok -> FlowResult.Ok(reply.data)
        is AiReply.Fail -> FlowResult.Fail(reply.message, reply.code, reply.retryAfterMs)
    }
}

suspend fun draftStage1(
    ask: AskJson,
    title: String,
    context: String? = null,
    options: RetryOptions = RetryOptions(),
    sleep: suspend (Long) -> Unit = { ms -> kotlinx.coroutines.delay(ms) },
): FlowResult<Stage1Draft> {
    val result = askJsonResilient(
        ask,
        AiPrompts.SYSTEM_STAGE1,
        "Topic: $title${AiPrompts.contextBlock(context)}",
        options,
        sleep,
    )
    if (result is FlowResult.Fail) return result
    val data = (result as FlowResult.Ok).data
    val parsed = DraftParser.parseStage1Reply(data)
        ?: return FlowResult.Fail("The AI draft did not match the expected fields. Nothing was saved.")
    return FlowResult.Ok(parsed)
}

suspend fun draftStage2(
    ask: AskJson,
    title: String,
    context: String? = null,
    options: RetryOptions = RetryOptions(),
    sleep: suspend (Long) -> Unit = { ms -> kotlinx.coroutines.delay(ms) },
): FlowResult<Stage2Draft> {
    suspend fun askOnce(): FlowResult<Stage2Draft> {
        val result = askJsonResilient(
            ask,
            AiPrompts.SYSTEM_STAGE2,
            "Topic: $title${AiPrompts.contextBlock(context)}",
            options,
            sleep,
        )
        if (result is FlowResult.Fail) return result
        val data = (result as FlowResult.Ok).data
        val parsed = DraftParser.parseStage2Reply(data)
            ?: return FlowResult.Fail("The AI draft did not match the expected fields. Nothing was saved.")
        return FlowResult.Ok(DraftParser.cleanSources(parsed))
    }

    var best = askOnce()
    if (best is FlowResult.Fail && best.isTerminal()) return best
    if (best is FlowResult.Fail || !DraftParser.isStage2Complete((best as FlowResult.Ok).data)) {
        val second = askOnce()
        if (second is FlowResult.Ok && DraftParser.isStage2Complete(second.data)) return second
        if (second is FlowResult.Fail && second.isTerminal()) return second
        if (second is FlowResult.Ok) best = second
    }
    if (best is FlowResult.Fail) return best
    val ok = best as FlowResult.Ok
    if (!DraftParser.isStage2Complete(ok.data)) {
        return FlowResult.Fail("Stage 2 came back empty after two tries. Nothing was saved. Try again.")
    }
    return ok
}

suspend fun draftObservationExtras(
    ask: AskJson,
    title: String,
    note: String? = null,
    context: String? = null,
    relatedTitles: List<String>? = null,
    options: RetryOptions = RetryOptions(),
    sleep: suspend (Long) -> Unit = { ms -> kotlinx.coroutines.delay(ms) },
): FlowResult<ObservationExtras> {
    val related = AiPrompts.cleanRelatedInput(relatedTitles)
    val userText = buildString {
        append("Topic: ").append(title)
        if (note != null) append("\nNote: ").append(note)
        append(AiPrompts.contextBlock(context))
        if (related.isNotEmpty()) append("\nExisting entries: ").append(related.joinToString(" | "))
    }
    val result = askJsonResilient(ask, AiPrompts.SYSTEM_EXTRAS, userText, options, sleep)
    if (result is FlowResult.Fail) return result
    val data = (result as FlowResult.Ok).data
    val extras = DraftParser.parseExtras(data)
        ?: return FlowResult.Fail(AiPrompts.MSG_BAD_FIELDS)
    return FlowResult.Ok(extras)
}

/** One attempt at the whole Observation, reporting progress 0 to 100 on its own scale. */
private suspend fun draftObservationOnce(
    ask: AskJson,
    title: String,
    note: String?,
    context: String?,
    relatedTitles: List<String>?,
    options: RetryOptions,
    sleep: suspend (Long) -> Unit,
    now: () -> Long,
    onProgress: (Double) -> Unit,
): FlowResult<ObservationDraft> {
    val trimmedNote = (note ?: "").trim()
    val related = AiPrompts.cleanRelatedInput(relatedTitles)
    val userText = buildString {
        append("Topic: ").append(title)
        if (trimmedNote.isNotEmpty()) append("\nNote: ").append(trimmedNote)
        append(AiPrompts.contextBlock(context))
        if (related.isNotEmpty()) {
            append("\nExisting related entries in this workspace (use exact titles): ")
            append(related.joinToString(" | "))
        }
    }
    val startedAt = now()
    onProgress(15.0)
    val result = askJsonResilient(ask, AiPrompts.systemPromptForObservation(), userText, options, sleep)
    onProgress(50.0)
    if (result is FlowResult.Fail) return result

    val data = (result as FlowResult.Ok).data
    val parsed = DraftParser.parseObservationDraft(data)
    if (parsed != null &&
        DraftParser.isStage1Complete(parsed.stage1) &&
        DraftParser.isStage2Complete(parsed.stage2)
    ) {
        onProgress(100.0)
        val self = if (parsed.selfString.title.trim().isNotEmpty()) parsed.selfString else SelfStringDraft()
        return FlowResult.Ok(
            ObservationDraft(
                stage1 = parsed.stage1,
                stage2 = DraftParser.cleanSources(parsed.stage2),
                tags = DraftParser.cleanDraftTags(parsed.tags),
                summary = parsed.summary,
                selfString = self,
                relatedTitles = DraftParser.cleanRelatedSuggestions(parsed.relatedTitles),
            ),
        )
    }

    if (now() - startedAt > 25_000L) {
        return FlowResult.Fail(AiPrompts.MSG_BAD_FIELDS)
    }
    onProgress(55.0)

    val (s1, extrasDraft) = coroutineScope {
        val a = async { draftStage1(ask, title, context, options, sleep) }
        val b = async { draftObservationExtras(ask, title, note, context, relatedTitles, options, sleep) }
        a.await() to b.await()
    }
    onProgress(70.0)
    if (s1 is FlowResult.Fail && s1.isTerminal()) return s1
    if (extrasDraft is FlowResult.Fail && extrasDraft.isTerminal()) return extrasDraft

    var s2 = draftStage2(ask, title, context, options, sleep)
    onProgress(82.0)
    if (s2 is FlowResult.Fail && s2.isTerminal()) return s2
    if (s2 is FlowResult.Ok && !DraftParser.isStage2Complete(s2.data)) {
        onProgress(86.0)
        s2 = draftStage2(ask, title, context, options, sleep)
        onProgress(90.0)
    }

    val extras = if (extrasDraft is FlowResult.Ok) {
        extrasDraft.data
    } else {
        ObservationExtras(emptyList(), "", SelfStringDraft(), emptyList())
    }
    if (s1 is FlowResult.Ok && DraftParser.isStage1Complete(s1.data) &&
        s2 is FlowResult.Ok && DraftParser.isStage2Complete(s2.data)
    ) {
        onProgress(100.0)
        return FlowResult.Ok(
            ObservationDraft(
                stage1 = s1.data,
                stage2 = DraftParser.cleanSources(s2.data),
                tags = extras.tags,
                summary = extras.summary,
                selfString = extras.selfString,
                relatedTitles = extras.relatedTitles,
            ),
        )
    }
    if (s1 is FlowResult.Ok) {
        return FlowResult.Fail("Stage 1 was made, but ${AiPrompts.MSG_STAGE2_MISSING}")
    }
    return FlowResult.Fail(AiPrompts.MSG_BAD_FIELDS)
}

/**
 * One-click whole Observation draft. Progress goes 5, then the attempt's own
 * progress, then 100 on success.
 */
suspend fun draftObservation(
    ask: AskJson,
    title: String,
    note: String? = null,
    context: String? = null,
    relatedTitles: List<String>? = null,
    options: RetryOptions = RetryOptions(),
    sleep: suspend (Long) -> Unit = { ms -> kotlinx.coroutines.delay(ms) },
    now: () -> Long = { System.currentTimeMillis() },
    onProgress: ((Double) -> Unit)? = null,
): FlowResult<ObservationDraft> {
    onProgress?.invoke(5.0)
    val result = draftObservationOnce(
        ask = ask,
        title = title,
        note = note,
        context = context,
        relatedTitles = relatedTitles,
        options = options,
        sleep = sleep,
        now = now,
        onProgress = { value -> onProgress?.invoke(value) },
    )
    if (result is FlowResult.Ok) onProgress?.invoke(100.0)
    return result
}

/** Expands one note into a short paragraph. Mirrors the website draftExpansion. */
suspend fun draftExpansion(
    ask: AskJson,
    text: String,
    options: RetryOptions = RetryOptions(),
    sleep: suspend (Long) -> Unit = { ms -> kotlinx.coroutines.delay(ms) },
): FlowResult<String> {
    val userText = "Note:\n" + text.take(8000)
    val result = askJsonResilient(ask, AiPrompts.systemPromptForExpansion(), userText, options, sleep)
    if (result is FlowResult.Fail) return result
    val data = (result as FlowResult.Ok).data
    val expansion = Json.optString(data, "expansion")
        ?: return FlowResult.Fail(AiPrompts.MSG_EXPANSION_BAD)
    val clean = expansion.trim()
    if (clean.isEmpty()) return FlowResult.Fail(AiPrompts.MSG_EXPANSION_EMPTY)
    return FlowResult.Ok(clean)
}
