package com.aagstudios.symposium.data

import com.aagstudios.symposium.core.Json
import java.io.IOException
import java.io.InterruptedIOException
import java.net.UnknownHostException

const val MSG_SUPABASE_NOT_CONFIGURED =
    "Account sign-in is not set up in this build. Open Setup and add the public Supabase Project URL and anon key, or continue as guest."
const val MSG_DB_ERROR = "The database request failed. Try again in a moment."
const val MSG_NOT_SIGNED_IN = "Sign in again to continue."
const val MSG_SIGN_IN_FAILED = "Email or password is not correct."
const val MSG_SIGN_UP_FAILED = "The account could not be created. Check the email and try again."
const val MSG_NETWORK_FAILED = "Could not reach the Supabase server. Check your internet connection and try again."
const val MSG_CONFIRM_EMAIL =
    "The account is created. Open the confirmation link in your email, then sign in."
const val MSG_RESET_SENT =
    "If an account exists for this email, Supabase has sent a password reset link. Open the link in your inbox to set a new password."
const val MSG_RESET_FAILED = "The password reset link could not be sent."

/** Clear, accurate messages for every Supabase network, auth and REST failure. */
object SupabaseErrors {
    const val MSG_TIMEOUT =
        "The Supabase server took too long to answer. Check your connection and try again. If it keeps happening, check that the project is not paused in Supabase."
    const val MSG_NETWORK = MSG_NETWORK_FAILED
    const val MSG_DNS = "Could not find the Supabase server. Check your internet connection and the Supabase Project URL in Setup."
    const val MSG_WRONG_URL = "The Supabase URL is not correct. Open Setup and use the Project URL that ends with supabase.co."
    const val MSG_BAD_KEY = "The Supabase anon key is not correct. Open Setup and paste the public anon or publishable key."
    const val MSG_PAUSED = "The Supabase project is paused. Open the Supabase dashboard, restore the project, then try again."
    const val MSG_SERVER = "The Supabase server is not available right now. Try again in a moment."
    const val MSG_SERVER_BUSY = "The Supabase server is busy. The app tried again and could not get an answer. Try again in a minute."
    const val MSG_RATE_LIMIT = "Too many attempts. Wait a minute and try again."
    const val MSG_EMAIL_NOT_CONFIRMED = "Confirm your email first. Open the link in your inbox, then sign in."
    const val MSG_EMAIL_EXISTS = "An account with this email already exists. Sign in instead, or open the confirmation link in your inbox."
    const val MSG_WEAK_PASSWORD = "Use a stronger password with at least 8 characters."
    const val MSG_SIGNUP_DISABLED = "New sign-ups are turned off for this project. Turn on Email sign-ups in Supabase → Authentication → Providers."
    const val MSG_BAD_REPLY = "Supabase sent an answer the app could not read. Check the Supabase Project URL in Setup."
    const val MSG_RLS = "The database refused this change. Check the table rules (RLS) in Supabase."
    const val MSG_TABLES = "The database tables are missing. Run the Supabase migration files on this project."
    const val MSG_HTTP = "Supabase refused the request."

    data class Mapped(val message: String, val code: String)

    /** Maps a thrown network error to an accurate message. */
    fun networkFailure(error: Throwable): Mapped = when (error) {
        is InterruptedIOException -> Mapped(MSG_TIMEOUT, "timeout")
        is UnknownHostException -> Mapped(MSG_DNS, "dns")
        is IOException -> Mapped(MSG_NETWORK, "network")
        else -> Mapped(MSG_NETWORK, "network")
    }

    /** Maps a non-2xx Supabase Auth response. */
    fun authHttpError(status: Int, body: String, signUp: Boolean): Mapped {
        val parsed = Json.parseObject(body)
        val code = (Json.optString(parsed, "error_code") ?: Json.optString(parsed, "error")).orEmpty().lowercase()
        val description = safeMessage(parsed)
        val lower = description.lowercase()

        if (status == 540 || lower.contains("paused")) return Mapped(MSG_PAUSED, "paused")
        if (status == 429 || code.contains("rate_limit") || lower.contains("rate limit")) {
            return Mapped(MSG_RATE_LIMIT, "rate_limited")
        }
        if (lower.contains("email not confirmed") || code == "email_not_confirmed") {
            return Mapped(MSG_EMAIL_NOT_CONFIRMED, "email_not_confirmed")
        }
        if (code == "user_already_exists" || code == "email_exists" || lower.contains("already registered")) {
            return Mapped(MSG_EMAIL_EXISTS, "email_exists")
        }
        if (code == "weak_password" || lower.contains("password should be") || lower.contains("password is too weak")) {
            return Mapped(MSG_WEAK_PASSWORD, "weak_password")
        }
        if (code == "signup_disabled" || code == "email_provider_disabled" || code == "provider_disabled") {
            return Mapped(MSG_SIGNUP_DISABLED, "signup_disabled")
        }
        if (code == "invalid_credentials" || code == "invalid_grant" || lower.contains("invalid login credentials")) {
            return Mapped(MSG_SIGN_IN_FAILED, "invalid_credentials")
        }
        if (code == "email_address_invalid" || code == "validation_failed" || lower.contains("unable to validate email")) {
            return Mapped("Enter a valid email address and a password of at least 8 characters.", "bad_request")
        }
        if (isBadKey(status, lower)) return Mapped(MSG_BAD_KEY, "bad_key")
        if (status == 404) return Mapped(MSG_WRONG_URL, "wrong_url")
        if (parsed == null || body.trimStart().startsWith("<")) {
            return if (status in 500..599) Mapped("$MSG_SERVER (HTTP $status)", "server")
            else Mapped(MSG_WRONG_URL, "wrong_url")
        }
        if (status in 500..599) return Mapped("$MSG_SERVER (HTTP $status)", "server")
        if (status == 401 || status == 403) {
            return Mapped("Supabase refused the request (HTTP $status). Check the public anon key in Setup.", "auth")
        }
        val fallback = if (signUp) MSG_SIGN_UP_FAILED else MSG_SIGN_IN_FAILED
        val detail = detailSuffix(status, description)
        return Mapped("$fallback$detail", "auth")
    }

