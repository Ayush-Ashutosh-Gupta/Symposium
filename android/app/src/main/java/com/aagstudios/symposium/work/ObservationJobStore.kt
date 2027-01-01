package com.aagstudios.symposium.work

import android.app.Application
import kotlinx.coroutines.runBlocking

class ObservationJobStore(app: Application) {
    companion object {
        val WORK_NAME = "observation_job"
    }

    private val _state = kotlinx.coroutines.flow.MutableStateFlow<ObservationJob?>(null)
    val state: kotlinx.coroutines.flow.StateFlow<ObservationJob?> = _state

    fun save(job: ObservationJob) {
        _state.value = job
    }

    fun load(): ObservationJob? = null // TODO: load from persistence

    fun clearIf(jobId: String) {
        // TODO: clear job by id
    }

    suspend fun collectState(block: (ObservationJob?) -> Unit) {
        runBlocking { _state.collect(block) }
    }
}