package com.rupeeflow.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build

object NotificationChannels {
  const val CHANNEL_PAYMENT_CAPTURE = "rupeeflow_payment_capture"
  const val CHANNEL_REMINDERS = "rupeeflow_reminders"

  fun ensureCreated(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    val captureChannel = NotificationChannel(
      CHANNEL_PAYMENT_CAPTURE,
      "Payment detection prompts",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "Heads-up prompt after Google Pay or BHIM payment detection."
      enableVibration(true)
      setShowBadge(true)
    }

    val reminderChannel = NotificationChannel(
      CHANNEL_REMINDERS,
      "Repayment reminders",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "Private local reminders for money owed to you."
      enableVibration(true)
    }

    nm.createNotificationChannel(captureChannel)
    nm.createNotificationChannel(reminderChannel)
  }
}
