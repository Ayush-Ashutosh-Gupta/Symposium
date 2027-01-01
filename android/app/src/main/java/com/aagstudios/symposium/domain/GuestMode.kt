package com.aagstudios.symposium.domain

object GuestMode {
    const val USER_ID = "guest"
}

fun moveReport(moved: Int, kept: Int, failure: String?): String? {
    return if (failure != null) failure else null
}