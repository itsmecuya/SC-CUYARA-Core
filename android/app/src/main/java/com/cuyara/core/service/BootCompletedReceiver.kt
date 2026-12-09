package com.cuyara.core.service

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.cuyara.core.MainActivity
import com.cuyara.core.R

/**
 * Restarts CUYARA Core BotForegroundService after device reboot or app update unless the user
 * explicitly pressed Stop in the app. On Android 15+ (API 35+), if silent
 * DATA_SYNC start is restricted from BOOT_COMPLETED, posts a 1-tap notification
 * so the owner can resume Core immediately.
 */
class BootCompletedReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        val isBootOrReplace =
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED
        val isTimeOrZoneChange =
            action == Intent.ACTION_TIME_CHANGED ||
            action == Intent.ACTION_TIMEZONE_CHANGED

        if (!isBootOrReplace && !isTimeOrZoneChange) {
            return
        }

        try {
            StudentAlarmScheduler.rescheduleAllPersisted(context)
        } catch (_: Throwable) {
            // Non-fatal alarm reschedule error
        }

        if (!isBootOrReplace) {
            return
        }

        val prefs = context.getSharedPreferences(BotForegroundService.PREFS_NAME, Context.MODE_PRIVATE)
        val manuallyStopped = prefs.getBoolean(BotForegroundService.KEY_MANUAL_STOP, true)
        if (manuallyStopped) {
            return
        }

        val serviceIntent = Intent(context, BotForegroundService::class.java)
        try {
            ContextCompat.startForegroundService(context, serviceIntent)
        } catch (_: Throwable) {
            postResumeFallbackNotification(context)
        }
    }

    private fun postResumeFallbackNotification(context: Context) {
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        val channelId = "cuyara_core_alerts"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                channelId,
                "CUYARA Core Pemulihan",
                NotificationManager.IMPORTANCE_DEFAULT
            )
            nm.createNotificationChannel(ch)
        }

        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            context,
            5021,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Lanjutkan Bot CUYARA Core")
            .setContentText("HP baru selesai menyala. Ketuk untuk mengaktifkan ulang runtime WhatsApp CUYARA Core.")
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()

        try {
            nm.notify(5021, notif)
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS not granted
        }
    }
}
