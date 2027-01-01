package com.aagstudios.symposium.core

data class AppConfig(
    val supabaseUrl: String,
    val supabaseAnonKey: String,
    val websiteUrl: String,
    val isComplete: Boolean = false
)