package com.aagstudios.symposium.data

import android.content.Context
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody

data class SupabaseConfig(
    val supabaseUrl: String,
    val supabaseAnonKey: String,
    val websiteUrl: String
)

class SupabaseClient(private val config: SupabaseConfig) {
    private val client = OkHttpClient()
    private val baseUrl get() = config.supabaseUrl
    private val anonKey get() = config.supabaseAnonKey

    fun getSession(): String? {
        val url = "$baseUrl/rest/v1/Session?select=*&limit=1"
        val request = Request.Builder()
            .url(url)
            .header("apikey", anonKey)
            .header("Authorization", "Bearer $anonKey")
            .header("Content-Type", "application/json")
            .get()
            .build()
        try {
            val response = client.newCall(request).execute()
            if (response.isSuccessful && response.body != null) {
                return response.body!!.string()
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
        return null
    }

    fun postSession(json: String) {
        val body = json.toRequestBody("application/json".toMediaType())
        val request = Request.Builder()
            .url("$baseUrl/rest/v1/Session")
            .header("apikey", anonKey)
            .header("Authorization", "Bearer $anonKey")
            .header("Content-Type", "application/json")
            .post(body)
            .build()
        try {
            client.newCall(request).execute()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}