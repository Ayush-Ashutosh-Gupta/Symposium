package com.aagstudios.symposium.webview

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.util.Log
import android.webkit.*
import androidx.appcompat.app.AppCompatActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.supabase.supabasekt.SupabaseClient
import java.io.File

@SuppressLint("SetJavaScriptEnabled")
class WebViewActivity : AppCompatActivity() {

  private lateinit var webView: WebView
  private lateinit var swipeRefresh: SwipeRefreshLayout
  private lateinit var offlineLayout: LinearLayout
  private lateinit var supabase: SupabaseClient
  private var isLoading = true

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.activity_webview)

    webView = findViewById(R.id.webview)
    swipeRefresh = findViewById(R.id.swipe_refresh)
    offlineLayout = findViewById(R.id.offline_layout)

    // Configure WebView
    webView.settings.javaScriptEnabled = true
    webView.settings.domStorageEnabled = true
    webView.settings.mediaPlaybackRequiresUserGesture = true
    webView.setWebViewClient(WebViewClient(
      onPageStarted = { url ->
        isLoading = true
        offlineLayout.visibility = View.GONE
      },
      onPageFinished = { url ->
        isLoading = false
        offlineLayout.visibility = View.GONE
        swipeRefresh.setRefreshing(false)
      },
      shouldOverrideUrlHandling = { request ->
        // Stay in WebView for Supabase auth callbacks, only open external domains
        val url = request.url.toString()
        if (url.startsWith("https://symposium.aagstudios.com") ||
            url.startsWith("https://supabase.co") ||
            url.startsWith("com.aagstudios.symposium")) {
          // Stay in WebView - let the page navigate internally
          return false
        }
        // Open external links in system browser
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(intent)
        return true
      },
      onReceivedError = { view, errorUrl, error ->
        offlineLayout.visibility = View.VISIBLE
        Log.e("WebView", "Error: $error")
      }
    ))

    webView.addViewClient(object : View.OnTouchListener {
      override fun onTouch(v: View?, event: MotionEvent?): Boolean {
        if (event?.action == MotionEvent.ACTION_DOWN) {
          // Prevent zoom double-tap glitches
          return true
        }
        return false
      }
    })

    webView.loadUrl("https://symposium.aagstudios.com")

    // Pull-to-refresh
    swipeRefresh.setOnRefreshListener {
      webView.reload()
    }

    // Download listener
    webView.setDownloadListener { url, userAgent, contentDisposition, mimetype, contentLength ->
      val downloadManager = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
      val request = DownloadManager.Request(Uri.parse(url))
      request.setTitle("Download")
      request.setDescription("Downloading file...")
      request.setNotificationVisibility(DownloadManager.VISITY_VISIBLE_NOTIFY_COMPLETED)
      request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "symposium")
      downloadManager.enqueue(request)
    }

    // Initialize Supabase client
    supabase = SupabaseClient(
      createClient(
        "https://symposium.aagstudios.com",  // URL
        "your-anon-key-here"  // anon key
      )
    )
  }

  // Handle back button - go back in WebView history, then exit
  override fun onBackPressed() {
    if (webView.canGoBack()) {
      webView.goBack()
    } else {
      super.onBackPressed()
    }
  }

  // Keep sign-in in WebView - Supabase redirect handling
  fun handleSupabaseRedirect(url: String): Boolean {
    // Allow Supabase callback URLs to navigate within WebView
    if (url.contains("supabase.co") || url.contains("aagstudios.com")) {
      webView.loadUrl(url)
      return true
    }
    return false
  }
}
