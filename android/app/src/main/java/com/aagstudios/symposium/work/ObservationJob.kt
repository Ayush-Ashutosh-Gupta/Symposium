package com.aagstudios.symposium.work

import java.util.concurrent.TimeUnit

data class ObservationJob(
    val id: String,
    val title: String,
    val note: String,
    val relatedTitles: List<String>,
    val status: JobStatus,
    val percent: Int,
    val label: String,
    val error: String?,
    val entityId: String?,
    val retryMessage: String?,
    val createdAt: Long,
    val updatedAt: Long
)