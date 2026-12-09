package com.cuyara.core.storage

import android.content.Context
import java.io.File

/**
 * Manajemen struktur penyimpanan internal on-device independen untuk CUYARA Core (com.cuyara.core).
 * Terpisah total dari penyimpanan CUYARA Lite (com.cuyara.lite) dan tidak pernah membaca session Lite.
 */
class AppStorageLayout(context: Context) {

    val filesRoot: File = context.filesDir
    val cacheRoot: File = context.cacheDir

    // Direktori sesi auth Baileys (/data/user/0/com.cuyara.core/files/auth_info_baileys)
    val authDir: File = File(filesRoot, "auth_info_baileys")

    // Direktori runtime bot & konfigurasi (/data/user/0/com.cuyara.core/files/core_bot)
    val botDir: File = File(filesRoot, "core_bot")
    val configFile: File = File(botDir, "config.json")
    val contactsCacheFile: File = File(botDir, "contacts.json")
    val extractedRuntimeDir: File = File(botDir, "runtime")
    val extractedBotRuntimeDir: File = File(extractedRuntimeDir, "bot-runtime")
    val extractedWebDir: File = File(extractedRuntimeDir, "web")

    // Direktori persisten Multi-Bot, vault & auth Baileys milik Embedded Node.js (core_data)
    val botDataDir: File = File(filesRoot, "core_data")

    // Direktori temp khusus Embedded Node.js (os.tmpdir() diarahkan ke sini karena /data/local/tmp terkunci)
    val nodeTempDir: File = File(cacheRoot, "node_tmp")

    // Direktori unduhan media status & view-once (/data/user/0/com.cuyara.core/files/core_downloads)
    val downloadsDir: File = File(filesRoot, "core_downloads")
    val statusMediaDir: File = File(downloadsDir, "status")
    val viewOnceMediaDir: File = File(downloadsDir, "viewonce")
    val capturedMediaIndexFile: File = File(downloadsDir, "index.json")

    // Direktori sementara transfer media #poststory dari WebView
    val postStoryTempCacheDir: File = File(cacheRoot, "post_story_temp")

    fun runtimeBundleFile(): File = File(extractedBotRuntimeDir, "server-bundle.cjs")

    fun ensureDirectories() {
        listOf(
            authDir,
            botDir,
            extractedRuntimeDir,
            extractedBotRuntimeDir,
            extractedWebDir,
            botDataDir,
            nodeTempDir,
            statusMediaDir,
            viewOnceMediaDir,
            postStoryTempCacheDir
        ).forEach { dir ->
            if (!dir.exists()) {
                dir.mkdirs()
            }
        }
    }

    fun hasSavedAuthSession(): Boolean {
        val legacyCreds = File(authDir, "creds.json")
        if (legacyCreds.exists() && legacyCreds.length() > 0L) return true
        val embeddedDefaultCreds = File(botDataDir, "auth_info_baileys/creds.json")
        return embeddedDefaultCreds.exists() && embeddedDefaultCreds.length() > 0L
    }

    fun deleteAuthSession(): Boolean {
        var allOk = true
        if (authDir.exists()) {
            allOk = allOk && authDir.deleteRecursively()
        }
        authDir.mkdirs()

        val embeddedAuth = File(botDataDir, "auth_info_baileys")
        if (embeddedAuth.exists()) {
            allOk = allOk && embeddedAuth.deleteRecursively()
        }
        return allOk
    }
}