    /** Maps a non-2xx Supabase Auth password-reset response. */
    fun passwordResetHttpError(status: Int, body: String): Mapped {
        val parsed = Json.parseObject(body)
        val code = (Json.optString(parsed, "error_code") ?: Json.optString(parsed, "error")).orEmpty().lowercase()
        val description = safeMessage(parsed)
        val lower = description.lowercase()

        if (status == 540 || lower.contains("paused")) return Mapped(MSG_PAUSED, "paused")
        if (status == 429 || code.contains("rate_limit") || lower.contains("rate limit")) {
            return Mapped(MSG_RATE_LIMIT, "rate_limited")
        }
        if (code == "email_address_invalid" || lower.contains("unable to validate email") || lower.contains("invalid email")) {
            return Mapped("Enter a valid email address.", "bad_request")
        }
        if (isBadKey(status, lower)) return Mapped(MSG_BAD_KEY, "bad_key")
        if (status == 404) return Mapped(MSG_WRONG_URL, "wrong_url")
        if (parsed == null || body.trimStart().startsWith("<")) {
            return if (status in 500..599) Mapped("$MSG_SERVER (HTTP $status)", "server")
            else Mapped(MSG_WRONG_URL, "wrong_url")
        }
        if (status in 500..599) return Mapped("$MSG_SERVER (HTTP $status)", "server")
        if (status == 401 || status == 403) {
            return Mapped("Supabase refused the request (HTTP $status). Check the public anon key in Setup.", "auth")
        }
        val detail = detailSuffix(status, description)
        return Mapped("$MSG_RESET_FAILED$detail", "auth")
    }

    /** Maps a non-2xx PostgREST / database response. */
    fun restHttpError(status: Int, body: String): Mapped {
        val parsed = Json.parseObject(body)
        val code = (Json.optString(parsed, "code") ?: Json.optString(parsed, "error_code")).orEmpty()
        val description = safeMessage(parsed)
        val lower = description.lowercase()

        if (status == 540 || lower.contains("paused")) return Mapped(MSG_PAUSED, "paused")
        if (status == 429) return Mapped(MSG_RATE_LIMIT, "rate_limited")
        if (code == "42501" || lower.contains("row-level security") || lower.contains("row level security")) {
            return Mapped(MSG_RLS, "rls")
        }
        if (code == "PGRST205" || code == "42P01" || (lower.contains("relation") && lower.contains("does not exist"))) {
            return Mapped(MSG_TABLES, "missing_table")
        }
        if (status == 401) {
            if (isBadKey(status, lower)) return Mapped(MSG_BAD_KEY, "bad_key")
            return Mapped(MSG_NOT_SIGNED_IN, "session_expired")
        }
        if (status == 404) return Mapped(MSG_WRONG_URL, "wrong_url")
        if (parsed == null || body.trimStart().startsWith("<")) {
            return if (status in 500..599) Mapped("$MSG_SERVER (HTTP $status)", "server")
            else Mapped(MSG_WRONG_URL, "wrong_url")
        }
        if (isBadKey(status, lower)) return Mapped(MSG_BAD_KEY, "bad_key")
        if (status in 500..599) return Mapped("$MSG_SERVER (HTTP $status)", "server")
        if (status == 403) return Mapped(MSG_RLS, "rls")
        val detail = detailSuffix(status, description)
        return Mapped("$MSG_DB_ERROR$detail", "db")
    }

    /** Maps a transient HTTP status that is worth one more try. */
    fun transientHttp(code: Int): Mapped = when (code) {
        408 -> Mapped(MSG_TIMEOUT, "timeout")
        429 -> Mapped(MSG_RATE_LIMIT, "rate_limited")
        else -> Mapped(MSG_SERVER_BUSY, "busy")
    }

    fun isTransientStatus(code: Int): Boolean = code == 408 || code == 502 || code == 503 || code == 504

    private fun isBadKey(status: Int, lowerMessage: String): Boolean =
        lowerMessage.contains("invalid api key") ||
            lowerMessage.contains("no api key") ||
            lowerMessage.contains("api key not valid") ||
            (status == 401 && lowerMessage.contains("api key"))

    private fun safeMessage(parsed: org.json.JSONObject?): String {
        val raw = parsed?.let {
            Json.optString(it, "error_description")
                ?: Json.optString(it, "msg")
                ?: Json.optString(it, "message")
                ?: Json.optString(it, "error")
        }.orEmpty()
        return raw.replace(Regex("\\s+"), " ").trim().take(160)
    }

    private fun detailSuffix(status: Int, description: String): String {
        if (description.isBlank()) return " (HTTP $status)"
        return " (HTTP $status: $description)"
    }
}
