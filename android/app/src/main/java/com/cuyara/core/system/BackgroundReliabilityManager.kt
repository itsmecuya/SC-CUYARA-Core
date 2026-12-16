package com.cuyara.core.system

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.cuyara.core.R
import com.cuyara.core.storage.AppStorageLayout
import org.json.JSONObject
import java.io.File
import java.net.URI
import java.util.Locale

/**
 * Mengelola pemeriksaan dan peluncuran intent sistem Android untuk keandalan latar belakang CUYARA Core.
 */
class BackgroundReliabilityManager(
    private val context: Context,
    private val storage: AppStorageLayout
) {
    private val prefsFile: File
        get() = File(storage.botDir, "reliability_prefs.json")

    fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = context.getSystemService(NotificationManager::class.java) ?: return
            val existing = nm.getNotificationChannel(context.getString(R.string.notification_channel_id))
            if (existing == null) {
                val channel = android.app.NotificationChannel(
                    context.getString(R.string.notification_channel_id),
                    context.getString(R.string.notification_channel_name),
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Status layanan latar belakang CUYARA Core"
                }
                nm.createNotificationChannel(channel)
            }
        }
    }

    fun isNotificationsEnabled(): Boolean {
        val runtimeGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        if (!runtimeGranted) return false
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = context.getSystemService(NotificationManager::class.java)
            val channel = nm?.getNotificationChannel(context.getString(R.string.notification_channel_id))
            if (channel != null && channel.importance == NotificationManager.IMPORTANCE_NONE) {
                return false
            }
        }
        return true
    }

    fun isBatteryOptimizationIgnored(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
        val pm = context.getSystemService(PowerManager::class.java) ?: return false
        return pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    fun isAutoRevokeWhitelisted(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                context.packageManager.isAutoRevokeWhitelisted
            } catch (_: Throwable) {
                true
            }
        } else {
            true
        }
    }

    private fun normalizedVendor(): String {
        val mfg = Build.MANUFACTURER ?: ""
        val brand = Build.BRAND ?: ""
        return "$mfg $brand".lowercase()
    }

    fun detectOemProfileKey(): String {
        val vendor = normalizedVendor()
        return when {
            vendor.contains("xiaomi") || vendor.contains("redmi") || vendor.contains("poco") -> "xiaomi"
            vendor.contains("oppo") || vendor.contains("realme") || vendor.contains("oneplus") -> "oppo"
            vendor.contains("vivo") || vendor.contains("iqoo") -> "vivo"
            vendor.contains("huawei") || vendor.contains("honor") -> "huawei"
            vendor.contains("asus") -> "asus"
            vendor.contains("samsung") -> "samsung"
            else -> "generic"
        }
    }

    fun detectOemDisplayLabel(): String {
        return when (detectOemProfileKey()) {
            "xiaomi" -> "Xiaomi / Redmi / POCO (MIUI · HyperOS)"
            "oppo" -> "OPPO / Realme / OnePlus (ColorOS · OxygenOS)"
            "vivo" -> "Vivo / iQOO (FuntouchOS · OriginOS)"
            "huawei" -> "Huawei / Honor (EMUI · HarmonyOS)"
            "asus" -> "Asus (Mobile Manager)"
            "samsung" -> "Samsung (One UI · Device Care)"
            else -> "Standard Android (AOSP)"
        }
    }

    fun recommendedAutoStartIntentLabel(): String {
        return when (detectOemProfileKey()) {
            "xiaomi" -> "com.miui.securitycenter/.permcenter.autostart.AutoStartManagementActivity"
            "oppo" -> "com.coloros.safecenter/.permission.startup.StartupAppListActivity"
            "vivo" -> "com.iqoo.secure/.ui.phoneoptimize.BgStartUpManager"
            "huawei" -> "com.huawei.systemmanager/.startupmgr.ui.StartupNormalAppListActivity"
            "asus" -> "com.asus.mobilemanager/.autostart.AutoStartActivity"
            "samsung" -> "com.samsung.android.lool / android.settings.APPLICATION_DETAILS_SETTINGS"
            else -> Settings.ACTION_APPLICATION_DETAILS_SETTINGS
        }
    }

    fun recommendedBatteryIntentLabel(): String {
        return when (detectOemProfileKey()) {
            "xiaomi" -> "com.miui.powerkeeper/.ui.HiddenAppsConfigActivity"
            else -> Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS
        }
    }

    fun hasOemAutostartScreen(): Boolean {
        val profile = detectOemProfileKey()
        return profile != "generic" ||
            findFirstResolvableIntent(buildOemAutostartIntents()) != null
    }

    private fun readPrefs(): JSONObject {
        return try {
            if (prefsFile.exists()) JSONObject(prefsFile.readText()) else JSONObject()
        } catch (_: Throwable) {
            JSONObject()
        }
    }

    private fun writePrefs(obj: JSONObject) {
        storage.ensureDirectories()
        val tmp = File(storage.botDir, "reliability_prefs.json.tmp")
        tmp.writeText(obj.toString())
        if (!tmp.renameTo(prefsFile)) {
            prefsFile.writeText(obj.toString())
            tmp.delete()
        }
    }

    fun hasAskedNotificationPermission(): Boolean {
        return readPrefs().optBoolean("notificationPermissionAsked", false)
    }

    fun markNotificationPermissionAsked() {
        val prefs = readPrefs()
        if (!prefs.optBoolean("notificationPermissionAsked", false)) {
            prefs.put("notificationPermissionAsked", true)
            writePrefs(prefs)
        }
    }

    fun isAutostartConfirmedByUser(): Boolean {
        return readPrefs().optBoolean("autostartConfirmedByUser", false)
    }

    fun setAutostartConfirmedByUser(confirmed: Boolean) {
        val prefs = readPrefs()
        prefs.put("autostartConfirmedByUser", confirmed)
        writePrefs(prefs)
    }

    fun isSetupCompleted(): Boolean {
        return readPrefs().optBoolean("setupCompleted", false)
    }

    fun setSetupCompleted(completed: Boolean) {
        val prefs = readPrefs()
        prefs.put("setupCompleted", completed)
        writePrefs(prefs)
    }

    fun isLocationPermissionGranted(): Boolean {
        val coarseGranted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val fineGranted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        return coarseGranted || fineGranted
    }

    fun getCachedLocationLabel(): String {
        return if (isLocationPermissionGranted()) {
            "Izin lokasi aktif (opsional)"
        } else {
            "Lokasi tidak tersedia"
        }
    }

    fun getBackendUrl(): String {
        return readPrefs().optString("backendBaseUrl", "").trim()
    }

    fun setBackendUrl(url: String): String {
        val rawTrimmed = url.trim().trimEnd('/')
        if (rawTrimmed.isEmpty()) {
            val prefs = readPrefs()
            prefs.remove("backendBaseUrl")
            writePrefs(prefs)
            return ""
        }
        val validated = sanitizeBackendUrlOrNull(rawTrimmed) ?: return getBackendUrl()
        val prefs = readPrefs()
        prefs.put("backendBaseUrl", validated)
        writePrefs(prefs)
        return validated
    }

    private fun sanitizeBackendUrlOrNull(rawUrl: String): String? {
        val uri = try {
            URI(rawUrl)
        } catch (_: Throwable) {
            return null
        }
        if (!uri.userInfo.isNullOrEmpty()) return null
        val authority = uri.rawAuthority ?: return null
        if (authority.contains("@")) return null
        if (uri.rawQuery != null || uri.rawFragment != null) return null

        val scheme = uri.scheme?.lowercase(Locale.US) ?: return null
        if (scheme != "https" && scheme != "http") return null

        val host = uri.host?.lowercase(Locale.US) ?: return null
        if (host.isEmpty()) return null
        val port = uri.port
        if (port != -1 && (port !in 1..65535)) return null

        if (scheme == "http" && !isLoopbackOrPrivateLanHost(host)) {
            return null
        }

        val cleanPath = (uri.rawPath ?: "").trimEnd('/')
        return if (port == -1) {
            "$scheme://$host$cleanPath"
        } else {
            "$scheme://$host:$port$cleanPath"
        }
    }

    private fun isLoopbackOrPrivateLanHost(rawHost: String): Boolean {
        val host = rawHost.removePrefix("[").removeSuffix("]").lowercase(Locale.US)
        if (host == "localhost" || host == "127.0.0.1" || host == "10.0.2.2" || host == "::1") {
            return true
        }
        val ipv4 = Regex("^(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})$").matchEntire(host)
            ?: return false
        val octets = ipv4.groupValues.drop(1).mapNotNull { it.toIntOrNull() }
        if (octets.size != 4 || octets.any { it !in 0..255 }) return false
        val (a, b, _, _) = octets
        return a == 10 ||
            (a == 192 && b == 168) ||
            (a == 172 && b in 16..31) ||
            a == 127
    }

    fun buildStatusJson(): JSONObject {
        val notificationsOk = isNotificationsEnabled()
        val batteryOk = isBatteryOptimizationIgnored()
        val autoRevokeOk = isAutoRevokeWhitelisted()
        val autostartConfirmed = isAutostartConfirmedByUser()
        val allRequired = notificationsOk && batteryOk && autostartConfirmed
        val locationGranted = isLocationPermissionGranted()
        val locationLabel = getCachedLocationLabel()

        return JSONObject().apply {
            put("isNativeAndroid", true)
            put("manufacturer", Build.MANUFACTURER ?: "Android")
            put("brand", Build.BRAND ?: "")
            put("model", Build.MODEL ?: "")
            put("androidSdk", Build.VERSION.SDK_INT)
            put("oemProfileKey", detectOemProfileKey())
            put("oemDisplayLabel", detectOemDisplayLabel())
            put("recommendedAutoStartIntent", recommendedAutoStartIntentLabel())
            put("recommendedBatteryIntent", recommendedBatteryIntentLabel())
            put("notificationsEnabled", notificationsOk)
            put("batteryOptimizationIgnored", batteryOk)
            put("autoRevokeWhitelisted", autoRevokeOk)
            put("hasOemAutostartScreen", hasOemAutostartScreen())
            put("autostartConfirmedByUser", autostartConfirmed)
            put("locationPermissionGranted", locationGranted)
            put("deviceLocationLabel", locationLabel)
            put("allRequiredReady", allRequired)
            put("setupCompleted", isSetupCompleted() && allRequired)
        }
    }

    fun openAppNotificationSettings(activity: Activity) {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
            }
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", activity.packageName, null)
            }
        }
        launchWithAppDetailsFallback(activity, intent)
    }

    fun requestIgnoreBatteryOptimization(activity: Activity) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val directIntent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:${activity.packageName}")
            }
            if (tryStartActivity(activity, directIntent)) return

            val listIntent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            if (tryStartActivity(activity, listIntent)) return
        }
        openAppDetailsSettings(activity)
    }

    fun openOemBatterySettings(activity: Activity) {
        if (detectOemProfileKey() == "xiaomi") {
            val miuiIntent = Intent().apply {
                component = ComponentName(
                    "com.miui.powerkeeper",
                    "com.miui.powerkeeper.ui.HiddenAppsConfigActivity"
                )
                putExtra("package_name", activity.packageName)
                putExtra("package_label", activity.getString(R.string.app_name))
            }
            if (tryStartActivity(activity, miuiIntent)) return
        }
        if (detectOemProfileKey() == "samsung") {
            val samsungBattery = Intent().apply {
                component = ComponentName(
                    "com.samsung.android.lool",
                    "com.samsung.android.sm.battery.ui.BatteryActivity"
                )
            }
            if (tryStartActivity(activity, samsungBattery)) return
        }
        requestIgnoreBatteryOptimization(activity)
    }

    fun openAutostartSettings(activity: Activity) {
        val candidates = buildOemAutostartIntents()
        for (intent in candidates) {
            if (tryStartActivity(activity, intent)) return
        }
        openAppDetailsSettings(activity)
    }

    fun openAppPermissionsSettings(activity: Activity) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && !isAutoRevokeWhitelisted()) {
            val autoRevokeIntent = Intent(Intent.ACTION_AUTO_REVOKE_PERMISSIONS).apply {
                data = Uri.fromParts("package", activity.packageName, null)
            }
            if (tryStartActivity(activity, autoRevokeIntent)) return
        }
        openAppDetailsSettings(activity)
    }

    fun openAppDetailsSettings(activity: Activity) {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", activity.packageName, null)
        }
        tryStartActivity(activity, intent)
    }

    private fun launchWithAppDetailsFallback(activity: Activity, primary: Intent) {
        if (!tryStartActivity(activity, primary)) {
            openAppDetailsSettings(activity)
        }
    }

    private fun tryStartActivity(activity: Activity, intent: Intent): Boolean {
        return try {
            activity.startActivity(intent)
            true
        } catch (_: Throwable) {
            false
        }
    }

    private fun findFirstResolvableIntent(candidates: List<Intent>): Intent? {
        return candidates.firstOrNull { intent ->
            try {
                intent.resolveActivity(context.packageManager) != null
            } catch (_: Throwable) {
                false
            }
        }
    }

    private fun buildOemAutostartIntents(): List<Intent> {
        return listOf(
            Intent().apply {
                component = ComponentName(
                    "com.miui.securitycenter",
                    "com.miui.permcenter.autostart.AutoStartManagementActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.coloros.safecenter",
                    "com.coloros.safecenter.permission.startup.StartupAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.coloros.safecenter",
                    "com.coloros.safecenter.startupapp.StartupAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.oplus.safecenter",
                    "com.oplus.safecenter.permission.startup.StartupAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.oppo.safe",
                    "com.oppo.safe.permission.startup.StartupAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.iqoo.secure",
                    "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.iqoo.secure",
                    "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.vivo.permissionmanager",
                    "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.huawei.systemmanager",
                    "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.huawei.systemmanager",
                    "com.huawei.systemmanager.optimize.process.ProtectActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.asus.mobilemanager",
                    "com.asus.mobilemanager.autostart.AutoStartActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.samsung.android.lool",
                    "com.samsung.android.sm.ui.battery.BatteryActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.letv.android.letvsafe",
                    "com.letv.android.letvsafe.AutobootManageActivity"
                )
            }
        )
    }
}
