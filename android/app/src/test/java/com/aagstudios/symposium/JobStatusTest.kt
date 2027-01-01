package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*

class JobStatusTest {

    @Test
    fun runningNotSucceeded() {
        val running = com.aagstudios.symposium.work.JobStatus.RUNNING
        val notSucceeded = running != com.aagstudios.symposium.work.JobStatus.SUCCEEDED
        assertTrue(notSucceeded)
    }

    @Test
    fun succeededNotRunning() {
        val s = com.aagstudios.symposium.work.JobStatus.SUCCEEDED
        val notRunning = s != com.aagstudios.symposium.work.JobStatus.RUNNING
        assertTrue(notRunning)
    }

    @Test
    fun failedNotRunning() {
        val f = com.aagstudios.symposium.work.JobStatus.FAILED
        val notRunning = f != com.aagstudios.symposium.work.JobStatus.RUNNING
        assertTrue(notRunning)
    }

    @Test
    fun allValuesAreValid() {
        val values = com.aagstudios.symposium.work.JobStatus.values()
        assertTrue(values.isNotEmpty())
        assertTrue(values.contains(com.aagstudios.symposium.work.JobStatus.RUNNING))
        assertTrue(values.contains(com.aagstudios.symposium.work.JobStatus.SUCCEEDED))
        assertTrue(values.contains(com.aagstudios.symposium.work.JobStatus.FAILED))
    }
}