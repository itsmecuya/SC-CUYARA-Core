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
import java.net.Inet4Address
import java.net.Inet6Address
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

    private data class ValidatedTcpPrinterTarget(
        val address: InetAddress?,
        val error: String?
    )

    private fun isDisallowedLiteralSyntax(cleanHost: String): Boolean {
        val lower = cleanHost.lowercase()
        val unbracketed = if (lower.startsWith("[") && lower.endsWith("]") && lower.length > 2) {
            lower.substring(1, lower.length - 1)
        } else {
            lower
        }
        val stripped = unbracketed.trimEnd('.')
        if (stripped.isEmpty()) return true
        if (
            stripped == "localhost" ||
            stripped.endsWith(".localhost") ||
            stripped == "localhost.localdomain" ||
            stripped.endsWith(".localhost.localdomain") ||
            stripped == "ip6-localhost" ||
            stripped == "ip6-loopback" ||
            stripped == "metadata.google.internal" ||
            stripped == "metadata" ||
            stripped == "metadata.azure.internal" ||
            stripped == "instance-data"
        ) {
            return true
        }
        // Reject integer, hex, octal, and short IPv4 notations (e.g., 2130706433, 0x7f000001, 0177.0.0.1, 127.1)
        if (Regex("^\\d+$").matches(unbracketed) || Regex("^0x[0-9a-f]+$").matches(unbracketed)) {
            return true
        }
        val dotParts = unbracketed.split('.')
        if (dotParts.size in 2..4 && dotParts.all { Regex("^(0x[0-9a-f]+|0[0-7]+|\\d+)$").matches(it) }) {
            if (dotParts.size != 4) return true
            if (dotParts.any { it.startsWith("0x") || (it.length > 1 && it.startsWith("0")) }) return true
        }
        return false
    }

    private fun isAllowedLanInetAddress(addr: InetAddress): Boolean {
        if (addr.isAnyLocalAddress || addr.isLoopbackAddress || addr.isLinkLocalAddress || addr.isMulticastAddress) {
            return false
        }
        return when (addr) {
            is Inet4Address -> {
                val raw = addr.address
                if (raw.size != 4) return false
                val b0 = raw[0].toInt() and 0xFF
                val b1 = raw[1].toInt() and 0xFF
                b0 == 10 || (b0 == 172 && b1 in 16..31) || (b0 == 192 && b1 == 168)
            }
            is Inet6Address -> {
                val raw = addr.address
                if (raw.size != 16) return false
                val b0 = raw[0].toInt() and 0xFF
                val b1 = raw[1].toInt() and 0xFF
                val b2 = raw[2].toInt() and 0xFF
                val b3 = raw[3].toInt() and 0xFF
                // Block IPv4-mapped / IPv4-compatible IPv6 if not normalized to Inet4Address
                val isV4Compatible = (0..11).all { raw[it].toInt() == 0 }
                val isV4Mapped = (0..9).all { raw[it].toInt() == 0 } &&
                    (raw[10].toInt() and 0xFF) == 0xFF &&
                    (raw[11].toInt() and 0xFF) == 0xFF
                if (isV4Compatible || isV4Mapped) return false
                // Block NAT64 (64:ff9b::/96), 6to4 (2002::/16), Teredo (2001::/32)
                if ((b0 == 0x00 && b1 == 0x64 && b2 == 0xFF && b3 == 0x9B) ||
                    (b0 == 0x20 && b1 == 0x02) ||
                    (b0 == 0x20 && b1 == 0x01 && b2 == 0x00 && b3 == 0x00)
                ) {
                    return false
                }
                // Block AWS IPv6 IMDS fd00:ec2::254
                val isAwsImds = b0 == 0xFD && b1 == 0x00 && b2 == 0x0E && b3 == 0xC2 &&
                    (4..13).all { raw[it].toInt() == 0 } &&
                    (raw[14].toInt() and 0xFF) == 0x02 &&
                    (raw[15].toInt() and 0xFF) == 0x54
                if (isAwsImds) return false
                // Allow IPv6 ULA (fc00::/7) only
                (b0 and 0xFE) == 0xFC
            }
            else -> false
        }
    }

    private fun validateTcpPrinterTarget(host: String, port: Int): ValidatedTcpPrinterTarget {
        val cleanHost = host.trim()
        if (cleanHost.isEmpty() || cleanHost.length > 180 || Regex("[\\s/@\\\\?#%\\x00-\\x1F\\x7F]").containsMatchIn(cleanHost)) {
            return ValidatedTcpPrinterTarget(null, "Alamat IP / host printer TCP tidak valid atau mengandung karakter terlarang.")
        }
        if (port < 1 || port > 65535) {
            return ValidatedTcpPrinterTarget(null, "Port TCP printer tidak valid ($port).")
        }
        if (port < 1024 && !ALLOWED_PRINTER_PRIVILEGED_PORTS.contains(port)) {
            return ValidatedTcpPrinterTarget(null, "Port $port diblokir demi keamanan. Gunakan port printer standar (mis. 9100).")
        }
        if (isDisallowedLiteralSyntax(cleanHost)) {
            return ValidatedTcpPrinterTarget(null, "Target TCP printer ($cleanHost) diblokir oleh kebijakan keamanan.")
        }
        val normalizedHost = if (cleanHost.startsWith("[") && cleanHost.endsWith("]") && cleanHost.length > 2) {
            cleanHost.substring(1, cleanHost.length - 1)
        } else {
            cleanHost
        }
        return try {
            val allAddrs = InetAddress.getAllByName(normalizedHost)
            if (allAddrs.isEmpty()) {
                return ValidatedTcpPrinterTarget(null, "Host printer ($normalizedHost) tidak menghasilkan alamat IP yang valid.")
            }
            for (addr in allAddrs) {
                if (!isAllowedLanInetAddress(addr)) {
                    val ipLabel = addr.hostAddress ?: normalizedHost
                    return ValidatedTcpPrinterTarget(
                        null,
                        "Alamat IP printer ($ipLabel) berada di luar jaringan LAN privat dan diblokir demi keamanan."
                    )
                }
            }
            ValidatedTcpPrinterTarget(allAddrs[0], null)
        } catch (err: Throwable) {
            ValidatedTcpPrinterTarget(
                null,
                "Resolusi DNS / validasi host printer gagal (fail-closed): ${err.message ?: "unknown error"}"
            )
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

                    val validation = validateTcpPrinterTarget(host, port)
                    if (validation.error != null || validation.address == null) {
                        resolveRpc(
                            requestId,
                            ok = false,
                            payload = JSONObject.quote(validation.error ?: "Target TCP printer tidak valid.")
                        )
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
                        tcpSocket.connect(InetSocketAddress(validation.address, port), timeoutMs)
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
