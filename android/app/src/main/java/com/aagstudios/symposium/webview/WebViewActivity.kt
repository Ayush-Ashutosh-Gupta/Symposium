package com.aagstudios.symposium.webview

import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.ConnectivityManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.util.Log
import android.view.KeyEvent
import android.view.View
import android.webkit.*
import android.widget.Button
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.aagstudios.symposium.R
import java.io.File

class WebViewActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var offlineLayout: View
    private lateinit var retryButton: Button
    private lateinit var connectivityReceiver: ConnectivityReceiver

    // The live site URL - configure this with the actual Netlify deployment URL
    private const val LIVE_SITE_URL = "https://symposium.aagstudios.com"
    private val liveSiteHost = "symposium.aagstudios.com"

    // File upload callback
    @SuppressLint("UnsafeOptInUsageError")
    private var filePathCallback: android.webkit.ValueCallback<Uri>? = null
    private var filePathCallbackAboveL: android.webkit.ValueCallback<Uri[]>? = null

    private lateinit var connectivityManager: ConnectivityManager
    private lateinit var downloadManager: android.app.DownloadManager

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Force edge-to-edge and dark status/navigation bars
        val decorView = window.decorView
        decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        )

        setContentView(R.layout.activity_webview)

        // Initialize views
        webView = findViewById(R.id.webview)
        swipeRefresh = findViewById(R.id.swipe_refresh)
        offlineLayout = findViewById(R.id.offline_layout)
        retryButton = findViewById(R.id.retry_button)
        connectivityManager = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        downloadManager = getSystemService(Context.DOWNLOAD_SERVICE) as android.app.DownloadManager

        // Configure WebView
        configureWebView()

        // Configure swipe refresh - only fires when user pulls down at top of page
        // SwipeRefreshLayout handles this natively: it only triggers when the
        // underlying scroll view is at its top
        swipeRefresh.setOnRefreshListener { webView.reload() }

        // Register connectivity receiver
        connectivityReceiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                checkConnectivityAndLoad()
            }
        }
        registerReceiver(connectivityReceiver, IntentFilter(ConnectivityManager.CONNECTIVITY_ACTION))

        // Load the site immediately
        loadSite()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val webViewSettings = webView.settings
        // Essential settings
        webViewSettings.javaScriptEnabled = true
        webViewSettings.domStorageEnabled = true
        webViewSettings.mediaPlaybackRequiresUserGesture = false
        // Prevent zoom double-tap glitches - disable built-in zoom controls
        webViewSettings.builtInZoomControls = false
        webViewSettings.displayZoomControls = false
        // Set built-in zoom to false to prevent double-tap zoom issues
        webViewSettings.supportMultipleWindows = false
        webViewSettings.loadsImagesAutomatically = true
        // Use a standard user agent
        webViewSettings.userAgentString =
            "Mozilla/5.0 (Linux; Android 10; Pixel 3 XL Build/QQ3A.200805.007) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/83.0.4103.116 Mobile Safari/537.36"

        // Hardware acceleration
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.HONEYCOMB) {
            webView.setLayerType(WebView.LAYER_TYPE_HARDWARE, null)
        }

        // WebViewClient handles navigation within the app
        webView.webViewClient = object : WebViewClient() {

            @SuppressLint("LongLogTag")
            override fun shouldOverrideUrlLoading(
                view: WebView,
                url: String
            ): Boolean {
                val parsedUrl = android.net.Uri.parse(url)
                val urlHost = parsedUrl.host

                // Determine which hosts should stay in WebView (same site + supabase)
                val isSameHost = urlHost.endsWith(liveSiteHost) || urlHost == liveSiteHost
                val isSupabase = parsedUrl.host.contains("supabase.co") || url.contains("supabase")

                // If same host OR supabase URL, let WebView handle it (stay in app)
                if (isSameHost || isSupabase) {
                    return false
                }

                // Open only truly external http/https links in system browser
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    val intent = android.content.Intent(Intent.ACTION_VIEW)
                    intent.setData(android.net.Uri.parse(url))
                    startActivity(intent)
                    return true
                }
                // Handle other schemes (mailto, tel, etc.) - let WebView handle
                return false
            }

            override fun onReceivedError(
                view: WebView,
                request: WebViewRequest?,
                error: WebViewError?
            ) {
                super.onReceivedError(view, request, error)
                // Show offline screen only on actual page load error
                showOfflineScreen(true)
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: Any?) {
                super.onPageStarted(view, url, favicon)
                // Hide offline screen when page starts loading normally
                showOfflineScreen(false)
                // SwipeRefreshLayout natively only shows refresh indicator when at top;
                // we trust its built-in can-scroll check
            }

            override fun onPageFinished(view: WebView, url: String?) {
                super.onPageFinished(view, url)
                swipeRefresh.isRefreshing = false
                // Page loaded successfully - hide offline screen
                // Site sets its own backgrounds - do not inject appearance scripts
            }
        }

        // WebChromeClient handles JavaScript dialogs, favicons, and file uploads
        webView.webChromeClient = object : WebChromeClient() {

            // Handle file upload for Android API >= 21
            @SuppressLint("UnsafeOptInUsageError")
            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Uri[]>,
                fileChooserParams: WebFileChooserParams?
            ): Boolean {
                // File upload support - store callback for later
                filePathCallbackAboveL?.onReceiveValue(null)
                filePathCallbackAboveL = filePathCallback

                // Handle old API < 23
                filePathCallback?.onReceiveValue(arrayOf<Uri>())
                return true
            }

            override fun onConsoleMessage(consoleMessage: ConsoleMessage?) {
                Log.d("WebView", consoleMessage?.message ?: "")
            }

            // Handle file upload on older APIs (API 16-20)
            @SuppressLint("UnsafeOptInUsageError")
            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Uri>,
                fileChooserParams: WebChromeClient.FileChooserParams?
            ): Boolean {
                filePathCallback?.onReceiveValue(Uri.EMPTY)
                this.filePathCallback = filePathCallback
                return true
            }
        }

        // SETUP DOWNLOAD LISTENER - real download support via DownloadManager
        webView.setDownloadListener { url ->
            val request = android.app.DownloadManager.Request(
                android.net.Uri.parse(url)
            )
                .setAllowedNetworkTypes(
                    android.app.DownloadManager.Request.NETWORK_WIFI
                        or android.app.DownloadManager.Request.NETWORK_MOBILE
                )
                .setAllowedOverRoaming(false)
                .setTitle("Downloading file")
                .setDescription("File download via Symposium app")
                .setDestinationInExternalPublicDir(
                    Environment.DIRECTORY_DOWNLOADS,
                    "symposium_${System.currentTimeMillis()}.tmp"
                )
            downloadManager.enqueue(request)
        }
    }

    private fun loadSite() {
        webView.loadUrl(LIVE_SITE_URL)
    }

    private fun checkConnectivityAndLoad() {
        val activeNetwork = connectivityManager.activeNetworkInfo
        if (activeNetwork != null && activeNetwork.isConnected) {
            offlineLayout.visibility = View.GONE
            webView.setVisibility(View.VISIBLE)
            loadSite()
        } else {
            showOfflineScreen(true)
        }
    }

    private fun retryConnection() {
        offlineLayout.visibility = View.GONE
        webView.setVisibility(View.VISIBLE)
        loadSite()
    }

    private fun showOfflineScreen(show: Boolean) {
        offlineLayout.visibility = if (show) View.VISIBLE else View.GONE
        webView.visibility = if (show) View.GONE else View.VISIBLE
        swipeRefresh.isEnabled = !show
    }

    // Handle back button: go back in WebView history, then exit
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView.canGoBack()) {
            webView.goBack()
            return true
        }
        // If at the first page, exit the app
        return super.onKeyDown(keyCode, event)
    }

    // Handle file upload result
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)

        if (requestCode == WebChromeClientFileChooserRequestCode) {
            if (filePathCallbackAboveL != null) {
                filePathCallbackAboveL?.onActivityResult(requestCode, resultCode, data)
                filePathCallbackAboveL = null
            }
        } else if (requestCode == WebChromeClientFileChooserRequestCodeHONEYCOMB) {
            if (filePathCallback != null) {
                filePathCallback?.onActivityResult(requestCode, resultCode, data)
                filePathCallback = null
            }
        }
    }

    companion object {
        const val WebChromeClientFileChooserRequestCode = 1
        const val WebChromeClientFileChooserRequestCodeHONEYCOMB = 2
    }
}