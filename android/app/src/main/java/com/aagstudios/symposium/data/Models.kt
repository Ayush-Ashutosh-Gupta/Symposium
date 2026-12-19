package com.aagstudios.symposium.data

/** Local user record from a Supabase session. */
data class AuthUser(
    val id: String,
    val email: String,
    val displayName: String,
)

/** Supabase session persisted on the device. */
data class Session(
    val accessToken: String,
    val refreshToken: String,
    val expiresAtMs: Long,
    val user: AuthUser,
)

data class Workspace(
    val id: String,
    val name: String,
)

/** One entity row for lists. Stage 2 body is never part of this model. */
data class EntitySummary(
    val id: String,
    val entityType: String,
    val title: String,
    val summary: String?,
    val createdAt: String,
    val updatedAt: String,
    val revealedAt: String?,
    val hasStage2: Boolean,
)

/** One full entity row for the detail screen. Stage 2 still stays hidden. */
data class EntityRecord(
    val id: String,
    val entityType: String,
    val title: String,
    val summary: String?,
    val contentJson: String,
    val createdAt: String,
    val updatedAt: String,
    val revealedAt: String?,
    val hasStage2: Boolean,
)

data class RevealData(
    val stage2Json: String,
    val revealedAt: String?,
)

object EntityTypes {
    const val OBSERVATION = "observation"
    const val SELF_OBSERVATION = "self_observation"
    const val CONNECTION = "connection"
    const val SELF_STRING = "self_string"

    val all = listOf(OBSERVATION, SELF_OBSERVATION, CONNECTION, SELF_STRING)

    fun label(type: String): String = when (type) {
        OBSERVATION -> "Observation"
        SELF_OBSERVATION -> "Self-observation"
        CONNECTION -> "Connection"
        SELF_STRING -> "Self-string"
        else -> "Entry"
    }

    fun pluralLabel(type: String): String = when (type) {
        OBSERVATION -> "Observations"
        SELF_OBSERVATION -> "Self-observations"
        CONNECTION -> "Connections"
        SELF_STRING -> "Self-strings"
        else -> "Entries"
    }

    fun description(type: String): String = when (type) {
        OBSERVATION -> "Formal knowledge you want to understand and develop."
        SELF_OBSERVATION -> "Your own thinking. Private by default."
        CONNECTION -> "An analytical relationship between observations."
        SELF_STRING -> "A personal relationship between ideas, as you see it."
        else -> ""
    }
}
