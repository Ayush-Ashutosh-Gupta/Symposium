package com.aagstudios.symposium.ui.workspace

import android.app.Application
import android.content.Context

class TestApplication : Application() {
    fun attach(context: Context) = attachBaseContext(context)
}