package com.aagstudios.symposium.webview

import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Bundle
import android.webkit.ConsoleMessage
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

public class WebViewActivity extends AppCompatActivity {

    private WebView webView
    private SwipeRefreshLayout swipeRefresh
    private View offlineLayout
    private Button retryButton
    private ValueCallback<Uri> uploadMessage
    private final int REQUEST_CODE_UPLOAD = 1
    private Boolean isOffline = false

    @SuppressLint("SetJavaScriptEnabled", "AddJavascriptInterface")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_webview)

        webView = findViewById(R.id.webView)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        offlineLayout = findViewById(R.id.offlineLayout)
        retryButton = findViewById(R.id.retryButton)

        // Configure WebView
        webView.getSettings().setJavaScriptEnabled(true)
        webView.getSettings().setDomStorageEnabled(true)
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return false
            }

            @Override
            public void onReceivedError(android.webkit.WebView view, android.webkit.RequestRequest request, android.webkit.WebError error) {
                super.onReceivedError(view, request, error)
                showOffline(true)
            }
        })

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                return super.onConsoleMessage(consoleMessage)
            }

            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                result.cancel()
                return true
            }
        })

        // Handle retry button
        retryButton.setOnClickListener(v -> {
            webView.reload()
            showOffline(false)
        })

        // Load live site URL
        webView.loadUrl("https://symposium.aagstudios.com")
    }

    private void showOffline(boolean visible) {
        isOffline = visible
        offlineLayout.setVisibility(visible ? android.view.View.VISIBLE : android.view.View.GONE)
        swipeRefresh.setEnabled(!visible)
        if (!visible) {
            webView.loadUrl("https://symposium.aagstudios.com")
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, int resultCode, data)
        if (requestCode == REQUEST_CODE_UPLOAD && uploadMessage != null) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                uploadMessage.onReceiveValue(data.getData())
            } else {
                uploadMessage.onReceiveValue(null)
            }
            uploadMessage = null
        }
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}