package com.rupeeflow.app

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import androidx.core.app.NotificationCompat
import java.util.concurrent.CopyOnWriteArrayList

data class DiagnosticEvent(
  val packageName: String,
  val sourceLabel: String,
  val outcome: String,
  val amountPaise: Long?,
  val atMs: Long,
)

class RupeeFlowNotificationListener : NotificationListenerService() {

  override fun onListenerConnected() {
    super.onListenerConnected()
    isConnected = true
    Log.i(TAG, "Notification listener connected")
  }

  override fun onListenerDisconnected() {
    isConnected = false
    Log.w(TAG, "Notification listener disconnected")
    super.onListenerDisconnected()
  }

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return
    val pkg = sbn.packageName ?: return
    if (pkg == packageName) return
    if (sbn.isOngoing) return

    val notification = sbn.notification ?: return
    val db = RupeeFlowDbHelper.getInstance(applicationContext)
    if (db.getSetting("detection_enabled", "1") != "1") return

    val allowOther = db.getSetting("bank_alerts_enabled", "1") == "1"
    val mapped = PaymentNotificationParser.mapPackageToSource(pkg)
    val isMessagingPkg = isMessagingOrPaymentApp(pkg)
    if (mapped == null && !allowOther) return

    val titleAndText = extractNotificationText(notification)
    if (titleAndText.first.isBlank() && titleAndText.second.isBlank()) {
      if (mapped != null || isMessagingPkg) {
        recordDiag(pkg, mapped ?: "SMS/Bank", "empty_text", null, sbn.postTime)
      }
      return
    }

    // Parse strictly in memory — raw notification text is NEVER persisted
    val result = PaymentNotificationParser.parseWithReason(
      packageName = pkg,
      title = titleAndText.first,
      text = titleAndText.second,
      eventAtMs = sbn.postTime,
      allowOtherApps = allowOther,
    )

    if (result.parsed == null) {
      // Only log metadata for payment/messaging apps (never personal chats or OTPs!)
      if (mapped != null || (isMessagingPkg && result.reason in setOf("no_amount", "not_a_payment"))) {
        if (result.reason != "not_a_payment") {
          recordDiag(pkg, mapped ?: "SMS/Bank", result.reason, null, sbn.postTime)
        }
      }
      return
    }

