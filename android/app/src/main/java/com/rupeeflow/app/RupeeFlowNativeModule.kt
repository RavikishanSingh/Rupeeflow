package com.rupeeflow.app

import android.Manifest
import android.app.AlarmManager
import android.content.ComponentName
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.PowerManager
import android.provider.MediaStore
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.util.Locale

class RupeeFlowNativeModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  init {
    activeContext = reactContext
    NotificationChannels.ensureCreated(reactContext)
  }

  override fun getName(): String = "RupeeFlowNative"

  override fun invalidate() {
    if (activeContext === reactApplicationContext) {
      activeContext = null
    }
    super.invalidate()
  }

  private fun isNotificationListenerEnabled(): Boolean {
    val ctx = reactApplicationContext
    val flat = Settings.Secure.getString(ctx.contentResolver, "enabled_notification_listeners")
      ?: return false
    val expected = ComponentName(ctx, RupeeFlowNotificationListener::class.java).flattenToString()
    return flat.split(":").any { it.equals(expected, ignoreCase = true) }
  }

  private fun isPostNotificationGranted(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      return NotificationManagerCompat.from(reactApplicationContext).areNotificationsEnabled()
    }
    return ContextCompat.checkSelfPermission(
      reactApplicationContext,
      Manifest.permission.POST_NOTIFICATIONS,
    ) == PackageManager.PERMISSION_GRANTED
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required by React Native NativeEventEmitter
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required by React Native NativeEventEmitter
  }

  @ReactMethod
  fun getPermissionStatus(promise: Promise) {
    try {
      val ctx = reactApplicationContext
      val overlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx)
      val exactAlarms = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        am.canScheduleExactAlarms()
      } else {
        true
      }
      val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
      val ignoringBattery = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        pm.isIgnoringBatteryOptimizations(ctx.packageName)
      } else {
        true
      }
      val manufacturer = Build.MANUFACTURER ?: ""
      val map = Arguments.createMap().apply {
        putBoolean("notificationListener", isNotificationListenerEnabled())
        putBoolean("listenerConnected", RupeeFlowNotificationListener.isConnected)
        putBoolean("overlay", overlay)
        putBoolean("postNotifications", isPostNotificationGranted())
        putBoolean("exactAlarms", exactAlarms)
        putBoolean("batteryOptimizationIgnored", ignoringBattery)
        putBoolean("isSamsung", manufacturer.lowercase(Locale.US).contains("samsung"))
        putInt("androidSdk", Build.VERSION.SDK_INT)
        putString("deviceModel", Build.MODEL ?: "Android")
        putString("manufacturer", manufacturer)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("PERM_CHECK_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun requestPostNotifications(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      promise.resolve(true)
      return
    }
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.resolve(isPostNotificationGranted())
      return
    }
    if (isPostNotificationGranted()) {
      promise.resolve(true)
      return
    }
    ActivityCompat.requestPermissions(
      activity,
      arrayOf(Manifest.permission.POST_NOTIFICATIONS),
      4401,
    )
    promise.resolve(false)
  }

  private fun launchIntent(intent: Intent, promise: Promise) {
    try {
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactApplicationContext.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OPEN_SETTINGS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun openNotificationListenerSettings(promise: Promise) {
    val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
    launchIntent(intent, promise)
  }

  @ReactMethod
  fun openOverlaySettings(promise: Promise) {
    val intent = Intent(
      Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
      Uri.parse("package:${reactApplicationContext.packageName}"),
    )
    launchIntent(intent, promise)
  }

  @ReactMethod
  fun openAppNotificationSettings(promise: Promise) {
    val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
        putExtra(Settings.EXTRA_APP_PACKAGE, reactApplicationContext.packageName)
      }
    } else {
      Intent(
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.parse("package:${reactApplicationContext.packageName}"),
      )
    }
    launchIntent(intent, promise)
  }

  @ReactMethod
  fun requestIgnoreBatteryOptimizations(promise: Promise) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      val intent = Intent(
        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
        Uri.parse("package:${reactApplicationContext.packageName}"),
      )
      launchIntent(intent, promise)
    } else {
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun openBatterySettings(promise: Promise) {
    val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
    launchIntent(intent, promise)
  }

  @ReactMethod
  fun openAppDetailsSettings(promise: Promise) {
    val intent = Intent(
      Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
      Uri.parse("package:${reactApplicationContext.packageName}"),
    )
    launchIntent(intent, promise)
  }

  @ReactMethod
  fun consumeInitialAction(promise: Promise) {
    val action = pendingAction
    pendingAction = null
    if (action == null) {
      promise.resolve(null)
      return
    }
    val map = Arguments.createMap().apply {
      putString("type", action.first)
      putString("id", action.second)
    }
    promise.resolve(map)
  }

  @ReactMethod
  fun consumeInitialSharedReceipt(promise: Promise) {
    val receipt = synchronized(pendingLock) {
      val r = pendingSharedReceipt
      pendingSharedReceipt = null
      r
    }
    if (receipt == null) {
      promise.resolve(null)
      return
    }
    promise.resolve(receiptToWritableMap(receipt))
  }

  @ReactMethod
  fun isIncomingShare(promise: Promise) {
    val incoming = synchronized(pendingLock) {
      pendingSharedReceipt != null || receiptProcessing || pendingAction != null
    }
    promise.resolve(incoming)
  }

  @ReactMethod
  fun pickReceiptImage(promise: Promise) {
    val activity = reactApplicationContext.currentActivity as? MainActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }
    try {
      activity.openReceiptPicker()
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("PICK_RECEIPT_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun refreshWidget(promise: Promise) {
    RupeeFlowWidgetProvider.refreshAll(reactApplicationContext)
    promise.resolve(null)
  }

  @ReactMethod
  fun clearDraftNotification(txId: String, promise: Promise) {
    RupeeFlowNotificationListener.cancelDraftNotification(reactApplicationContext, txId)
    promise.resolve(null)
  }

  @ReactMethod
  fun scheduleReminder(
    reminderId: String,
    receivableId: String,
    title: String,
    body: String,
    triggerAtMs: Double,
    promise: Promise,
  ) {
    try {
      ReminderReceiver.scheduleAlarm(
        reactApplicationContext,
        reminderId,
        receivableId,
        title,
        body,
        triggerAtMs.toLong(),
      )
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SCHEDULE_REMINDER_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun cancelReminder(reminderId: String, promise: Promise) {
    try {
      ReminderReceiver.cancelAlarm(reactApplicationContext, reminderId)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("CANCEL_REMINDER_ERROR", e.message, e)
    }
  }

  /**
   * Runs the exact same parser, dedup, SQLite draft creation, heads-up notification,
   * and optional floating overlay pipeline without needing to spend real money.
   */
  @ReactMethod
  fun simulatePaymentNotification(
    packageName: String,
    title: String,
    text: String,
    promise: Promise,
  ) {
    try {
      val nowMs = System.currentTimeMillis()
      val parsed = PaymentNotificationParser.parse(
        packageName = packageName,
        title = title,
        text = text,
        eventAtMs = nowMs,
        allowOtherApps = true,
      )
      if (parsed == null) {
        val map = Arguments.createMap().apply {
          putBoolean("parsed", false)
          putBoolean("created", false)
          putNull("transactionId")
        }
        promise.resolve(map)
        return
      }
      val txId = RupeeFlowNotificationListener.dispatchDetectedPayment(
        reactApplicationContext,
        parsed,
        nowMs,
      )
      val map = Arguments.createMap().apply {
        putBoolean("parsed", true)
        putBoolean("created", txId != null)
        putString("sourceApp", parsed.sourceApp)
        putString("direction", parsed.direction)
        putDouble("amountPaise", parsed.amountPaise.toDouble())
        if (parsed.merchant != null) putString("merchant", parsed.merchant) else putNull("merchant")
        if (txId != null) putString("transactionId", txId) else putNull("transactionId")
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("SIMULATE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun openTargetAppNotificationSettings(targetPackage: String, promise: Promise) {
    val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
        putExtra(Settings.EXTRA_APP_PACKAGE, targetPackage)
      }
    } else {
      Intent(
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.parse("package:$targetPackage"),
      )
    }
    launchIntent(intent, promise)
  }

  @ReactMethod
  fun getRecentDiagnostics(promise: Promise) {
    try {
      val list = RupeeFlowNotificationListener.getDiagnostics()
      val arr = Arguments.createArray()
      list.forEach { d ->
        val map = Arguments.createMap().apply {
          putString("packageName", d.packageName)
          putString("sourceLabel", d.sourceLabel)
          putString("outcome", d.outcome)
          if (d.amountPaise != null) putDouble("amountPaise", d.amountPaise.toDouble()) else putNull("amountPaise")
          putDouble("atMs", d.atMs.toDouble())
        }
        arr.pushMap(map)
      }
      promise.resolve(arr)
    } catch (e: Exception) {
      promise.reject("DIAG_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun getRecentDetectionStats(promise: Promise) {
    try {
      val stats = RupeeFlowDbHelper.getInstance(reactApplicationContext).getDetectionStats()
      val map = Arguments.createMap().apply {
        putInt("draft", stats["draft"] ?: 0)
        putInt("confirmed", stats["confirmed"] ?: 0)
        putInt("dismissed", stats["dismissed"] ?: 0)
        putInt("duplicate", stats["duplicate"] ?: 0)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("STATS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun shareCsv(filename: String, content: String, promise: Promise) {
    try {
      val exportDir = File(reactApplicationContext.cacheDir, "exports").apply { mkdirs() }
      val safeName = filename.replace(Regex("[^A-Za-z0-9._-]"), "_")
      val file = File(exportDir, safeName)
      file.writeText(content, Charsets.UTF_8)
      val uri = FileProvider.getUriForFile(
        reactApplicationContext,
        "${reactApplicationContext.packageName}.fileprovider",
        file,
      )
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "text/csv"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_SUBJECT, safeName)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(intent, "Export $safeName").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactApplicationContext.startActivity(chooser)
      promise.resolve(file.absolutePath)
    } catch (e: Exception) {
      promise.reject("CSV_SHARE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun saveCsvToDownloads(filename: String, content: String, promise: Promise) {
    try {
      val safeName = filename.replace(Regex("[^A-Za-z0-9._-]"), "_")
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val values = ContentValues().apply {
          put(MediaStore.Downloads.DISPLAY_NAME, safeName)
          put(MediaStore.Downloads.MIME_TYPE, "text/csv")
          put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/RupeeFlow")
        }
        val uri = reactApplicationContext.contentResolver.insert(
          MediaStore.Downloads.EXTERNAL_CONTENT_URI,
          values,
        ) ?: throw IllegalStateException("Could not create Downloads file.")
        reactApplicationContext.contentResolver.openOutputStream(uri)?.use { out ->
          out.write(content.toByteArray(Charsets.UTF_8))
        }
        promise.resolve("Downloads/RupeeFlow/$safeName")
      } else {
        val dir = File(
          Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
          "RupeeFlow",
        ).apply { mkdirs() }
        val file = File(dir, safeName)
        file.writeText(content, Charsets.UTF_8)
        promise.resolve(file.absolutePath)
      }
    } catch (e: Exception) {
      promise.reject("CSV_SAVE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun shareText(title: String, text: String, promise: Promise) {
    try {
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_TEXT, text)
      }
      val chooser = Intent.createChooser(intent, title).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactApplicationContext.startActivity(chooser)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SHARE_TEXT_ERROR", e.message, e)
    }
  }

  companion object {
    const val EXTRA_ACTION_TYPE = "rupeeflow_action_type"
    const val EXTRA_ACTION_ID = "rupeeflow_action_id"

    private val pendingLock = Any()

    @Volatile
    private var activeContext: ReactApplicationContext? = null

    @Volatile
    private var pendingAction: Pair<String, String>? = null

    @Volatile
    private var pendingSharedReceipt: ParsedReceipt? = null

    @Volatile
    private var receiptProcessing: Boolean = false

    private fun receiptToWritableMap(r: ParsedReceipt) = Arguments.createMap().apply {
      if (r.amountPaise != null) putDouble("amountPaise", r.amountPaise.toDouble()) else putNull("amountPaise")
      putString("sourceApp", r.sourceApp)
      if (r.merchant != null) putString("merchant", r.merchant) else putNull("merchant")
      putBoolean("isLikelyPerson", r.isLikelyPerson)
      if (r.upiId != null) putString("upiId", r.upiId) else putNull("upiId")
      if (r.externalReference != null) putString("externalReference", r.externalReference) else putNull("externalReference")
      if (r.transactionAtIso != null) putString("transactionAtIso", r.transactionAtIso) else putNull("transactionAtIso")
      if (r.suggestedCategoryId != null) putString("suggestedCategoryId", r.suggestedCategoryId) else putNull("suggestedCategoryId")
      if (r.purpose != null) putString("purpose", r.purpose) else putNull("purpose")
      if (r.extractedNote != null) putString("extractedNote", r.extractedNote) else putNull("extractedNote")
      putString("paymentStatus", r.paymentStatus)
      putBoolean("fromOcr", r.fromOcr)
    }

    fun emitReceiptLoading() {
      synchronized(pendingLock) {
        receiptProcessing = true
      }
      val ctx = activeContext ?: return
      if (!ctx.hasActiveReactInstance()) return
      ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("RupeeFlowReceiptLoading", null)
    }

    fun setPendingSharedReceipt(receipt: ParsedReceipt) {
      // ALWAYS queue so receipts finishing during splash screen or activity transition are never dropped.
      // JS atomically pops via consumeInitialSharedReceipt() both on mount and on live event.
      synchronized(pendingLock) {
        pendingSharedReceipt = receipt
        receiptProcessing = false
      }
      val ctx = activeContext ?: return
      if (!ctx.hasActiveReactInstance()) return
      ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("RupeeFlowSharedReceipt", receiptToWritableMap(receipt))
    }

    fun setPendingAction(type: String, id: String) {
      pendingAction = type to id
      emitDeepLink(type, id)
    }

    fun emitDeepLink(type: String, id: String) {
      val ctx = activeContext ?: return
      if (!ctx.hasActiveReactInstance()) return
      val map = Arguments.createMap().apply {
        putString("type", type)
        putString("id", id)
      }
      ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("RupeeFlowDeepLink", map)
    }

    fun emitPaymentDetected(txId: String, sourceApp: String, amountPaise: Long) {
      val ctx = activeContext ?: return
      if (!ctx.hasActiveReactInstance()) return
      val map = Arguments.createMap().apply {
        putString("transactionId", txId)
        putString("sourceApp", sourceApp)
        putDouble("amountPaise", amountPaise.toDouble())
      }
      ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("RupeeFlowPaymentDetected", map)
    }

    fun emitDataChanged() {
      val ctx = activeContext ?: return
      if (!ctx.hasActiveReactInstance()) return
      ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("RupeeFlowDataChanged", null)
    }
  }
}
