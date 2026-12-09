package com.cuyara.core.bridge

import android.content.Context
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.cuyara.core.storage.AppStorageLayout
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/**
 * Host @JavascriptInterface untuk komunikasi RPC antara WebView UI (CUYARA Core)
 * dan service native Android.
 */
class AndroidBotBridgeHost(
    private val context: Context,
    private val webView: WebView,
    private val storage: AppStorageLayout
) {
    private val bridgeScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    companion object {
        const val JS_INTERFACE_NAME = "__CuyaraCoreNativeRpc"

        private val ANSI_ESCAPE_REGEX = Regex("\\u001B\\[[;\\d]*m")
        private val SENSITIVE_KEY_REGEX = Regex(
            "(noiseKey|signedIdentityKey|signedPreKey|advSecretKey|pairingKey|privateKey|encKey|macKey|auth_info|creds\\.json|me\\.id)([\"']?\\s*[:=]\\s*[\"']?)[^\\s,\"'}]+",
            RegexOption.IGNORE_CASE
        )
        private val TOKEN_REGEX = Regex(
            "(bearer|token|secret|password|apikey|session_key)\\s*[:=]\\s*\\S+",
            RegexOption.IGNORE_CASE
        )

        fun sanitizeLogForUi(raw: String): String {
            return raw
                .replace(ANSI_ESCAPE_REGEX, "")
                .replace(SENSITIVE_KEY_REGEX, "$1=[REDACTED]")
                .replace(TOKEN_REGEX, "$1=[REDACTED]")
        }

        fun buildDefaultConfigJson(): JSONObject {
            return JSONObject().apply {
                put("autoReadStatus", false)
                put("autoLikeStatus", false)
                put("downloadMediaStatus", true)
                put("sensorNomor", false)
                put("antiTelpon", false)
                put("autoKickStory", false)
                put("viewOnce", true)
                put("antiDeleteMessage", true)
                put("antiEditMessage", true)
                put("accessMode", "SELF")
                put("language", "id")
                put("emojis", JSONArray(listOf("❤️", "🔥", "👍")))
                put("blackList", JSONArray())
                put("whiteList", JSONArray())
            }
        }
    }

    @JavascriptInterface
    fun invokeAsync(requestId: String, method: String, paramsJson: String) {
        bridgeScope.launch {
            handleRpcOnIo(requestId, method, paramsJson)
        }
    }

    private fun handleRpcOnIo(requestId: String, method: String, paramsJson: String) {
        try {
            when (method) {
                "getBotInfo" -> {
                    val info = JSONObject().apply {
                        put("isMock", false)
                        put("runtimeLabel", "CUYARA Core Android Native Host")
                        put("sourceRepository", "https://github.com/itsmeecuya/CUYARA-Core")
                        put("connectionState", "DISCONNECTED")
                        put("connectedPhone", JSONObject.NULL)
                        put("connectedName", JSONObject.NULL)
                        put("connectedJid", JSONObject.NULL)
                        put("sessionExists", storage.hasSavedAuthSession())
                        put("sessionDirectory", storage.authDir.absolutePath)
                        put("lastQrData", JSONObject.NULL)
                        put("lastPairingCode", JSONObject.NULL)
                        put("lastUpdatedAtMs", System.currentTimeMillis())
                        put("lastError", JSONObject.NULL)
                        put("stats", JSONObject().apply {
                            put("storiesRead", 0)
                            put("storiesLiked", 0)
                            put("mediaDownloaded", 0)
                            put("viewOnceCaptured", 0)
                            put("callsRejected", 0)
                            put("groupKicks", 0)
                            put("storiesPosted", 0)
                        })
                    }
                    resolveRpc(requestId, ok = true, payload = info.toString())
                }

                "getBotConfig" -> {
                    val cfgJson = if (storage.configFile.exists()) {
                        try {
                            val existing = JSONObject(storage.configFile.readText())
                            val defaults = buildDefaultConfigJson()
                            defaults.keys().forEach { key ->
                                if (!existing.has(key)) {
                                    existing.put(key, defaults.get(key))
                                }
                            }
                            existing.toString()
                        } catch (_: Throwable) {
                            buildDefaultConfigJson().toString()
                        }
                    } else {
                        buildDefaultConfigJson().toString()
                    }
                    resolveRpc(requestId, ok = true, payload = cfgJson)
                }

                "deleteSession" -> {
                    val ok = storage.deleteAuthSession()
                    resolveRpc(
                        requestId,
                        ok = ok,
                        payload = if (ok) "null" else JSONObject.quote("Gagal menghapus auth_info_baileys")
                    )
                }

                "startBot",
                "stopBot",
                "reconnectBot",
                "requestPairingCode",
                "updateBotConfig",
                "getContacts",
                "syncContacts",
                "postStory",
                "executeBotCommand",
                "getCapturedMedia" -> {
                    resolveRpc(
                        requestId,
                        ok = false,
                        payload = JSONObject.quote(
                            "[$method] Gunakan Local HTTP/WS Runtime CUYARA Core untuk eksekusi operasi bot langsung."
                        )
                    )
                }

                else -> {
                    resolveRpc(
                        requestId,
                        ok = false,
                        payload = JSONObject.quote("Unknown bridge method: $method")
                    )
                }
            }
        } catch (err: Throwable) {
            resolveRpc(
                requestId,
                ok = false,
                payload = JSONObject.quote(err.message ?: "Native bridge execution failure")
            )
        }
    }

    fun emitQr(qrData: String?) {
        val serialized = if (qrData == null) "null" else JSONObject.quote(qrData)
        dispatchEvent("qr", serialized)
    }

    fun emitConnectionStatus(status: String, infoJson: String) {
        val wrapper = JSONObject().apply {
            put("status", status)
            put("info", JSONObject(infoJson))
        }
        dispatchEvent("status", wrapper.toString())
    }

    fun emitBotLog(severity: String, category: String, rawMessage: String) {
        val safeEntry = JSONObject().apply {
            put("id", "android_core_${System.currentTimeMillis()}")
            put("timestampMs", System.currentTimeMillis())
            put("severity", severity)
            put("category", category)
            put("message", sanitizeLogForUi(rawMessage))
        }
        dispatchEvent("log", safeEntry.toString())
    }

    fun dispose() {
        bridgeScope.cancel()
    }

    private fun resolveRpc(requestId: String, ok: Boolean, payload: String) {
        val safeReqId = JSONObject.quote(requestId)
        val js = "window.__cuyaraResolveRpc && window.__cuyaraResolveRpc($safeReqId, $ok, $payload);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    private fun dispatchEvent(eventType: String, jsonPayload: String) {
        val safeType = JSONObject.quote(eventType)
        val js = "window.__cuyaraDispatchEvent && window.__cuyaraDispatchEvent($safeType, $jsonPayload);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }
}
