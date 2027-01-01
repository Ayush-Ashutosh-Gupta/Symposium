package com.aagstudios.symposium.domain

data class EntityRecord(
    val id: String,
    val title: String,
    val description: String?,
    val createdAt: Long,
    val updatedAt: Long
)

data class CanvasModel(
    val cards: List<EntityRecord>,
    val links: List<EntityRecord>
)