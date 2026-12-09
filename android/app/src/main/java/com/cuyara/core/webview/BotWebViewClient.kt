package com.cuyara.core.webview

import android.content.Context
import android.graphics.Bitmap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat

/**
 * Mengizinkan WebView memuat aplikasi CUYARA Core dari host loopback lokal Android (`http://127.0.0.1:<port>/`)
 * yang dijalankan oleh Embedded Node.js (Javet), sekaligus mempertahankan fallback aset offline
 * `https://appassets.androidplatform.net/assets/web/index.html` melalui WebViewAssetLoader.
 */
class BotWebViewClient(
    context: Context,
    private val shimInjector: BridgeShimInjector
) : WebViewClientCompat() {

    private val assetLoader = WebViewAssetLoader.Builder()
        .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
        .build()

    override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest
    ): WebResourceResponse? {
        val url = request.url
        val host = url.host?.lowercase() ?: ""
        if ((host == "127.0.0.1" || host == "localhost") && url.scheme == "http") {
            return null
        }
        return assetLoader.shouldInterceptRequest(url)
    }

    override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
        super.onPageStarted(view, url, favicon)
        shimInjector.injectFallbackOnPageStarted(view)
    }

    companion object {
        const val APP_ENTRY_URL = "https://appassets.androidplatform.net/assets/web/index.html"
    }
}
