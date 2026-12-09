package com.cuyara.core.webview

import android.content.Context
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

/**
 * BridgeShimInjector menyiapkan penyuntikan `assets/web/android-bridge-shim.js` ke WebView
 * apabila bridge RPC langsung diaktifkan untuk CUYARA Core.
 */
class BridgeShimInjector(private val context: Context) {

    companion object {
        const val NATIVE_RUNTIME_INTEGRATED = false
        private const val SHIM_ASSET_PATH = "web/android-bridge-shim.js"
        private const val ALLOWED_ORIGIN = "https://appassets.androidplatform.net"
    }

    private var cachedScript: String? = null

    private fun loadShimScript(): String? {
        if (cachedScript != null) return cachedScript
        cachedScript = try {
            context.assets.open(SHIM_ASSET_PATH).bufferedReader().use { it.readText() }
        } catch (_: Throwable) {
            null
        }
        return cachedScript
    }

    fun registerDocumentStartIfEnabled(webView: WebView) {
        if (!NATIVE_RUNTIME_INTEGRATED) return
        val script = loadShimScript() ?: return
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(webView, script, setOf(ALLOWED_ORIGIN))
        }
    }

    fun injectFallbackOnPageStarted(webView: WebView) {
        if (!NATIVE_RUNTIME_INTEGRATED) return
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return
        val script = loadShimScript() ?: return
        webView.evaluateJavascript(script, null)
    }
}
