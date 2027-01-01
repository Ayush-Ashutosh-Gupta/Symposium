package com.aagstudios.symposium.work

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters

class ObservationWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    companion object {
        const val KEY_JOB_ID = "job_id"
        const val KEY_TITLE = "title"
        const val KEY_NOTE = "note"
        const val KEY_RELATED = "related"

        fun newJobId(): String = "obs_${System.currentTimeMillis()}"
    }

    override suspend fun doWork(): Result {
        return Result.success()
    }
}