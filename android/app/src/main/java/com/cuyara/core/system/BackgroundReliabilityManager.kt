package com.cuyara.core.system

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Address
import android.location.Geocoder
import android.location.Location
import android.location.LocationManager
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
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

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
        val coarse = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val fine = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        return coarse || fine
    }

    fun hasAskedLocationPermission(): Boolean {
        return readPrefs().optBoolean("locationPermissionAsked", false)
    }

    fun markLocationPermissionAsked() {
        val prefs = readPrefs()
        if (!prefs.optBoolean("locationPermissionAsked", false)) {
            prefs.put("locationPermissionAsked", true)
            writePrefs(prefs)
        }
    }

    fun getCachedLocationLabel(): String {
        val raw = readPrefs().optString("deviceLocationLabel", "").trim()
        return if (raw.isNotEmpty()) raw else "Lokasi tidak tersedia"
    }

    private fun saveCachedLocationLabel(label: String) {
        val prefs = readPrefs()
        prefs.put("deviceLocationLabel", label)
        writePrefs(prefs)
    }

    fun getBackendUrl(): String {
        return readPrefs().optString("backendBaseUrl", "").trim()
    }

    fun setBackendUrl(url: String): String {
        val clean = url.trim().trimEnd('/')
        if (clean.isNotEmpty() && !clean.startsWith("https://") && !clean.startsWith("http://")) {
            return getBackendUrl()
        }
        val prefs = readPrefs()
        if (clean.isEmpty()) {
            prefs.remove("backendBaseUrl")
        } else {
            prefs.put("backendBaseUrl", clean)
        }
        writePrefs(prefs)
        return clean
    }

    private fun formatAddressCityRegion(address: Address?): String? {
        if (address == null) return null
        val city = listOfNotNull(address.subAdminArea, address.locality, address.subLocality)
            .map { it.trim() }
            .firstOrNull { it.isNotEmpty() }
        val region = listOfNotNull(address.adminArea, address.countryName)
            .map { it.trim() }
            .firstOrNull { it.isNotEmpty() && !it.equals(city, ignoreCase = true) }
        val parts = listOfNotNull(city, region)
        if (parts.isEmpty()) return null
        return parts.joinToString(", ").take(96)
    }

    fun refreshDeviceLocationLabel(): String {
        if (!isLocationPermissionGranted()) {
            saveCachedLocationLabel("Lokasi tidak tersedia")
            return "Lokasi tidak tersedia"
        }

        val lm = context.getSystemService(LocationManager::class.java)
            ?: return getCachedLocationLabel()

        val providers = listOf(
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
            LocationManager.PASSIVE_PROVIDER
        )
        var bestLoc: Location? = null
        for (provider in providers) {
            try {
                if (!lm.isProviderEnabled(provider) && provider != LocationManager.PASSIVE_PROVIDER) {
                    continue
                }
                @Suppress("MissingPermission")
                val candidate = lm.getLastKnownLocation(provider)
                if (candidate != null && (bestLoc == null || candidate.time > bestLoc.time)) {
                    bestLoc = candidate
                }
            } catch (_: SecurityException) {
                // Permission can change dynamically
            } catch (_: Throwable) {
                // Ignore provider errors cleanly
            }
        }

        if (bestLoc == null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val activeProvider = when {
                lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
                lm.isProviderEnabled(LocationManager.GPS_PROVIDER) -> LocationManager.GPS_PROVIDER
                else -> null
            }
            if (activeProvider != null) {
                try {
                    val locLatch = CountDownLatch(1)
                    var freshLoc: Location? = null
                    @Suppress("MissingPermission")
                    lm.getCurrentLocation(
                        activeProvider,
                        null,
                        context.mainExecutor
                    ) { locResult ->
                        freshLoc = locResult
                        locLatch.countDown()
                    }
                    locLatch.await(1500, TimeUnit.MILLISECONDS)
                    bestLoc = freshLoc
                } catch (_: Throwable) {
                    // Fallback gracefully to cached label
                }
            }
        }

        val loc = bestLoc ?: return getCachedLocationLabel()
        if (!Geocoder.isPresent()) {
            return getCachedLocationLabel()
        }

        val resolvedLabel = try {
            val geocoder = Geocoder(context, Locale("id", "ID"))
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                var asyncLabel: String? = null
                val latch = CountDownLatch(1)
                geocoder.getFromLocation(loc.latitude, loc.longitude, 1) { addresses ->
                    asyncLabel = formatAddressCityRegion(addresses.firstOrNull())
                    latch.countDown()
                }
                latch.await(1500, TimeUnit.MILLISECONDS)
                asyncLabel
            } else {
                @Suppress("DEPRECATION")
                val list = geocoder.getFromLocation(loc.latitude, loc.longitude, 1)
                formatAddressCityRegion(list?.firstOrNull())
            }
        } catch (_: Throwable) {
            null
        }

        if (!resolvedLabel.isNullOrBlank()) {
            saveCachedLocationLabel(resolvedLabel)
            return resolvedLabel
        }
        return getCachedLocationLabel()
    }

    fun buildStatusJson(): JSONObject {
        val notificationsOk = isNotificationsEnabled()
        val batteryOk = isBatteryOptimizationIgnored()
        val autoRevokeOk = isAutoRevokeWhitelisted()
        val autostartConfirmed = isAutostartConfirmedByUser()
        val allRequired = notificationsOk && batteryOk && autostartConfirmed
        val locationGranted = isLocationPermissionGranted()
        val locationLabel = if (locationGranted) getCachedLocationLabel() else "Lokasi tidak tersedia"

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
