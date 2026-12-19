package com.aagstudios.symposium.domain

import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt

data class ObservationProgress(val percent: Int, val label: String)

sealed interface FlowResult<out T> {
    data class Ok<T>(val data: T) : FlowResult<T>
    data class Fail(
        val message: String,
        val code: String? = null,
        val retryAfterMs: Long? = null,
    ) : FlowResult<Nothing>
}

fun clampPercent(value: Double): Int {
    if (value.isNaN() || value.isInfinite()) return 0
    return max(0, min(100, value.roundToInt()))
}

/**
 * Keeps progress honest. Percent never goes down and the same label at the
 * same percent is not emitted twice. A new label at the same percent is allowed.
 */
class ProgressTracker(private val onProgress: ((ObservationProgress) -> Unit)? = null) {
    var percent: Int = -1
        private set
    private var lastLabel: String = ""

    fun report(percent: Double, label: String): Int {
        val next = clampPercent(percent)
        if (next < this.percent) return this.percent
        if (next == this.percent && label == lastLabel) return this.percent
        this.percent = next
        lastLabel = label
        onProgress?.invoke(ObservationProgress(next, label))
        return next
    }
}

data class RetryInfo(
    val attempt: Int,
    val nextAttempt: Int,
    val delayMs: Long,
    val message: String,
    val code: String?,
)

data class RetryOptions(
    val maxAttempts: Int = DEFAULT_MAX_ATTEMPTS,
    val baseDelayMs: Long = DEFAULT_RETRY_DELAY_MS,
    val maxDelayMs: Long = MAX_RETRY_DELAY_MS,
    val onRetry: ((RetryInfo) -> Unit)? = null,
)

const val DEFAULT_MAX_ATTEMPTS = 3
const val DEFAULT_RETRY_DELAY_MS = 700L
const val MAX_RETRY_DELAY_MS = 4000L

const val MSG_AI_REQUEST_FAILED = "The AI request failed. Nothing was saved. Try again."

/** True when another automatic try can help. */
fun isRetryableFailure(failure: FlowResult.Fail): Boolean {
    val code = failure.code ?: return false
    if (code == "bad_request" || code == "not_configured") return false
    if (code == "rate_limited") return (failure.retryAfterMs ?: 0L) <= 10_000L
    return true
}

/**
 * Runs one request with automatic retries on a stall, timeout or failure.
 * Success returns at once. Retryable failures wait a growing delay, with a
 * short extra wait when the server asks for one.
 */
suspend fun <T> runWithRetry(
    options: RetryOptions = RetryOptions(),
    sleep: suspend (Long) -> Unit = { ms -> kotlinx.coroutines.delay(ms) },
    attempt: suspend (Int) -> FlowResult<T>,
): FlowResult<T> {
    val maxAttempts = max(1, options.maxAttempts)
    val baseDelay = max(0L, options.baseDelayMs)
    val maxDelay = max(baseDelay, options.maxDelayMs)
    var last: FlowResult<T> = FlowResult.Fail(MSG_AI_REQUEST_FAILED)
    for (attemptNumber in 1..maxAttempts) {
        last = attempt(attemptNumber)
        if (last is FlowResult.Ok) return last
        val failure = last as FlowResult.Fail
        if (attemptNumber >= maxAttempts || !isRetryableFailure(failure)) return failure
        val askedWait = failure.retryAfterMs ?: 0L
        val delayMs = min(maxDelay, max(askedWait, baseDelay * 2.0.pow(attemptNumber - 1).toLong()))
        options.onRetry?.invoke(
            RetryInfo(
                attempt = attemptNumber,
                nextAttempt = attemptNumber + 1,
                delayMs = delayMs,
                message = failure.message,
                code = failure.code,
            ),
        )
        if (delayMs > 0) sleep(delayMs)
    }
    return last
}

/**
 * One-click whole Observation pipeline. It drafts the whole record once
 * (the draft step owns its own automatic retries), then saves it with the
 * caller's save step. A failed draft never starts a save.
 */
suspend fun <T> runObservationFlow(
    onProgress: ((ObservationProgress) -> Unit)? = null,
    draft: suspend ((Double) -> Unit) -> FlowResult<T>,
    save: suspend (T, (Double, String) -> Unit) -> FlowResult<Unit>,
): FlowResult<T> {
    val tracker = ProgressTracker(onProgress)
    tracker.report(3.0, "Starting the Observation")

    val draftResult: FlowResult<T> = try {
        draft { value ->
            val bounded = max(0.0, min(100.0, value))
            val mapped = 5.0 + (bounded / 100.0) * 60.0
            tracker.report(mapped, if (bounded >= 100.0) "Draft ready" else "Generating the Observation")
        }
    } catch (e: kotlinx.coroutines.CancellationException) {
        throw e
    } catch (_: Throwable) {
        FlowResult.Fail("Symposium-AI could not be reached. Nothing was saved. Check your connection and try again.")
    }
    val draftOk = draftResult as? FlowResult.Ok<T> ?: return draftResult as FlowResult.Fail

    tracker.report(68.0, "Draft ready")
    val saved: FlowResult<Unit> = try {
        save(draftOk.data) { percent, label -> tracker.report(percent, label) }
    } catch (e: kotlinx.coroutines.CancellationException) {
        throw e
    } catch (_: Throwable) {
        FlowResult.Fail("The entry was not saved. Try again.")
    }
    if (saved is FlowResult.Fail) {
        return FlowResult.Fail(saved.message.ifBlank { "The entry was not saved. Try again." }, saved.code, saved.retryAfterMs)
    }
    tracker.report(100.0, "Saved")
    return draftResult
}
