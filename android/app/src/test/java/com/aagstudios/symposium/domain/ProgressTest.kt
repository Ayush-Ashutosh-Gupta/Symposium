package com.aagstudios.symposium.domain

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ProgressTest {
    @Test
    fun clampPercent_keepsValueBetween0And100() {
        assertEquals(0, clampPercent(-4.0))
        assertEquals(0, clampPercent(Double.NaN))
        assertEquals(0, clampPercent(Double.POSITIVE_INFINITY))
        assertEquals(100, clampPercent(140.0))
        assertEquals(42, clampPercent(41.6))
        assertEquals(42, clampPercent(42.4))
    }

    @Test
    fun tracker_neverGoesDown_andSkipsDuplicateReports() {
        val seen = ArrayList<ObservationProgress>()
        val tracker = ProgressTracker { seen.add(it) }
        tracker.report(10.0, "A")
        tracker.report(10.0, "A")
        tracker.report(5.0, "B")
        tracker.report(10.0, "B")
        tracker.report(50.0, "C")
        assertEquals(listOf(10 to "A", 10 to "B", 50 to "C"), seen.map { it.percent to it.label })
        assertEquals(50, tracker.percent)
    }

    @Test
    fun retryableFailures() {
        assertFalse(isRetryableFailure(FlowResult.Fail("x", null)))
        assertFalse(isRetryableFailure(FlowResult.Fail("x", "bad_request")))
        assertFalse(isRetryableFailure(FlowResult.Fail("x", "not_configured")))
        assertTrue(isRetryableFailure(FlowResult.Fail("x", "timeout")))
        assertTrue(isRetryableFailure(FlowResult.Fail("x", "busy")))
        assertTrue(isRetryableFailure(FlowResult.Fail("x", "upstream_error")))
        assertTrue(isRetryableFailure(FlowResult.Fail("x", "bad_reply")))
        assertTrue(isRetryableFailure(FlowResult.Fail("x", "rate_limited", 5_000L)))
        assertTrue(isRetryableFailure(FlowResult.Fail("x", "rate_limited", null)))
        assertFalse(isRetryableFailure(FlowResult.Fail("x", "rate_limited", 60_000L)))
    }

    @Test
    fun runWithRetry_succeedsAfterRetryableFailures_withGrowingDelay() = runTest {
        val delays = ArrayList<Long>()
        val retries = ArrayList<RetryInfo>()
        var calls = 0
        val result = runWithRetry(
            options = RetryOptions(
                maxAttempts = 4,
                baseDelayMs = 500,
                maxDelayMs = 1_500,
                onRetry = { retries.add(it) },
            ),
            sleep = { delays.add(it) },
        ) { attempt ->
            calls = attempt
            if (attempt < 3) FlowResult.Fail("fail", "timeout") else FlowResult.Ok("ok")
        }
        assertEquals(FlowResult.Ok("ok"), result)
        assertEquals(3, calls)
        assertEquals(listOf(500L, 1_000L), delays)
        assertEquals(listOf(1, 2), retries.map { it.attempt })
        assertEquals(listOf(2, 3), retries.map { it.nextAttempt })
    }

    @Test
    fun runWithRetry_honoursServerWaitTime_upToMax() = runTest {
        val delays = ArrayList<Long>()
        val result = runWithRetry(
            options = RetryOptions(maxAttempts = 2, baseDelayMs = 100, maxDelayMs = 4_000),
            sleep = { delays.add(it) },
        ) { attempt ->
            if (attempt == 1) FlowResult.Fail("slow down", "rate_limited", 2_500L) else FlowResult.Ok(1)
        }
        assertEquals(FlowResult.Ok(1), result)
        assertEquals(listOf(2_500L), delays)
    }

    @Test
    fun runWithRetry_stopsAtOnceOnPermanentFailure() = runTest {
        var attempts = 0
        val result = runWithRetry(sleep = { }) {
            attempts++
            FlowResult.Fail("bad", "bad_request")
        }
        assertTrue(result is FlowResult.Fail)
        assertEquals(1, attempts)
        assertEquals("bad", (result as FlowResult.Fail).message)
    }

    @Test
    fun runWithRetry_stopsAfterMaxAttempts() = runTest {
        var attempts = 0
        val result = runWithRetry(options = RetryOptions(maxAttempts = 3, baseDelayMs = 0), sleep = { }) {
            attempts++
            FlowResult.Fail("busy", "busy")
        }
        assertTrue(result is FlowResult.Fail)
        assertEquals("busy", (result as FlowResult.Fail).code)
        assertEquals(3, attempts)
    }

    @Test
    fun runObservationFlow_reportsRisingProgressAndCompletes() = runTest {
        val seen = ArrayList<ObservationProgress>()
        var savedValue = ""
        val result = runObservationFlow(
            onProgress = { seen.add(it) },
            draft = { report ->
                report(0.0)
                report(50.0)
                FlowResult.Ok("draft")
            },
            save = { value, report ->
                savedValue = value
                report(80.0, "Saving Stage 1")
                FlowResult.Ok(Unit)
            },
        )
        assertEquals(FlowResult.Ok("draft"), result)
        assertEquals("draft", savedValue)
        assertEquals(100, seen.last().percent)
        assertEquals("Saved", seen.last().label)
        assertTrue(seen.map { it.percent }.zipWithNext().all { (a, b) -> b >= a })
        assertTrue(seen.any { it.percent == 35 })
        assertTrue(seen.any { it.percent == 80 })
    }

    @Test
    fun runObservationFlow_failedDraftNeverSaves() = runTest {
        var saved = false
        val result = runObservationFlow<String>(
            draft = { FlowResult.Fail("no draft", "timeout") },
            save = { _, _ ->
                saved = true
                FlowResult.Ok(Unit)
            },
        )
        assertTrue(result is FlowResult.Fail)
        assertEquals("no draft", (result as FlowResult.Fail).message)
        assertFalse(saved)
    }

    @Test
    fun runObservationFlow_saveFailureReturnsSaveMessage() = runTest {
        val result = runObservationFlow(
            draft = { FlowResult.Ok("draft") },
            save = { _, _ -> FlowResult.Fail("not saved", "upstream_error") },
        )
        assertTrue(result is FlowResult.Fail)
        assertEquals("not saved", (result as FlowResult.Fail).message)
        assertEquals("upstream_error", result.code)
    }

    @Test
    fun runObservationFlow_turnedExceptionIntoFriendlyFailure() = runTest {
        val result = runObservationFlow<String>(
            draft = { throw IllegalStateException("boom") },
            save = { _, _ -> FlowResult.Ok(Unit) },
        )
        assertTrue(result is FlowResult.Fail)
        assertTrue((result as FlowResult.Fail).message.contains("Symposium-AI"))
    }
}
