package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*
import com.aagstudios.symposium.work.JobStatus

class JobStatusTest {

    @Test
    fun running_isNotSucceeded() {
        val running = JobStatus.RUNNING
        assertNotEqual(running, JobStatus.SUCCEEDED)
    }

    @Test
    fun succeeded_is terminal() {
        val s = JobStatus.SUCCEEDED
        assertNotEqual(s, JobStatus.RUNNING)
    }

    @Test
    fun failed_isNotRunning() {
        val f = JobStatus.FAILED
        assertNotEqual(f, JobStatus.RUNNING)
    }

    @Test
    fun valuesAreDistinct() {
        val values = enumValues(JobStatus::class.java)
        assertTrue(values.size >= 3)
        assertTrue(values[0] != values[1])
    }
}