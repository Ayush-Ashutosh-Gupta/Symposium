package com.aagstudios.symposium.domain

/** Wording and constants for the local guest workspace. */
object GuestMode {
    const val USER_ID = "guest-local"
    const val WORKSPACE_ID = "guest-workspace"
    const val WORKSPACE_NAME = "Personal workspace"
    const val EMAIL_LABEL = "Guest · this browser only"
    const val DISPLAY_NAME = "Guest"

    const val AUTH_NOTE =
        "Guest mode keeps your entries only on this device. Sign in later to move them to your account when the network allows."
    const val WORKSPACE_NOTE =
        "Guest data stays on this device. Sign in later to keep the same entries in your account."
    const val AI_ACCOUNT_NOTE =
        "Generating a new observation with Symposium-AI needs an account. In guest mode, your observation is saved on this device without AI. Sign in to use Symposium-AI generation."
    const val DETAIL_NOTE =
        "This guest entry is saved on this device only. Sign in to move it to your account and use Symposium-AI generation."
    const val MOVE_SUCCESS = "Your guest entries were moved to your account."

    fun moveReport(moved: Int, kept: Int, failure: String? = null): String? {
        if (moved == 0 && kept == 0) return null
        val reason = failure?.trim().orEmpty()
        return when {
            kept == 0 -> "Moved $moved guest ${if (moved == 1) "entry" else "entries"} to your account."
            moved == 0 -> listOf(
                "Your guest entries stayed on this device and were not moved.",
                reason,
            ).filter { it.isNotBlank() }.joinToString(" ")
            else -> listOf(
                "Moved $moved guest ${if (moved == 1) "entry" else "entries"} to your account.",
                "$kept stayed on this device.",
                reason,
            ).filter { it.isNotBlank() }.joinToString(" ")
        }
    }
}
