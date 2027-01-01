package com.rupeeflow.app

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class DraftActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val txId = intent.getStringExtra(EXTRA_TX_ID) ?: return
    val notifId = intent.getIntExtra(EXTRA_NOTIF_ID, txId.hashCode() and 0x7fffffff)
    val db = RupeeFlowDbHelper.getInstance(context)
    when (intent.action) {
      ACTION_DISMISS_DRAFT -> db.dismissDraft(txId)
      ACTION_SAVE_FOR_ME -> db.quickConfirmDraft(txId, "cat-other", "me", "income")
      else -> return
    }
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.cancel(notifId)
    RupeeFlowWidgetProvider.refreshAll(context)
    RupeeFlowNativeModule.emitDataChanged()
  }

  companion object {
    const val ACTION_DISMISS_DRAFT = "com.rupeeflow.app.ACTION_DISMISS_DRAFT"
    const val ACTION_SAVE_FOR_ME = "com.rupeeflow.app.ACTION_SAVE_FOR_ME"
    const val EXTRA_TX_ID = "tx_id"
    const val EXTRA_NOTIF_ID = "notif_id"
  }
}
