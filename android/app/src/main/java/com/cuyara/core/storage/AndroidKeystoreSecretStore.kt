package com.cuyara.core.storage

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.File
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Mengelola master key 256-bit untuk CUYARA Core menggunakan Android Keystore (terisolasi dari Lite).
 */
class AndroidKeystoreSecretStore(private val storage: AppStorageLayout) {

    private val wrappedKeyFile: File
        get() = File(storage.botDir, WRAPPED_KEY_FILENAME)

    @Synchronized
    fun getOrCreateMasterKeyBase64(): String {
        storage.ensureDirectories()
        val hasExistingFile = wrappedKeyFile.exists() && wrappedKeyFile.length() >= 16L
        val existing = tryReadAndUnwrap()
        if (existing != null && existing.size == MASTER_KEY_BYTES) {
            return Base64.encodeToString(existing, Base64.NO_WRAP)
        }
        if (hasExistingFile) {
            val retry = tryReadAndUnwrap()
            if (retry != null && retry.size == MASTER_KEY_BYTES) {
                return Base64.encodeToString(retry, Base64.NO_WRAP)
            }
            throw IllegalStateException("Android Keystore CUYARA Core gagal membuka master key tersimpan; file kunci tetap dipertahankan.")
        }

        val fresh = ByteArray(MASTER_KEY_BYTES)
        SecureRandom().nextBytes(fresh)
        wrapAndPersist(fresh)
        return Base64.encodeToString(fresh, Base64.NO_WRAP)
    }

    private fun getOrCreateKeystoreKey(): SecretKey {
        val ks = KeyStore.getInstance(ANDROID_KEYSTORE_PROVIDER).apply { load(null) }
        val existing = ks.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val keyGen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE_PROVIDER)
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build()
        keyGen.init(spec)
        return keyGen.generateKey()
    }

    private fun wrapAndPersist(rawKey: ByteArray) {
        val wrappingKey = getOrCreateKeystoreKey()
        val cipher = Cipher.getInstance(CIPHER_TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, wrappingKey)
        val iv = cipher.iv
        val ciphertext = cipher.doFinal(rawKey)

        val payload = ByteArray(1 + iv.size + ciphertext.size)
        payload[0] = iv.size.toByte()
        System.arraycopy(iv, 0, payload, 1, iv.size)
        System.arraycopy(ciphertext, 0, payload, 1 + iv.size, ciphertext.size)

        val tmp = File(storage.botDir, "$WRAPPED_KEY_FILENAME.tmp")
        tmp.writeBytes(payload)
        if (!tmp.renameTo(wrappedKeyFile)) {
            wrappedKeyFile.writeBytes(payload)
            tmp.delete()
        }
    }

    private fun tryReadAndUnwrap(): ByteArray? {
        if (!wrappedKeyFile.exists() || wrappedKeyFile.length() < 16L) return null
        return try {
            val payload = wrappedKeyFile.readBytes()
            val ivLen = payload[0].toInt() and 0xFF
            if (ivLen < 12 || payload.size <= 1 + ivLen + 16) return null
            val iv = payload.copyOfRange(1, 1 + ivLen)
            val ciphertext = payload.copyOfRange(1 + ivLen, payload.size)

            val ks = KeyStore.getInstance(ANDROID_KEYSTORE_PROVIDER).apply { load(null) }
            val wrappingKey = ks.getKey(KEY_ALIAS, null) as? SecretKey ?: return null
            val cipher = Cipher.getInstance(CIPHER_TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, wrappingKey, GCMParameterSpec(GCM_TAG_BITS, iv))
            cipher.doFinal(ciphertext)
        } catch (_: Throwable) {
            null
        }
    }

    companion object {
        private const val ANDROID_KEYSTORE_PROVIDER = "AndroidKeyStore"
        private const val KEY_ALIAS = "cuyara_core_master_wrap_v1"
        private const val WRAPPED_KEY_FILENAME = ".keystore_core_master.enc"
        private const val CIPHER_TRANSFORMATION = "AES/GCM/NoPadding"
        private const val GCM_TAG_BITS = 128
        private const val MASTER_KEY_BYTES = 32
    }
}
