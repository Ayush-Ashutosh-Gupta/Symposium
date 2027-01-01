package com.aagstudios.symposium.data

data class Session(
    val user: User
)

data class User(
    val id: String,
    val email: String?
)