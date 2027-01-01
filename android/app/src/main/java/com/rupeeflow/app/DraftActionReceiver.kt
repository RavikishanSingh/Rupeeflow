package com.rupeeflow.app

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class DraftActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != ACTION_DISMISS_DRAFT) return
    val txId = intent.getStringExtra(EXTRA_TX_ID) ?: return
    val notifId = intent.getIntExtra(EXTRA_NOTIF_ID, txId.hashCode() and 0x7fffffff)
    RupeeFlowDbHelper.getInstance(context).dismissDraft(txId)
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.cancel(notifId)
    RupeeFlowNativeModule.emitDataChanged()
  }

  companion object {
    const val ACTION_DISMISS_DRAFT = "com.rupeeflow.app.ACTION_DISMISS_DRAFT"
    const val EXTRA_TX_ID = "tx_id"
    const val EXTRA_NOTIF_ID = "notif_id"
  }
}
