package com.rupeeflow.app

import android.app.Service
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Optional floating capture card shown over GPay/BHIM when the user enables it
 * and grants SYSTEM_ALERT_WINDOW ("Display over other apps").
 * Writes directly to the shared SQLite DB on Quick Save / Dismiss.
 */
class PaymentOverlayService : Service() {

  private var windowManager: WindowManager? = null
  private var overlayView: View? = null

  private var selectedCategoryId = "cat-food"
  private var selectedAttribution = "me"

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
      stopSelf()
      return START_NOT_STICKY
    }

    val txId = intent.getStringExtra(EXTRA_TX_ID) ?: run {
      stopSelf()
      return START_NOT_STICKY
    }
    val amountPaise = intent.getLongExtra(EXTRA_AMOUNT_PAISE, 0L)
    val sourceApp = intent.getStringExtra(EXTRA_SOURCE_APP) ?: "UPI"
    val merchant = intent.getStringExtra(EXTRA_MERCHANT) ?: ""

    Handler(Looper.getMainLooper()).post {
      removeOverlay()
      showOverlayCard(txId, amountPaise, sourceApp, merchant)
    }
    return START_NOT_STICKY
  }

  private fun dp(value: Int): Int = TypedValue.applyDimension(
    TypedValue.COMPLEX_UNIT_DIP,
    value.toFloat(),
    resources.displayMetrics,
  ).toInt()

  private fun roundedBg(colorHex: String, radiusDp: Int, strokeHex: String? = null): GradientDrawable {
    return GradientDrawable().apply {
      setColor(Color.parseColor(colorHex))
      cornerRadius = dp(radiusDp).toFloat()
      if (strokeHex != null) {
        setStroke(dp(1), Color.parseColor(strokeHex))
      }
    }
  }

  private fun showOverlayCard(txId: String, amountPaise: Long, sourceApp: String, merchant: String) {
    windowManager = getSystemService(WINDOW_SERVICE) as WindowManager

    val card = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      background = roundedBg("#EBF3F7F4", 26, "#CCFFFFFF")
      elevation = dp(18).toFloat()
      setPadding(dp(18), dp(16), dp(18), dp(16))
    }

    // Header row
    val header = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    val badge = TextView(this).apply {
      text = "RupeeFlow • $sourceApp"
      setTextColor(Color.parseColor("#1B4332"))
      textSize = 12f
      setTypeface(null, Typeface.BOLD)
      background = roundedBg("#D8F3DC", 10)
      setPadding(dp(8), dp(4), dp(8), dp(4))
    }
    val closeBtn = TextView(this).apply {
      text = "✕"
      setTextColor(Color.parseColor("#5C6660"))
      textSize = 16f
      setPadding(dp(12), dp(2), dp(4), dp(2))
      setOnClickListener {
        removeOverlay()
        stopSelf()
      }
    }
    header.addView(badge, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
    header.addView(closeBtn)
    card.addView(header)

    // Title
    val amountText = RupeeFlowDbHelper.formatPaise(amountPaise)
    val title = TextView(this).apply {
      text = "Payment $amountText detected"
      setTextColor(Color.parseColor("#1E2421"))
      textSize = 20f
      setTypeface(null, Typeface.BOLD)
      setPadding(0, dp(8), 0, dp(2))
    }
    card.addView(title)

    val subtitle = TextView(this).apply {
      text = if (merchant.isNotBlank()) "To $merchant — what was it for?" else "What was it for?"
      setTextColor(Color.parseColor("#5C6660"))
      textSize = 13f
      setPadding(0, 0, 0, dp(10))
    }
    card.addView(subtitle)

    // Quick category chips
    val catChips = listOf(
      "cat-food" to "Food",
      "cat-groceries" to "Groceries",
      "cat-travel" to "Travel",
      "cat-household" to "Home",
    )
    val catRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      setPadding(0, 0, 0, dp(8))
    }
    val catViews = mutableMapOf<String, TextView>()
    fun refreshCatChips() {
      catViews.forEach { (id, tv) ->
        val active = id == selectedCategoryId
        tv.background = roundedBg(if (active) "#1B4332" else "#FFFFFF", 14, if (active) "#1B4332" else "#D9D6CC")
        tv.setTextColor(Color.parseColor(if (active) "#FFFFFF" else "#1E2421"))
      }
    }
    catChips.forEachIndexed { idx, (id, label) ->
      val tv = TextView(this).apply {
        text = label
        textSize = 12f
        gravity = Gravity.CENTER
        setTypeface(null, Typeface.BOLD)
        setPadding(dp(8), dp(7), dp(8), dp(7))
        setOnClickListener {
          selectedCategoryId = id
          refreshCatChips()
        }
      }
      catViews[id] = tv
      val lp = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
      if (idx > 0) lp.leftMargin = dp(6)
      catRow.addView(tv, lp)
    }
    refreshCatChips()
    card.addView(catRow)

    // Quick attribution chips
    val attrChips = listOf(
      "me" to "Me",
      "home" to "Home",
      "family" to "Family",
    )
    val attrRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      setPadding(0, 0, 0, dp(12))
    }
    val attrViews = mutableMapOf<String, TextView>()
    fun refreshAttrChips() {
      attrViews.forEach { (key, tv) ->
        val active = key == selectedAttribution
        tv.background = roundedBg(if (active) "#2D6A4F" else "#FFFFFF", 14, if (active) "#2D6A4F" else "#D9D6CC")
        tv.setTextColor(Color.parseColor(if (active) "#FFFFFF" else "#1E2421"))
      }
    }
    attrChips.forEachIndexed { idx, (key, label) ->
      val tv = TextView(this).apply {
        text = label
        textSize = 12f
        gravity = Gravity.CENTER
        setTypeface(null, Typeface.BOLD)
        setPadding(dp(10), dp(7), dp(10), dp(7))
        setOnClickListener {
          selectedAttribution = key
          refreshAttrChips()
        }
      }
      attrViews[key] = tv
      val lp = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
      if (idx > 0) lp.leftMargin = dp(6)
      attrRow.addView(tv, lp)
    }
    refreshAttrChips()
    card.addView(attrRow)

    // Action row
    val actionRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
    }
    val dismissBtn = TextView(this).apply {
      text = "Dismiss"
      gravity = Gravity.CENTER
      textSize = 13f
      setTextColor(Color.parseColor("#B42318"))
      setTypeface(null, Typeface.BOLD)
      background = roundedBg("#FEE4E2", 12)
      setPadding(dp(10), dp(10), dp(10), dp(10))
      setOnClickListener {
        RupeeFlowDbHelper.getInstance(applicationContext).dismissDraft(txId)
        RupeeFlowNotificationListener.cancelDraftNotification(applicationContext, txId)
        RupeeFlowNativeModule.emitDataChanged()
        removeOverlay()
        stopSelf()
      }
    }
    val splitBtn = TextView(this).apply {
      text = "For Friend"
      gravity = Gravity.CENTER
      textSize = 13f
      setTextColor(Color.parseColor("#1B4332"))
      setTypeface(null, Typeface.BOLD)
      background = roundedBg("#D8F3DC", 12)
      setPadding(dp(10), dp(10), dp(10), dp(10))
      setOnClickListener {
        val launch = Intent(applicationContext, MainActivity::class.java).apply {
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
          putExtra(RupeeFlowNativeModule.EXTRA_ACTION_TYPE, "capture_draft")
          putExtra(RupeeFlowNativeModule.EXTRA_ACTION_ID, txId)
        }
        startActivity(launch)
        removeOverlay()
        stopSelf()
      }
    }
    val saveBtn = TextView(this).apply {
      text = "Save"
      gravity = Gravity.CENTER
      textSize = 13f
      setTextColor(Color.WHITE)
      setTypeface(null, Typeface.BOLD)
      background = roundedBg("#1B4332", 12)
      setPadding(dp(12), dp(10), dp(12), dp(10))
      setOnClickListener {
        RupeeFlowDbHelper.getInstance(applicationContext)
          .quickConfirmDraft(txId, selectedCategoryId, selectedAttribution)
        RupeeFlowNotificationListener.cancelDraftNotification(applicationContext, txId)
        RupeeFlowNativeModule.emitDataChanged()
        removeOverlay()
        stopSelf()
      }
    }
    val lp1 = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 0.9f)
    val lp2 = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.3f).apply { leftMargin = dp(8) }
    val lp3 = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 0.9f).apply { leftMargin = dp(8) }
    actionRow.addView(dismissBtn, lp1)
    actionRow.addView(splitBtn, lp2)
    actionRow.addView(saveBtn, lp3)
    card.addView(actionRow)

    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }
    val params = WindowManager.LayoutParams(
      resources.displayMetrics.widthPixels - dp(24),
      WindowManager.LayoutParams.WRAP_CONTENT,
      type,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
      y = dp(48)
    }

    overlayView = card
    runCatching {
      windowManager?.addView(card, params)
    }.onFailure {
      overlayView = null
      stopSelf()
    }
  }

  private fun removeOverlay() {
    val v = overlayView ?: return
    runCatching { windowManager?.removeView(v) }
    overlayView = null
  }

  override fun onDestroy() {
    removeOverlay()
    super.onDestroy()
  }

  companion object {
    const val EXTRA_TX_ID = "tx_id"
    const val EXTRA_AMOUNT_PAISE = "amount_paise"
    const val EXTRA_SOURCE_APP = "source_app"
    const val EXTRA_MERCHANT = "merchant"
  }
}
