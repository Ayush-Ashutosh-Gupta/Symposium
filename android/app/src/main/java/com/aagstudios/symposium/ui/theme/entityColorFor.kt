package com.aagstudios.symposium.ui.theme

import com.aagstudios.symposium.domain.EntityTypes

fun entityColorFor(colors: SymposiumColors, entityType: String): androidx.compose.ui.graphics.Color {
    return when (entityType) {
        EntityTypes.observation -> colors.entityObservation
        EntityTypes.selfObservation -> colors.entitySelfObservation
        EntityTypes.connection -> colors.entityConnection
        EntityTypes.selfString -> colors.entitySelfString
        else -> colors.text
    }
}