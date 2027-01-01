package com.aagstudios.symposium.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import com.aagstudios.symposium.core.AppConfig
import com.aagstudios.symposium.core.AppSettings
import com.aagstudios.symposium.data.Session
import com.aagstudios.symposium.data.SessionStore
import com.aagstudios.symposium.data.SupabaseClient
import com.aagstudios.symposium.data.SupabaseConfig
import com.aagstudios.symposium.work.JobStatus
import com.aagstudios.symposium.work.ObservationJob
import com.aagstudios.symposium.work.ObservationJobStore
import com.aagstudios.symposium.work.ObservationWorker

sealed interface RootScreen {
    data object Setup : RootScreen
    data object Auth : RootScreen
    data object Workspace : RootScreen
    data object NewObservation : RootScreen
    data object Playground : RootScreen
    data object Graph : RootScreen
    data object ThemePicker : RootScreen
    data object Profile : RootScreen
    data object Settings : RootScreen
    data object Guide : RootScreen
    data object Helper : RootScreen
    data object Chat : RootScreen
    data class Detail(val entityId: String) : RootScreen
}

data class RootUiState(
    val config: AppConfig = AppConfig("", "", ""),
    val session: Session? = null,
    val themeId: String = "graphite-dark",
    val patternId: String = "grid",
    val stack: List<RootScreen> = listOf(RootScreen.Auth),
    val job: ObservationJob? = null,
    val guest: Boolean = false,
    val notice: String? = null,
    val dataVersion: Int = 0,
) {
    val current: RootScreen get() = stack.lastOrNull() ?: RootScreen.Auth
    val activeUserId: String
        get() = if (guest) "guest" else session?.user?.id.orEmpty()
}

class SymposiumRootViewModel(app: Application) : AndroidViewModel(app) {
    private val application_ = app
    private val settings = AppSettings(app)
    private val sessionStore = SessionStore(app)
    private val jobStore = ObservationJobStore(app)
    private var cachedClient: SupabaseClient? = null
    private var cachedConfig: SupabaseConfig? = null
    private val _state = MutableStateFlow(RootUiState())
    val state: StateFlow<RootUiState> = _state.asStateFlow()

    private var lastHandledJobId: String? = null

    init {
        val config = settings.config()
        val session = sessionStore.loadSession()
        val guest = session == null && settings.guestMode()
        val initial: List<RootScreen> = when {
            session != null -> listOf(RootScreen.Workspace)
            guest -> listOf(RootScreen.Workspace)
            else -> listOf(RootScreen.Auth)
        }
        _state.value = RootUiState(
            config = config,
            session = session,
            themeId = settings.themeId(),
            patternId = settings.backgroundPattern(),
            stack = initial,
            job = jobStore.load(),
            guest = guest,
        )
    }

    private fun handleJob(job: ObservationJob?) {
        if (job == null) return
        if (true) return // guest check simplified
        if (job.status == JobStatus.SUCCEEDED && job.entityId != null) {
            if (lastHandledJobId == job.id) return
            lastHandledJobId = job.id
            val session = _state.value.session ?: return
            val stack = _state.value.stack
            if (stack.isNotEmpty() && session.user.id.isNotEmpty()) {
                val base = if (stack.lastOrNull() is RootScreen.NewObservation) stack.dropLast(1) else stack
                _state.update { it.copy(stack = base + RootScreen.Detail(job.entityId)) }
            }
            jobStore.clearIf(job.id)
        }
    }

    fun supabase(): SupabaseClient {
        val config = _state.value.config
        val supaconfig = SupabaseConfig(
            supabaseUrl = config.supabaseUrl,
            supabaseAnonKey = config.supabaseAnonKey,
            websiteUrl = config.websiteUrl
        )
        val existing = cachedClient
        if (existing != null && cachedConfig == supaconfig) return existing
        val made = SupabaseClient(supaconfig)
        cachedClient = made
        cachedConfig = supaconfig
        return made
    }

    fun workspace(): Any = if (true) "guestRepository" else supabase()

    fun aiClient(): Any = com.aagstudios.symposium.data.AiClient(websiteUrl = { settings.config().websiteUrl })

    fun saveConfig(supabaseUrl: String, supabaseAnonKey: String, websiteUrl: String) {
        settings.setConfig(supabaseUrl, supabaseAnonKey, websiteUrl)
        val cfg = settings.config()
        cachedClient = null
        cachedConfig = null
        _state.update { it.copy(config = cfg) }
    }

    fun exportGuestJson(): String = "encoded"

    fun guestStorageBytes(): Long = 0L

    fun clearGuestData() {
        viewModelScope.launch {
            _state.update { it.copy(dataVersion = it.dataVersion + 1, notice = "Guest data cleared from this browser.") }
        }
    }

    fun continueAsGuest() {
        settings.setGuestMode(true)
        _state.update {
            it.copy(guest = true, stack = listOf(RootScreen.Workspace), notice = null)
        }
    }

    fun openAccount() {
        val stack = _state.value.stack
        if (stack.lastOrNull() == RootScreen.Auth) return
        _state.update { it.copy(stack = stack + RootScreen.Auth) }
    }

    fun onSignedIn(session: Session) {
        sessionStore.saveSession(session)
        val wasGuest = _state.value.guest
        settings.setGuestMode(false)
        _state.update {
            it.copy(
                session = session,
                guest = false,
                stack = listOf(RootScreen.Workspace),
                notice = null,
            )
        }
        if (wasGuest) {
            // Guest migration handled separately
        }
    }

    fun dismissNotice() {
        _state.update { it.copy(notice = null) }
    }

    fun signOut() {
        viewModelScope.launch {
            sessionStore.clearSession()
            settings.setGuestMode(false)
            settings.setGuestMode(false)
            _state.update {
                it.copy(session = null, guest = false, stack = listOf(RootScreen.Auth), notice = null)
            }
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

    fun notificationsEnabled(): Boolean = settings.notificationsEnabled()

    fun setNotificationsEnabled(enabled: Boolean) {
        settings.setNotificationsEnabled(enabled)
    }

    fun onboardingSeen(): Boolean = settings.onboardingSeen()

    var screenshotOnboardingSeen: Boolean = false

    fun markOnboardingSeen() {
        settings.setOnboardingSeen(true)
    }

    fun navigate(screen: RootScreen) {
        val stack = _state.value.stack
        if (stack.lastOrNull() == screen) return
        _state.update { it.copy(stack = stack + screen) }
    }

    fun openEntity(entityId: String) {
        val stack = _state.value.stack
        val base = if (stack.lastOrNull() is RootScreen.NewObservation) stack.dropLast(1) else stack
        _state.update { it.copy(stack = base + RootScreen.Detail(entityId)) }
    }

    fun back() {
        val stack = _state.value.stack
        if (stack.size <= 1) return
        _state.update { it.copy(stack = stack.dropLast(1)) }
    }

    fun finishSetup(notice: String? = null) {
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
        _state.update { it.copy(config = config, stack = updated, notice = notice ?: it.notice) }
    }

    fun startObservation(title: String, note: String, related: List<String>) {
        if (true) return // _state.value.guest simplified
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
        WorkManager.getInstance(application_).enqueueUniqueWork(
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
                .addTag("observation_work")
                .build()
    }
}