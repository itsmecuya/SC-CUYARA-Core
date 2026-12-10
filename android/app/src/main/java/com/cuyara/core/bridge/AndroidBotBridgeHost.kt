package com.cuyara.core.bridge

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.ContextCompat
import com.cuyara.core.storage.AppStorageLayout
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.util.UUID

/**
 * Host @JavascriptInterface untuk komunikasi RPC antara WebView UI (CUYARA Core)
 * dan service native Android (termasuk Bluetooth Classic SPP & TCP LAN Thermal Printer).
 */
class AndroidBotBridgeHost(
    private val context: Context,
    private val webView: WebView,
    private val storage: AppStorageLayout,
    private val onRequestBluetoothPermission: (() -> Unit)? = null
) {
    private val bridgeScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    companion object {
        const val JS_INTERFACE_NAME = "__CuyaraCoreNativeRpc"
        private val SPP_UUID: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
        private val ALLOWED_PRINTER_PRIVILEGED_PORTS = setOf(515, 631)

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

    private fun getBluetoothAdapter(): BluetoothAdapter? {
        val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        @Suppress("DEPRECATION")
        return manager?.adapter ?: BluetoothAdapter.getDefaultAdapter()
    }

    private fun hasBluetoothConnectPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.BLUETOOTH_CONNECT
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.BLUETOOTH
            ) == PackageManager.PERMISSION_GRANTED
        }
    }

    private fun validateTcpPrinterTarget(host: String, port: Int): String? {
        val cleanHost = host.trim()
        if (cleanHost.isEmpty()) return "Host/IP printer tidak boleh kosong."
        if (port < 1 || port > 65535) return "Port TCP printer tidak valid ($port)."
        if (port < 1024 && !ALLOWED_PRINTER_PRIVILEGED_PORTS.contains(port)) {
            return "Port $port diblokir demi keamanan. Gunakan port printer standar (mis. 9100)."
        }
        val lower = cleanHost.lowercase()
        if (lower == "169.254.169.254" || lower == "100.100.100.200" || lower == "metadata.google.internal") {
            return "Host metadata internal diblokir demi keamanan."
        }
        return try {
            val addr = InetAddress.getByName(cleanHost)
            val ip = addr.hostAddress ?: ""
            if (ip.startsWith("169.254.") || addr.isAnyLocalAddress || addr.isMulticastAddress) {
                "Alamat IP printer ($ip) tidak diizinkan."
            } else {
                null
            }
        } catch (_: Throwable) {
            null
        }
    }

    @JavascriptInterface
    fun invokeAsync(requestId: String, method: String, paramsJson: String) {
        bridgeScope.launch {
            handleRpcOnIo(requestId, method, paramsJson)
        }
    }

    @SuppressLint("MissingPermission")
    private fun handleRpcOnIo(requestId: String, method: String, paramsJson: String) {
        try {
            val params = if (paramsJson.isNotBlank()) {
                try {
                    JSONObject(paramsJson)
                } catch (_: Throwable) {
                    JSONObject()
                }
            } else {
                JSONObject()
            }

            when (method) {
                "getPrinterCapabilities" -> {
                    val adapter = getBluetoothAdapter()
                    val hasPerm = hasBluetoothConnectPermission()
                    val caps = JSONObject().apply {
                        put("isAndroidNative", true)
                        put("bluetoothSupported", adapter != null)
                        put("bluetoothEnabled", if (adapter != null) {
                            try { adapter.isEnabled } catch (_: SecurityException) { false }
                        } else false)
                        put("hasBluetoothConnectPermission", hasPerm)
                        put("tcpSupported", true)
                    }
                    resolveRpc(requestId, ok = true, payload = caps.toString())
                }

                "requestBluetoothPermission" -> {
                    val granted = hasBluetoothConnectPermission()
                    if (!granted) {
                        webView.post { onRequestBluetoothPermission?.invoke() }
                    }
                    val result = JSONObject().apply {
                        put("alreadyGranted", granted)
                        put("requested", !granted && onRequestBluetoothPermission != null)
                    }
                    resolveRpc(requestId, ok = true, payload = result.toString())
                }

                "listPairedBluetoothPrinters" -> {
                    val adapter = getBluetoothAdapter()
                    if (adapter == null) {
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("Perangkat Android tidak mendukung Bluetooth."))
                        return
                    }
                    if (!hasBluetoothConnectPermission()) {
                        webView.post { onRequestBluetoothPermission?.invoke() }
                        resolveRpc(
                            requestId,
                            ok = false,
                            payload = JSONObject.quote("BLUETOOTH_PERMISSION_REQUIRED: Izinkan akses Perangkat Terdekat (Bluetooth) pada CUYARA Core.")
                        )
                        return
                    }
                    if (!adapter.isEnabled) {
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("Bluetooth belum aktif di perangkat Android."))
                        return
                    }
                    val devices = adapter.bondedDevices ?: emptySet()
                    val arr = JSONArray()
                    devices.forEach { dev ->
                        arr.put(JSONObject().apply {
                            put("name", dev.name ?: "Bluetooth Printer")
                            put("address", dev.address ?: "")
                            put("bondState", dev.bondState)
                            put("majorDeviceClass", dev.bluetoothClass?.majorDeviceClass ?: 0)
                        })
                    }
                    resolveRpc(requestId, ok = true, payload = arr.toString())
                }

                "testBluetoothPrinter" -> {
                    val address = params.optString("address", "").trim()
                    if (!BluetoothAdapter.checkBluetoothAddress(address)) {
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("Alamat MAC Bluetooth tidak valid: $address"))
                        return
                    }
                    val adapter = getBluetoothAdapter()
                        ?: run {
                            resolveRpc(requestId, ok = false, payload = JSONObject.quote("Adapter Bluetooth tidak tersedia."))
                            return
                        }
                    if (!hasBluetoothConnectPermission()) {
                        webView.post { onRequestBluetoothPermission?.invoke() }
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("BLUETOOTH_PERMISSION_REQUIRED: Izinkan akses Perangkat Terdekat."))
                        return
                    }
                    if (!adapter.isEnabled) {
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("Aktifkan Bluetooth perangkat terlebih dahulu."))
                        return
                    }

                    val startedAt = System.currentTimeMillis()
                    var socket: BluetoothSocket? = null
                    try {
                        try { adapter.cancelDiscovery() } catch (_: SecurityException) {}
                        val device = adapter.getRemoteDevice(address)
                        socket = device.createRfcommSocketToServiceRecord(SPP_UUID)
                        socket.connect()
                        val latencyMs = (System.currentTimeMillis() - startedAt).coerceAtLeast(0L)
                        val res = JSONObject().apply {
                            put("ok", true)
                            put("address", address)
                            put("name", device.name ?: address)
                            put("latencyMs", latencyMs)
                        }
                        resolveRpc(requestId, ok = true, payload = res.toString())
                    } finally {
                        try { socket?.close() } catch (_: Throwable) {}
                    }
                }

                "printBluetoothEscPos" -> {
                    val address = params.optString("address", "").trim()
                    val base64Payload = params.optString("base64Payload", "").trim()
                    if (!BluetoothAdapter.checkBluetoothAddress(address)) {
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("Alamat MAC Bluetooth printer tidak valid: $address"))
                        return
                    }
                    if (base64Payload.isEmpty()) {
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("Payload ESC/POS kosong."))
                        return
                    }
                    val adapter = getBluetoothAdapter()
                        ?: run {
                            resolveRpc(requestId, ok = false, payload = JSONObject.quote("Adapter Bluetooth tidak tersedia."))
                            return
                        }
                    if (!hasBluetoothConnectPermission()) {
                        webView.post { onRequestBluetoothPermission?.invoke() }
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("BLUETOOTH_PERMISSION_REQUIRED: Izinkan akses Perangkat Terdekat."))
                        return
                    }
                    if (!adapter.isEnabled) {
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("Bluetooth perangkat dalam kondisi nonaktif."))
                        return
                    }

                    val bytes = Base64.decode(base64Payload, Base64.DEFAULT)
                    val startedAt = System.currentTimeMillis()
                    var socket: BluetoothSocket? = null
                    try {
                        try { adapter.cancelDiscovery() } catch (_: SecurityException) {}
                        val device = adapter.getRemoteDevice(address)
                        socket = device.createRfcommSocketToServiceRecord(SPP_UUID)
                        socket.connect()
                        val out = socket.outputStream
                        // Kirim bertahap per chunk 512 byte agar buffer printer thermal portable tidak overflow
                        var offset = 0
                        val chunkSize = 512
                        while (offset < bytes.size) {
                            val len = minOf(chunkSize, bytes.size - offset)
                            out.write(bytes, offset, len)
                            out.flush()
                            offset += len
                        }
                        Thread.sleep(150)
                        val latencyMs = (System.currentTimeMillis() - startedAt).coerceAtLeast(0L)
                        val res = JSONObject().apply {
                            put("ok", true)
                            put("address", address)
                            put("bytesSent", bytes.size)
                            put("latencyMs", latencyMs)
                        }
                        resolveRpc(requestId, ok = true, payload = res.toString())
                    } finally {
                        try { socket?.close() } catch (_: Throwable) {}
                    }
                }

                "printTcpEscPos" -> {
                    val host = params.optString("host", "").trim()
                    val port = params.optInt("port", 9100)
                    val base64Payload = params.optString("base64Payload", "").trim()
                    val timeoutMs = params.optInt("timeoutMs", 4500).coerceIn(1000, 15000)

                    val validationError = validateTcpPrinterTarget(host, port)
                    if (validationError != null) {
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote(validationError))
                        return
                    }
                    if (base64Payload.isEmpty()) {
                        resolveRpc(requestId, ok = false, payload = JSONObject.quote("Payload ESC/POS TCP kosong."))
                        return
                    }
                    val bytes = Base64.decode(base64Payload, Base64.DEFAULT)
                    val startedAt = System.currentTimeMillis()
                    Socket().use { tcpSocket ->
                        tcpSocket.soTimeout = timeoutMs
                        tcpSocket.connect(InetSocketAddress(host, port), timeoutMs)
                        val out = tcpSocket.getOutputStream()
                        out.write(bytes)
                        out.flush()
                    }
                    val latencyMs = (System.currentTimeMillis() - startedAt).coerceAtLeast(0L)
                    val res = JSONObject().apply {
                        put("ok", true)
                        put("host", host)
                        put("port", port)
                        put("bytesSent", bytes.size)
                        put("latencyMs", latencyMs)
                    }
                    resolveRpc(requestId, ok = true, payload = res.toString())
                }

                "getBotInfo" -> {
                    val hasSaved = storage.hasSavedAuthSession()
                    val info = JSONObject().apply {
                        put("isMock", false)
                        put("runtimeLabel", "CUYARA Core Android Native Host")
                        put("sourceRepository", "https://github.com/itsmecuya/CUYARA-Core")
                        put("connectionState", "DISCONNECTED")
                        put("unifiedConnectionState", if (hasSaved) "SESSION_RESTORING" else "DISCONNECTED")
                        put("connectedPhone", JSONObject.NULL)
                        put("connectedName", JSONObject.NULL)
                        put("connectedJid", JSONObject.NULL)
                        put("sessionExists", hasSaved)
                        put("sessionPersisted", hasSaved)
                        put("sessionRegistered", hasSaved)
                        put(
                            "authSessionStatus",
                            if (hasSaved) "AUTH_SESSION_VALID" else "AUTH_SESSION_MISSING"
                        )
                        put("autoStartEnabled", hasSaved)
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
