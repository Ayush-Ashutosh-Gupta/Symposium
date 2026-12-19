package com.aagstudios.symposium

import android.app.Application
import androidx.work.ExistingWorkPolicy
import androidx.work.WorkManager
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.work.JobStatus
import com.aagstudios.symposium.work.ObservationJobStore

class SymposiumApp : Application() {
    override fun onCreate() {
        super.onCreate()
        val store = ObservationJobStore(this)
        store.publishSaved()
        val job = store.load()
        if (job != null && job.status == JobStatus.RUNNING) {
            // Resume a job whose worker did not survive the app being closed.
            WorkManager.getInstance(this).enqueueUniqueWork(
                ObservationJobStore.WORK_NAME,
                ExistingWorkPolicy.KEEP,
                SymposiumRootViewModel.observationRequest(job),
            )
        }
    }
}
