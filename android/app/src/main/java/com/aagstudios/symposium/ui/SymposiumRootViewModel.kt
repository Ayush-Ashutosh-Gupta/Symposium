package com.aagstudios.symposium.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import com.aagstudios.symposium.core.AppConfig
import com.aagstudios.symposium.core.AppSettings
import com.aagstudios.symposium.data.AiClient
import com.aagstudios.symposium.data.Session
import com.aagstudios.symposium.data.SessionStore
import com.aagstudios.symposium.data.SupabaseClient
import com.aagstudios.symposium.work.JobStatus
import com.aagstudios.symposium.work.ObservationJob
import com.aagstudios.symposium.work.ObservationJobStore
import com.aagstudios.symposium.work.ObservationWorker
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

sealed interface RootScreen {
    data object Setup : RootScreen
    data object Auth : RootScreen
    data object Workspace : RootScreen
    data object NewObservation : RootScreen
    data object Playground : RootScreen
    data object Guide : RootScreen
    data object Helper : RootScreen
    data class Detail(val entityId: String) : RootScreen
}

data class RootUiState(
    val config: AppConfig = AppConfig("", "", ""),
    val session: Session? = null,
    val themeId: String = "graphite-dark",
    val patternId: String = "grid",
    val stack: List<RootScreen> = listOf(RootScreen.Auth),
    val job: ObservationJob? = null,
) {
    val current: RootScreen get() = stack.lastOrNull() ?: RootScreen.Auth
}

class SymposiumRootViewModel(app: Application) : AndroidViewModel(app) {
    private val settings = AppSettings(app)
    private val sessionStore = SessionStore(app)
    private val jobStore = ObservationJobStore(app)
    private val _state = MutableStateFlow(RootUiState())
    val state: StateFlow<RootUiState> = _state.asStateFlow()

    private var lastHandledJobId: String? = null

    init {
        val config = settings.config()
        val session = sessionStore.load()
        val initial: List<RootScreen> = when {
            !config.isComplete -> listOf(RootScreen.Setup)
            session == null -> listOf(RootScreen.Auth)
            else -> listOf(RootScreen.Workspace)
        }
        _state.value = RootUiState(
            config = config,
            session = session,
            themeId = settings.themeId(),
            patternId = settings.backgroundPattern(),
            stack = initial,
            job = jobStore.load(),
        )
        jobStore.publishSaved()

        viewModelScope.launch {
            ObservationJobStore.state.collect { job ->
                _state.update { it.copy(job = job) }
                handleJob(job)
            }
        }
    }

    private fun handleJob(job: ObservationJob?) {
        if (job == null) return
        if (job.status == JobStatus.SUCCEEDED && job.entityId != null) {
            if (lastHandledJobId == job.id) return
            lastHandledJobId = job.id
            val session = _state.value.session ?: return
            val stack = _state.value.stack
            if (stack.isNotEmpty() && session.user.id.isNotEmpty()) {
                // Open the new entry, drop the New observation screen from the stack.
                val base = if (stack.lastOrNull() is RootScreen.NewObservation) stack.dropLast(1) else stack
                _state.update { it.copy(stack = base + RootScreen.Detail(job.entityId)) }
            }
            jobStore.clearIf(job.id)
        }
    }

    fun supabase(): SupabaseClient = SupabaseClient(_state.value.config, sessionStore)

    fun aiClient(): AiClient = AiClient(websiteUrl = { settings.config().websiteUrl })

    fun saveConfig(supabaseUrl: String, supabaseAnonKey: String, websiteUrl: String) {
        settings.saveConfig(supabaseUrl, supabaseAnonKey, websiteUrl)
        val config = settings.config()
        _state.update { it.copy(config = config) }
    }

    fun onSignedIn(session: Session) {
        sessionStore.save(session)
        _state.update { it.copy(session = session, stack = listOf(RootScreen.Workspace)) }
    }

    fun signOut() {
        viewModelScope.launch {
            try {
                supabase().signOut()
            } catch (_: Throwable) {
                // Local sign out still happens.
            }
            sessionStore.clear()
            _state.update { it.copy(session = null, stack = listOf(RootScreen.Auth)) }
        }
    }

    fun setTheme(id: String) {
        settings.setThemeId(id)
        _state.update { it.copy(themeId = settings.themeId()) }
    }

    fun setBackgroundPattern(id: String) {
        settings.setBackgroundPattern(id)
        _state.update { it.copy(patternId = settings.backgroundPattern()) }
    }

    fun navigate(screen: RootScreen) {
        val stack = _state.value.stack
        if (stack.lastOrNull() == screen) return
        _state.update { it.copy(stack = stack + screen) }
    }

    fun back() {
        val stack = _state.value.stack
        if (stack.size <= 1) return
        _state.update { it.copy(stack = stack.dropLast(1)) }
    }

    fun finishSetup() {
        val config = settings.config()
        val stack = _state.value.stack
        val updated = if (stack.firstOrNull() == RootScreen.Setup) {
            when {
                _state.value.session != null -> listOf(RootScreen.Workspace)
                config.isComplete -> listOf(RootScreen.Auth)
                else -> stack
            }
        } else {
            if (stack.size > 1) stack.dropLast(1) else stack
        }
        _state.update { it.copy(config = config, stack = updated) }
    }

    fun startObservation(title: String, note: String, related: List<String>) {
        val app = getApplication<Application>()
        val now = System.currentTimeMillis()
        val cleanTitle = title.trim()
        val cleanNote = note.trim()
        val cleanRelated = related.map { it.trim() }.filter { it.isNotEmpty() }.take(8)
        val job = ObservationJob(
            id = ObservationWorker.newJobId(),
            title = cleanTitle,
            note = cleanNote,
            relatedTitles = cleanRelated,
            status = JobStatus.RUNNING,
            percent = 0,
            label = "Starting the Observation",
            error = null,
            entityId = null,
            retryMessage = null,
            createdAt = now,
            updatedAt = now,
        )
        lastHandledJobId = null
        jobStore.save(job)
        val request = observationRequest(job)
        WorkManager.getInstance(app).enqueueUniqueWork(
            ObservationJobStore.WORK_NAME,
            ExistingWorkPolicy.REPLACE,
            request,
        )
    }

    fun dismissJob() {
        val job = _state.value.job ?: return
        if (job.status != JobStatus.RUNNING) jobStore.clearIf(job.id)
    }

    companion object {
        fun observationRequest(job: ObservationJob) =
            OneTimeWorkRequestBuilder<ObservationWorker>()
                .setInputData(
                    workDataOf(
                        ObservationWorker.KEY_JOB_ID to job.id,
                        ObservationWorker.KEY_TITLE to job.title,
                        ObservationWorker.KEY_NOTE to job.note,
                        ObservationWorker.KEY_RELATED to job.relatedTitles.toTypedArray(),
                    ),
                )
                .addTag(ObservationJobStore.WORK_NAME)
                .build()
    }
}