    val createdId = dispatchDetectedPayment(applicationContext, result.parsed, sbn.postTime)
    recordDiag(
      pkg,
      result.parsed.sourceApp,
      if (createdId != null) {
        if (result.parsed.direction == "income") "captured_received" else "captured"
      } else {
        "duplicate"
      },
      result.parsed.amountPaise,
      sbn.postTime,
    )
  }

  private fun isMessagingOrPaymentApp(pkg: String): Boolean {
    val lower = pkg.lowercase()
    return lower.contains("messaging") ||
      lower.contains("paisa") ||
      lower.contains("npci") ||
      lower.contains("bank") ||
      lower.contains("paytm") ||
      lower.contains("phonepe") ||
      lower.contains("yono") ||
      lower.contains("imobile") ||
      lower.contains("hdfc") ||
      lower.contains("icici") ||
      lower.contains("sbi") ||
      lower.contains("axis") ||
      lower.contains("kotak")
  }

  /**
   * Reads standard EXTRA_TITLE / EXTRA_TEXT / EXTRA_BIG_TEXT, PLUS
   * EXTRA_TEXT_LINES (InboxStyle), EXTRA_MESSAGES (MessagingStyle used by
   * Google Messages & Samsung Messages for bank debit SMS), and tickerText.
   */
  private fun extractNotificationText(notification: Notification): Pair<String, String> {
    val extras = notification.extras ?: Bundle()
    val title = extras.getCharSequence(Notification.EXTRA_TITLE_BIG)?.toString()
      ?: extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()
      ?: ""

    val parts = mutableListOf<String>()
    extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.let { if (it.isNotBlank()) parts.add(it) }
    extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.let { if (it.isNotBlank()) parts.add(it) }
    extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString()?.let { if (it.isNotBlank()) parts.add(it) }

    // InboxStyle lines
    extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)?.let { lines ->
      lines.takeLast(2).forEach { line ->
        line?.toString()?.let { if (it.isNotBlank()) parts.add(it) }
      }
    }

    // MessagingStyle (Android 9–16 Google Messages & Samsung Messages!)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      val msgArray = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        extras.getParcelableArray(Notification.EXTRA_MESSAGES, Bundle::class.java)
      } else {
        @Suppress("DEPRECATION")
        extras.getParcelableArray(Notification.EXTRA_MESSAGES)?.filterIsInstance<Bundle>()?.toTypedArray()
      }
      msgArray?.lastOrNull()?.let { bundle ->
        bundle.getCharSequence("text")?.toString()?.let { if (it.isNotBlank()) parts.add(it) }
      }
    }

    notification.tickerText?.toString()?.let { if (it.isNotBlank()) parts.add(it) }
    val body = parts.distinct().joinToString(" ")
    return title to body
  }

  companion object {
    private const val TAG = "RupeeFlowListener"

    @Volatile
    var isConnected: Boolean = false
      private set

    private val recentDiagnostics = CopyOnWriteArrayList<DiagnosticEvent>()

    fun recordDiag(
      packageName: String,
      sourceLabel: String,
      outcome: String,
      amountPaise: Long?,
      atMs: Long,
    ) {
      recentDiagnostics.add(0, DiagnosticEvent(packageName, sourceLabel, outcome, amountPaise, atMs))
      while (recentDiagnostics.size > 15) {
        recentDiagnostics.removeAt(recentDiagnostics.lastIndex)
      }
    }

    fun getDiagnostics(): List<DiagnosticEvent> = recentDiagnostics.toList()

    fun dispatchDetectedPayment(
      context: Context,
      parsed: ParsedPayment,
      eventAtMs: Long,
    ): String? {
      val db = RupeeFlowDbHelper.getInstance(context)
      val txId = db.insertDetectedDraft(parsed, eventAtMs) ?: return null
      RupeeFlowWidgetProvider.refreshAll(context)

      // Always post heads-up capture notification as reliable default / fallback
      postCaptureNotification(context, txId, parsed)

      // Optionally show floating overlay card over GPay/BHIM/home if enabled & permitted
      val overlayEnabled = db.getSetting("overlay_enabled", "0") == "1"
      val canOverlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(context)
      if (overlayEnabled && canOverlay) {
        val overlayIntent = Intent(context, PaymentOverlayService::class.java).apply {
          putExtra(PaymentOverlayService.EXTRA_TX_ID, txId)
          putExtra(PaymentOverlayService.EXTRA_AMOUNT_PAISE, parsed.amountPaise)
          putExtra(PaymentOverlayService.EXTRA_SOURCE_APP, parsed.sourceApp)
          putExtra(PaymentOverlayService.EXTRA_MERCHANT, parsed.merchant ?: "")
          putExtra(PaymentOverlayService.EXTRA_DIRECTION, parsed.direction)
        }
        runCatching { context.startService(overlayIntent) }
          .onFailure { Log.w(TAG, "Overlay start failed: ${it.message}") }
      }

      RupeeFlowNativeModule.emitPaymentDetected(txId, parsed.sourceApp, parsed.amountPaise)
      return txId
    }

    fun postCaptureNotification(context: Context, txId: String, parsed: ParsedPayment) {
      NotificationChannels.ensureCreated(context)
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val notifId = txId.hashCode() and 0x7fffffff

      val isIncome = parsed.direction == "income"
      val formattedAmount = RupeeFlowDbHelper.formatPaise(parsed.amountPaise)
      val srcLabel = if (parsed.sourceApp == "other") "UPI / Bank" else parsed.sourceApp
      val notifTitle = if (isIncome) {
        "$formattedAmount received — is this for you?"
      } else {
        "Payment $formattedAmount detected — who was it for?"
      }
      val subtitle = if (isIncome) {
        if (!parsed.merchant.isNullOrBlank()) {
          "From ${parsed.merchant} via $srcLabel. Tap For Me or open to choose."
        } else {
          "Received via $srcLabel. Tap For Me or open to choose what it was for."
        }
      } else {
        if (!parsed.merchant.isNullOrBlank()) {
          "Paid to ${parsed.merchant} via $srcLabel. Tap to save."
        } else {
          "Detected via $srcLabel. Tap to pick who it was for."
        }
      }

      val openIntent = Intent(context, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        putExtra(RupeeFlowNativeModule.EXTRA_ACTION_TYPE, "capture_draft")
        putExtra(RupeeFlowNativeModule.EXTRA_ACTION_ID, txId)
      }
      val openPending = PendingIntent.getActivity(
        context,
        notifId,
        openIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      val dismissIntent = Intent(context, DraftActionReceiver::class.java).apply {
        action = DraftActionReceiver.ACTION_DISMISS_DRAFT
        putExtra(DraftActionReceiver.EXTRA_TX_ID, txId)
        putExtra(DraftActionReceiver.EXTRA_NOTIF_ID, notifId)
      }
      val dismissPending = PendingIntent.getBroadcast(
        context,
        notifId + 1,
        dismissIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      val builder = NotificationCompat.Builder(context, NotificationChannels.CHANNEL_PAYMENT_CAPTURE)
        .setSmallIcon(R.mipmap.ic_launcher)
        .setContentTitle(notifTitle)
        .setContentText(subtitle)
        .setStyle(NotificationCompat.BigTextStyle().bigText(subtitle))
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setCategory(NotificationCompat.CATEGORY_MESSAGE)
        .setAutoCancel(true)
        .setContentIntent(openPending)

      if (isIncome) {
        val forMeIntent = Intent(context, DraftActionReceiver::class.java).apply {
          action = DraftActionReceiver.ACTION_SAVE_FOR_ME
          putExtra(DraftActionReceiver.EXTRA_TX_ID, txId)
          putExtra(DraftActionReceiver.EXTRA_NOTIF_ID, notifId)
        }
        val forMePending = PendingIntent.getBroadcast(
          context,
          notifId + 2,
          forMeIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        builder.addAction(0, "For Me", forMePending)
        builder.addAction(0, "Details", openPending)
        builder.addAction(0, "Ignore", dismissPending)
      } else {
        builder.addAction(0, "Save", openPending)
        builder.addAction(0, "Ignore", dismissPending)
      }

      nm.notify(notifId, builder.build())
    }

    fun cancelDraftNotification(context: Context, txId: String) {
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      nm.cancel(txId.hashCode() and 0x7fffffff)
    }
  }
}
