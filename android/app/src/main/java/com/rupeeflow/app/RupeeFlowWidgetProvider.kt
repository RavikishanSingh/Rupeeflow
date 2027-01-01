package com.rupeeflow.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale

/**
 * Compact Android home-screen widget displaying live total "Friends owe you"
 * straight from RupeeFlow's local SQLite ledger, plus a 1-tap "+" button.
 */
class RupeeFlowWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray,
  ) {
    appWidgetIds.forEach { appWidgetId ->
      updateWidget(context, appWidgetManager, appWidgetId)
    }
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action == ACTION_REFRESH) {
      refreshAll(context)
    }
  }

  companion object {
    const val ACTION_REFRESH = "com.rupeeflow.app.ACTION_REFRESH_WIDGET"

    private fun formatIndianRupees(paise: Long): String {
      val rupees = paise / 100L
      val rem = kotlin.math.abs(paise % 100L)
      val symbols = DecimalFormatSymbols(Locale.forLanguageTag("en-IN"))
      val formattedInt = DecimalFormat("#,##,##0", symbols).format(kotlin.math.abs(rupees))
      val prefix = if (paise < 0L) "-₹" else "₹"
      return if (rem == 0L) "$prefix$formattedInt" else "$prefix$formattedInt.${rem.toString().padStart(2, '0')}"
    }

    private fun readPendingTotals(context: Context): Pair<Long, Int> {
      return runCatching {
        val db = RupeeFlowDbHelper.getInstance(context).readableDatabase
        db.rawQuery(
          """SELECT COALESCE(SUM(outstanding_amount_paise), 0),
                    COUNT(DISTINCT person_id)
             FROM receivables
             WHERE direction = 'owed_to_me'
               AND outstanding_amount_paise > 0""",
          null,
        ).use { c ->
          if (c.moveToFirst()) {
            c.getLong(0) to c.getInt(1)
          } else {
            0L to 0
          }
        }
      }.getOrDefault(0L to 0)
    }

    private fun updateWidget(
      context: Context,
      manager: AppWidgetManager,
      appWidgetId: Int,
    ) {
      val (totalPaise, friendCount) = readPendingTotals(context)
      val views = RemoteViews(context.packageName, R.layout.widget_rupeeflow)
      views.setTextViewText(R.id.widget_amount, formatIndianRupees(totalPaise))
      views.setTextViewText(
        R.id.widget_meta,
        when (friendCount) {
          0 -> "All settled up"
          1 -> "1 friend pending"
          else -> "$friendCount friends pending"
        },
      )

      val openFriendsIntent = Intent(context, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        putExtra(RupeeFlowNativeModule.EXTRA_ACTION_TYPE, "open_friends")
        putExtra(RupeeFlowNativeModule.EXTRA_ACTION_ID, "widget_friends")
      }
      val openFriendsPi = PendingIntent.getActivity(
        context,
        8801,
        openFriendsIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      views.setOnClickPendingIntent(R.id.widget_root, openFriendsPi)

      val quickAddIntent = Intent(context, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        putExtra(RupeeFlowNativeModule.EXTRA_ACTION_TYPE, "quick_add")
        putExtra(RupeeFlowNativeModule.EXTRA_ACTION_ID, "widget_add")
      }
      val quickAddPi = PendingIntent.getActivity(
        context,
        8802,
        quickAddIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      views.setOnClickPendingIntent(R.id.widget_add_btn, quickAddPi)

      manager.updateAppWidget(appWidgetId, views)
    }

    fun refreshAll(context: Context) {
      runCatching {
        val manager = AppWidgetManager.getInstance(context)
        val ids = manager.getAppWidgetIds(ComponentName(context, RupeeFlowWidgetProvider::class.java))
        ids.forEach { updateWidget(context, manager, it) }
      }
    }
  }
}
