package com.rupeeflow.app

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val remId = intent.getStringExtra(EXTRA_REMINDER_ID) ?: return
    val recId = intent.getStringExtra(EXTRA_RECEIVABLE_ID) ?: ""
    val title = intent.getStringExtra(EXTRA_TITLE) ?: "Repayment reminder"
    val body = intent.getStringExtra(EXTRA_BODY) ?: "Gentle reminder to follow up when convenient."
    val notifId = remId.hashCode() and 0x7fffffff

    val db = RupeeFlowDbHelper.getInstance(context)
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    if (intent.action == ACTION_SNOOZE_REMINDER) {
      val nextMs = System.currentTimeMillis() + 86_400_000L
      db.writableDatabase.execSQL(
        "UPDATE reminders SET status = 'snoozed', scheduled_at = ?, updated_at = ? WHERE id = ?",
        arrayOf(RupeeFlowDbHelper.isoFromMillis(nextMs), RupeeFlowDbHelper.nowIso(), remId),
      )
      scheduleAlarm(context, remId, recId, title, body, nextMs)
      nm.cancel(notifId)
      RupeeFlowNativeModule.emitDataChanged()
      return
    }

    // Only fire if still outstanding (private & polite)
    var shouldNotify = true
    if (recId.isNotBlank()) {
      db.readableDatabase.rawQuery(
        "SELECT outstanding_amount_paise FROM receivables WHERE id = ? LIMIT 1",
        arrayOf(recId),
      ).use { c ->
        if (c.moveToFirst() && c.getLong(0) <= 0L) {
          shouldNotify = false
        }
      }
    }
    if (!shouldNotify) return

    NotificationChannels.ensureCreated(context)
    db.writableDatabase.execSQL(
      "UPDATE reminders SET status = 'sent', updated_at = ? WHERE id = ?",
      arrayOf(RupeeFlowDbHelper.nowIso(), remId),
    )

    val openIntent = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
      putExtra(RupeeFlowNativeModule.EXTRA_ACTION_TYPE, "open_receivable")
      putExtra(RupeeFlowNativeModule.EXTRA_ACTION_ID, recId)
    }
    val openPending = PendingIntent.getActivity(
      context,
      notifId,
      openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    val snoozeIntent = Intent(context, ReminderReceiver::class.java).apply {
      action = ACTION_SNOOZE_REMINDER
      putExtra(EXTRA_REMINDER_ID, remId)
      putExtra(EXTRA_RECEIVABLE_ID, recId)
      putExtra(EXTRA_TITLE, title)
      putExtra(EXTRA_BODY, body)
    }
    val snoozePending = PendingIntent.getBroadcast(
      context,
      notifId + 1,
      snoozeIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    val notif = NotificationCompat.Builder(context, NotificationChannels.CHANNEL_REMINDERS)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .setContentIntent(openPending)
      .addAction(0, "Open", openPending)
      .addAction(0, "Snooze 1d", snoozePending)
      .build()

    nm.notify(notifId, notif)
    RupeeFlowNativeModule.emitDataChanged()
  }

  companion object {
    const val ACTION_FIRE_REMINDER = "com.rupeeflow.app.ACTION_FIRE_REMINDER"
    const val ACTION_SNOOZE_REMINDER = "com.rupeeflow.app.ACTION_SNOOZE_REMINDER"
    const val EXTRA_REMINDER_ID = "reminder_id"
    const val EXTRA_RECEIVABLE_ID = "receivable_id"
    const val EXTRA_TITLE = "title"
    const val EXTRA_BODY = "body"

    fun scheduleAlarm(
      context: Context,
      reminderId: String,
      receivableId: String,
      title: String,
      body: String,
      triggerAtMs: Long,
    ) {
      val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val intent = Intent(context, ReminderReceiver::class.java).apply {
        action = ACTION_FIRE_REMINDER
        putExtra(EXTRA_REMINDER_ID, reminderId)
        putExtra(EXTRA_RECEIVABLE_ID, receivableId)
        putExtra(EXTRA_TITLE, title)
        putExtra(EXTRA_BODY, body)
      }
      val pending = PendingIntent.getBroadcast(
        context,
        reminderId.hashCode() and 0x7fffffff,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pending)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pending)
      } else {
        am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pending)
      }
    }

    fun cancelAlarm(context: Context, reminderId: String) {
      val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val intent = Intent(context, ReminderReceiver::class.java).apply {
        action = ACTION_FIRE_REMINDER
      }
      val pending = PendingIntent.getBroadcast(
        context,
        reminderId.hashCode() and 0x7fffffff,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      am.cancel(pending)
    }
  }
}

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
    val db = RupeeFlowDbHelper.getInstance(context)
    db.listScheduledReminders().forEach { (remId, recId, ms) ->
      ReminderReceiver.scheduleAlarm(
        context,
        remId,
        recId,
        "Repayment reminder",
        "Check RupeeFlow for pending repayments.",
        ms,
      )
    }
  }
}
