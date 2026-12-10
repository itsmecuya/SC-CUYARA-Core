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

    private fun isCredsFilePopulated(file: File): Boolean {
        if (!file.exists() || !file.isFile || file.length() <= 2L) return false
        return try {
            val raw = file.readText(Charsets.UTF_8).trim()
            if (raw.isEmpty()) return false
            val obj = org.json.JSONObject(raw)
            val registered = obj.optBoolean("registered", false)
            val meObj = obj.optJSONObject("me")
            val hasMeId = meObj != null && meObj.optString("id", "").isNotBlank()
            val hasAccount = obj.optJSONObject("account") != null
            val sigIds = obj.optJSONArray("signalIdentities")
            val hasSignalIdentities = sigIds != null && sigIds.length() > 0
            hasMeId && (registered || hasAccount || hasSignalIdentities)
        } catch (_: Throwable) {
            false
        }
    }

    private fun isSessionMetaRegistered(authFolder: File): Boolean {
        val metaFile = File(authFolder, "session-meta.json")
        if (!metaFile.exists() || !metaFile.isFile || metaFile.length() <= 2L) return false
        return try {
            val obj = org.json.JSONObject(metaFile.readText(Charsets.UTF_8))
            obj.optBoolean("registered", false) &&
                (File(authFolder, "creds.json").exists() || File(authFolder, "creds.json.bak").exists())
        } catch (_: Throwable) {
            false
        }
    }

    private fun hasValidCredsPair(authFolder: File): Boolean {
        return isCredsFilePopulated(File(authFolder, "creds.json")) ||
            isCredsFilePopulated(File(authFolder, "creds.json.bak")) ||
            isSessionMetaRegistered(authFolder)
    }

    fun hasSavedAuthSession(): Boolean {
        if (hasValidCredsPair(authDir)) return true
        if (hasValidCredsPair(File(botDataDir, "auth_info_baileys"))) return true

        val sessionsDir = File(botDataDir, "sessions")
        if (sessionsDir.exists() && sessionsDir.isDirectory) {
            for (child in sessionsDir.listFiles() ?: emptyArray()) {
                if (child.isDirectory && hasValidCredsPair(File(child, "auth_info_baileys"))) {
                    return true
                }
            }
        }

        val botsDir = File(botDataDir, "bots")
        if (botsDir.exists() && botsDir.isDirectory) {
            for (child in botsDir.listFiles() ?: emptyArray()) {
                if (child.isDirectory && hasValidCredsPair(File(child, "auth_info_baileys"))) {
                    return true
                }
            }
        }

        val usersDir = File(botDataDir, "users")
        if (usersDir.exists() && usersDir.isDirectory) {
            for (userDir in usersDir.listFiles() ?: emptyArray()) {
                if (!userDir.isDirectory) continue
                val userBots = File(userDir, "bots")
                if (userBots.exists() && userBots.isDirectory) {
                    for (botDir in userBots.listFiles() ?: emptyArray()) {
                        if (botDir.isDirectory && hasValidCredsPair(File(botDir, "auth_info_baileys"))) {
                            return true
                        }
                    }
                }
            }
        }
        return false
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

        val sessionsDir = File(botDataDir, "sessions")
        if (sessionsDir.exists() && sessionsDir.isDirectory) {
            for (child in sessionsDir.listFiles() ?: emptyArray()) {
                val nsAuth = File(child, "auth_info_baileys")
                if (nsAuth.exists()) {
                    allOk = allOk && nsAuth.deleteRecursively()
                }
            }
        }
        return allOk
    }
}
