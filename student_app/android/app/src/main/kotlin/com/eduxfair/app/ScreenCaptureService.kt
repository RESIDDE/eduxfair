package com.eduxfair.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

/**
 * What lets a call share the phone's screen on Android.
 *
 * Since Android 10, MediaProjection is refused to an app that is not running a
 * foreground service of type `mediaProjection`: getMediaProjection() throws a
 * SecurityException the moment flutter_webrtc starts capturing. flutter_webrtc
 * does not ship such a service (its manifest is empty), which is why "Share
 * screen" used to do nothing on Android. This is that service, and nothing
 * more — it captures nothing itself, it only holds the door open.
 *
 * The order is Android 14's, not ours: the person must accept the system
 * "start recording or casting?" dialog BEFORE a mediaProjection service may
 * start, and the service must be in the foreground BEFORE the capture begins.
 * call_provider.dart asks for consent, then calls [start], then publishes.
 *
 * Written here rather than taken from flutter_background, which LiveKit's
 * example uses: that package also asks to be exempt from battery
 * optimisation, a dialog nobody sharing slides should see and a permission
 * Google Play restricts.
 */
class ScreenCaptureService : Service() {

    companion object {
        const val CHANNEL = "com.eduxfair.app/screen_capture"

        private const val NOTIFICATION_CHANNEL = "screen_share"
        private const val NOTIFICATION_ID = 4108

        /** Answered from onStartCommand, once the service really is in the foreground. */
        private var pending: ((Exception?) -> Unit)? = null

        fun start(context: Context, onStarted: (Exception?) -> Unit) {
            pending = onStarted
            try {
                context.startForegroundService(Intent(context, ScreenCaptureService::class.java))
            } catch (e: Exception) {
                pending = null
                onStarted(e)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, ScreenCaptureService::class.java))
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val callback = pending
        pending = null
        try {
            val notification = buildNotification()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION,
                )
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
            callback?.invoke(null)
        } catch (e: Exception) {
            callback?.invoke(e)
            stopSelf()
        }
        // Never restarted by the system: a share that outlives its call is
        // the one thing this must not do.
        return START_NOT_STICKY
    }

    /** Swiping the app away ends the call, so it ends the share too. */
    override fun onTaskRemoved(rootIntent: Intent?) {
        stopSelf()
        super.onTaskRemoved(rootIntent)
    }

    private fun buildNotification(): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(
                NOTIFICATION_CHANNEL,
                "Screen sharing",
                NotificationManager.IMPORTANCE_LOW,
            ),
        )

        // Tapping it goes back to the call, which is where "Stop sharing" is.
        val openApp = packageManager.getLaunchIntentForPackage(packageName)?.let {
            PendingIntent.getActivity(
                this,
                0,
                it,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
        }

        return Notification.Builder(this, NOTIFICATION_CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_screen_share)
            .setContentTitle("You are sharing your screen")
            .setContentText("Everyone in the session can see it. Open the call to stop.")
            .setContentIntent(openApp)
            .setOngoing(true)
            .build()
    }
}
