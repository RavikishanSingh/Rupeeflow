package com.rupeeflow.app

import android.content.Context
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.database.sqlite.SQLiteStatement
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

class RupeeFlowDbHelper private constructor(context: Context) :
  SQLiteOpenHelper(context.applicationContext, DATABASE_NAME, null, DATABASE_VERSION) {

  override fun onConfigure(db: SQLiteDatabase) {
    super.onConfigure(db)
    db.setForeignKeyConstraintsEnabled(true)
    db.enableWriteAheadLogging()
  }

  override fun onCreate(db: SQLiteDatabase) {
    SCHEMA_SQL.forEach { db.execSQL(it) }
    seedDefaults(db)
  }

  override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
    SCHEMA_SQL.forEach { db.execSQL(it) }
    seedDefaults(db)
  }

  private fun seedDefaults(db: SQLiteDatabase) {
    val now = nowIso()
    db.execSQL(
      """INSERT OR IGNORE INTO users (id, display_name, email, timezone, created_at, updated_at)
         VALUES (?, ?, NULL, 'Asia/Kolkata', ?, ?)""",
      arrayOf(DEFAULT_USER_ID, "Me", now, now),
    )
    DEFAULT_CATEGORIES.forEach { (id, name, icon, color) ->
      db.execSQL(
        """INSERT OR IGNORE INTO categories (id, owner_user_id, name, icon, color, is_default, created_at)
           VALUES (?, NULL, ?, ?, ?, 1, ?)""",
        arrayOf(id, name, icon, color, now),
      )
    }
    db.execSQL(
      """INSERT OR IGNORE INTO groups (id, owner_user_id, name, group_type, created_at, updated_at)
         VALUES ('grp-home', ?, 'Home', 'household', ?, ?)""",
      arrayOf(DEFAULT_USER_ID, now, now),
    )
    db.execSQL(
      """INSERT OR IGNORE INTO groups (id, owner_user_id, name, group_type, created_at, updated_at)
         VALUES ('grp-family', ?, 'Family', 'family', ?, ?)""",
      arrayOf(DEFAULT_USER_ID, now, now),
    )
    mapOf(
      "theme" to "light",
      "overlay_enabled" to "0",
      "detection_enabled" to "1",
      "bank_alerts_enabled" to "1",
      "onboarding_completed" to "0",
    ).forEach { (key, value) ->
      db.execSQL(
        "INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)",
        arrayOf(key, value, now),
      )
    }
  }

  fun getSetting(key: String, defaultValue: String): String {
    val db = readableDatabase
    db.rawQuery("SELECT value FROM app_settings WHERE key = ? LIMIT 1", arrayOf(key)).use { c ->
      return if (c.moveToFirst()) c.getString(0) ?: defaultValue else defaultValue
    }
  }

  fun setSetting(key: String, value: String) {
    val db = writableDatabase
    db.execSQL(
      """INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at""",
      arrayOf(key, value, nowIso()),
    )
  }

  /**
   * Atomically inserts a detected payment event and draft transaction.
   * Returns the created transactionId, or null if the fingerprint was already captured (duplicate).
   */
  fun insertDetectedDraft(parsed: ParsedPayment, eventAtMs: Long): String? {
    val db = writableDatabase
    val eventIso = isoFromMillis(eventAtMs)
    val now = nowIso()
    db.beginTransaction()
    try {
      db.rawQuery(
        "SELECT id FROM detected_payment_events WHERE notification_fingerprint = ? LIMIT 1",
        arrayOf(parsed.fingerprint),
      ).use { c ->
        if (c.moveToFirst()) {
          return null
        }
      }

      val txId = UUID.randomUUID().toString()
      val evtId = UUID.randomUUID().toString()
      val isIncome = parsed.direction == "income"
      val purpose = when {
        isIncome && !parsed.merchant.isNullOrBlank() -> "Received from ${parsed.merchant}"
        isIncome -> "${parsed.sourceApp} received"
        !parsed.merchant.isNullOrBlank() -> "Payment to ${parsed.merchant}"
        else -> "${parsed.sourceApp} payment"
      }

      db.execSQL(
        """INSERT INTO transactions
           (id, owner_user_id, amount_paise, currency, direction, purpose, payer_type,
            payment_method, source_app, merchant, transaction_at, external_reference,
            detection_status, split_method, idempotency_key, created_at, updated_at)
           VALUES (?, ?, ?, 'INR', ?, ?, 'user', 'UPI', ?, ?, ?, ?, 'detected_draft', 'none', ?, ?, ?)""",
        arrayOf<Any?>(
          txId,
          DEFAULT_USER_ID,
          parsed.amountPaise,
          if (isIncome) "income" else "expense",
          purpose,
          parsed.sourceApp,
          parsed.merchant,
          eventIso,
          parsed.externalReference,
          parsed.fingerprint,
          now,
          now,
        ),
      )

      db.execSQL(
        """INSERT INTO detected_payment_events
           (id, owner_user_id, source_app, notification_fingerprint, amount_paise, event_at,
            merchant, external_reference, status, transaction_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)""",
        arrayOf<Any?>(
          evtId,
          DEFAULT_USER_ID,
          parsed.sourceApp,
          parsed.fingerprint,
          parsed.amountPaise,
          eventIso,
          parsed.merchant,
          parsed.externalReference,
          txId,
          now,
        ),
      )

      db.setTransactionSuccessful()
      return txId
    } finally {
      db.endTransaction()
    }
  }

  /**
   * Used by the optional floating overlay and notification actions for 1-tap quick save
   * (Me / Home / Family) for both paid expenses and received money.
   */
  fun quickConfirmDraft(
    transactionId: String,
    categoryId: String,
    attribution: String, // "me" | "home" | "family"
    directionOverride: String? = null, // "expense" | "income" | null
  ): Boolean {
    val db = writableDatabase
    val now = nowIso()
    db.beginTransaction()
    try {
      var amountPaise = 0L
      var sourceApp = "GPay"
      var purpose = "UPI Payment"
      var currentDirection = "expense"
      db.rawQuery(
        "SELECT amount_paise, source_app, purpose, direction FROM transactions WHERE id = ? LIMIT 1",
        arrayOf(transactionId),
      ).use { c ->
        if (!c.moveToFirst()) return false
        amountPaise = c.getLong(0)
        sourceApp = c.getString(1) ?: "GPay"
        purpose = c.getString(2) ?: "UPI Payment"
        currentDirection = c.getString(3) ?: "expense"
      }
      val finalDirection = when (directionOverride) {
        "income", "expense" -> directionOverride
        else -> currentDirection
      }

      db.execSQL(
        """UPDATE transactions
           SET category_id = ?, direction = ?, detection_status = 'confirmed', split_method = 'full', updated_at = ?
           WHERE id = ?""",
        arrayOf(categoryId, finalDirection, now, transactionId),
      )
      db.execSQL("DELETE FROM transaction_beneficiaries WHERE transaction_id = ?", arrayOf(transactionId))

      when (attribution) {
        "home" -> db.execSQL(
          """INSERT INTO transaction_beneficiaries
             (id, transaction_id, beneficiary_type, beneficiary_person_id, beneficiary_group_id,
              allocated_amount_paise, repayable_amount_paise, created_at)
             VALUES (?, ?, 'group', NULL, 'grp-home', ?, 0, ?)""",
          arrayOf<Any?>(UUID.randomUUID().toString(), transactionId, amountPaise, now),
        )
        "family" -> db.execSQL(
          """INSERT INTO transaction_beneficiaries
             (id, transaction_id, beneficiary_type, beneficiary_person_id, beneficiary_group_id,
              allocated_amount_paise, repayable_amount_paise, created_at)
             VALUES (?, ?, 'group', NULL, 'grp-family', ?, 0, ?)""",
          arrayOf<Any?>(UUID.randomUUID().toString(), transactionId, amountPaise, now),
        )
        else -> db.execSQL(
          """INSERT INTO transaction_beneficiaries
             (id, transaction_id, beneficiary_type, beneficiary_person_id, beneficiary_group_id,
              allocated_amount_paise, repayable_amount_paise, created_at)
             VALUES (?, ?, 'user', NULL, NULL, ?, 0, ?)""",
          arrayOf<Any?>(UUID.randomUUID().toString(), transactionId, amountPaise, now),
        )
      }

      db.execSQL(
        "UPDATE detected_payment_events SET status = 'confirmed' WHERE transaction_id = ?",
        arrayOf(transactionId),
      )
      db.execSQL(
        """INSERT INTO transaction_audit_logs (id, transaction_id, action, summary, created_at)
           VALUES (?, ?, 'confirmed', ?, ?)""",
        arrayOf(
          UUID.randomUUID().toString(),
          transactionId,
          "Quick-saved $sourceApp draft from overlay ($attribution): $purpose",
          now,
        ),
      )
      db.setTransactionSuccessful()
      return true
    } finally {
      db.endTransaction()
    }
  }

  fun dismissDraft(transactionId: String) {
    val db = writableDatabase
    val now = nowIso()
    db.beginTransaction()
    try {
      db.execSQL(
        "UPDATE transactions SET detection_status = 'dismissed', updated_at = ? WHERE id = ?",
        arrayOf(now, transactionId),
      )
      db.execSQL(
        "UPDATE detected_payment_events SET status = 'dismissed' WHERE transaction_id = ?",
        arrayOf(transactionId),
      )
      db.execSQL(
        """INSERT INTO transaction_audit_logs (id, transaction_id, action, summary, created_at)
           VALUES (?, ?, 'dismissed', 'Dismissed detected draft from prompt', ?)""",
        arrayOf(UUID.randomUUID().toString(), transactionId, now),
      )
      db.setTransactionSuccessful()
    } finally {
      db.endTransaction()
    }
  }

  fun getDetectionStats(): Map<String, Int> {
    val db = readableDatabase
    fun count(status: String): Int {
      db.rawQuery(
        "SELECT COUNT(*) FROM detected_payment_events WHERE status = ?",
        arrayOf(status),
      ).use { c ->
        return if (c.moveToFirst()) c.getInt(0) else 0
      }
    }
    return mapOf(
      "draft" to count("draft"),
      "confirmed" to count("confirmed"),
      "dismissed" to count("dismissed"),
      "duplicate" to count("duplicate"),
    )
  }

  fun bindParams(stmt: SQLiteStatement, params: List<Any?>) {
    params.forEachIndexed { idx, value ->
      val bindIdx = idx + 1
      when (value) {
        null -> stmt.bindNull(bindIdx)
        is Long -> stmt.bindLong(bindIdx, value)
        is Int -> stmt.bindLong(bindIdx, value.toLong())
        is Double -> {
          if (value % 1.0 == 0.0) {
            stmt.bindLong(bindIdx, value.toLong())
          } else {
            stmt.bindDouble(bindIdx, value)
          }
        }
        is Boolean -> stmt.bindLong(bindIdx, if (value) 1L else 0L)
        else -> stmt.bindString(bindIdx, value.toString())
      }
    }
  }

  fun rawSelect(sql: String, params: List<Any?>): Cursor {
    val args = params.map { v ->
      when (v) {
        null -> null
        is Double -> if (v % 1.0 == 0.0) v.toLong().toString() else v.toString()
        is Boolean -> if (v) "1" else "0"
        else -> v.toString()
      }
    }.toTypedArray()
    return readableDatabase.rawQuery(sql, args)
  }

  fun listScheduledReminders(): List<Triple<String, String, Long>> {
    val out = mutableListOf<Triple<String, String, Long>>()
    val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply {
      timeZone = TimeZone.getTimeZone("UTC")
    }
    readableDatabase.rawQuery(
      """SELECT rem.id, rem.receivable_id, rem.scheduled_at, p.display_name, t.purpose, r.outstanding_amount_paise
         FROM reminders rem
         INNER JOIN receivables r ON r.id = rem.receivable_id
         INNER JOIN people p ON p.id = r.person_id
         INNER JOIN transactions t ON t.id = r.transaction_id
         WHERE rem.status IN ('scheduled', 'snoozed') AND r.outstanding_amount_paise > 0""",
      emptyArray(),
    ).use { c ->
      while (c.moveToNext()) {
        val remId = c.getString(0)
        val recId = c.getString(1)
        val iso = c.getString(2) ?: continue
        val cleaned = iso.take(19)
        val ms = runCatching { fmt.parse(cleaned)?.time }.getOrNull() ?: continue
        if (ms > System.currentTimeMillis()) {
          out.add(Triple(remId, recId, ms))
        }
      }
    }
    return out
  }

  companion object {
    const val DATABASE_NAME = "rupeeflow.db"
    const val DATABASE_VERSION = 1
    const val DEFAULT_USER_ID = "00000000-0000-4000-8000-000000000001"

    @Volatile
    private var INSTANCE: RupeeFlowDbHelper? = null

    fun getInstance(context: Context): RupeeFlowDbHelper {
      return INSTANCE ?: synchronized(this) {
        INSTANCE ?: RupeeFlowDbHelper(context).also { INSTANCE = it }
      }
    }

    fun isoFromMillis(ms: Long): String {
      val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
      sdf.timeZone = TimeZone.getTimeZone("UTC")
      return sdf.format(Date(ms))
    }

    fun nowIso(): String = isoFromMillis(System.currentTimeMillis())

    fun formatPaise(paise: Long): String {
      val abs = kotlin.math.abs(paise)
      val rupees = abs / 100
      val rem = abs % 100
      return if (rem == 0L) "₹$rupees" else "₹$rupees.${rem.toString().padStart(2, '0')}"
    }

    private data class CatSeed(val id: String, val name: String, val icon: String, val color: String)

    private val DEFAULT_CATEGORIES = listOf(
      CatSeed("cat-food", "Food & dining", "utensils", "#D97706"),
      CatSeed("cat-groceries", "Groceries", "basket", "#2D6A4F"),
      CatSeed("cat-travel", "Travel & fuel", "car", "#2563EB"),
      CatSeed("cat-shopping", "Shopping", "bag", "#7C3AED"),
      CatSeed("cat-bills", "Bills & utilities", "bolt", "#0891B2"),
      CatSeed("cat-health", "Healthcare / medicines", "heart", "#DC2626"),
      CatSeed("cat-household", "Household", "home", "#4B5563"),
      CatSeed("cat-education", "Education", "book", "#4F46E5"),
      CatSeed("cat-entertainment", "Entertainment", "film", "#DB2777"),
      CatSeed("cat-gifts", "Gifts", "gift", "#EA580C"),
      CatSeed("cat-transfers", "Transfers", "repeat", "#0F766E"),
      CatSeed("cat-other", "Other", "tag", "#6B7280"),
    )

    private val SCHEMA_SQL = listOf(
      """CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        email TEXT,
        timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )""",
      """CREATE TABLE IF NOT EXISTS people (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        display_name TEXT NOT NULL,
        relationship_type TEXT NOT NULL DEFAULT 'friend',
        phone TEXT,
        notes TEXT,
        archived_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_user_id) REFERENCES users(id)
      )""",
      """CREATE TABLE IF NOT EXISTS groups (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        group_type TEXT NOT NULL DEFAULT 'household',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_user_id) REFERENCES users(id)
      )""",
      """CREATE TABLE IF NOT EXISTS group_members (
        group_id TEXT NOT NULL,
        person_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (group_id, person_id),
        FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
        FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
      )""",
      """CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        is_default INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )""",
      """CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        amount_paise INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'INR',
        direction TEXT NOT NULL DEFAULT 'expense',
        category_id TEXT,
        purpose TEXT NOT NULL,
        payer_type TEXT NOT NULL DEFAULT 'user',
        payer_person_id TEXT,
        payment_method TEXT NOT NULL DEFAULT 'UPI',
        source_app TEXT NOT NULL DEFAULT 'manual',
        merchant TEXT,
        transaction_at TEXT NOT NULL,
        note TEXT,
        external_reference TEXT,
        detection_status TEXT NOT NULL DEFAULT 'manual',
        split_method TEXT NOT NULL DEFAULT 'none',
        idempotency_key TEXT UNIQUE,
        linked_transaction_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        FOREIGN KEY (owner_user_id) REFERENCES users(id),
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
        FOREIGN KEY (payer_person_id) REFERENCES people(id) ON DELETE SET NULL
      )""",
      """CREATE TABLE IF NOT EXISTS transaction_beneficiaries (
        id TEXT PRIMARY KEY,
        transaction_id TEXT NOT NULL,
        beneficiary_type TEXT NOT NULL,
        beneficiary_person_id TEXT,
        beneficiary_group_id TEXT,
        allocated_amount_paise INTEGER NOT NULL,
        repayable_amount_paise INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
        FOREIGN KEY (beneficiary_person_id) REFERENCES people(id) ON DELETE SET NULL,
        FOREIGN KEY (beneficiary_group_id) REFERENCES groups(id) ON DELETE SET NULL
      )""",
      """CREATE TABLE IF NOT EXISTS receivables (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        transaction_id TEXT NOT NULL,
        person_id TEXT NOT NULL,
        direction TEXT NOT NULL DEFAULT 'owed_to_me',
        original_amount_paise INTEGER NOT NULL,
        outstanding_amount_paise INTEGER NOT NULL,
        due_date TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_user_id) REFERENCES users(id),
        FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
        FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
      )""",
      """CREATE TABLE IF NOT EXISTS repayments (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        person_id TEXT NOT NULL,
        direction TEXT NOT NULL DEFAULT 'received',
        amount_paise INTEGER NOT NULL,
        received_at TEXT NOT NULL,
        payment_method TEXT NOT NULL DEFAULT 'UPI',
        note TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (owner_user_id) REFERENCES users(id),
        FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
      )""",
      """CREATE TABLE IF NOT EXISTS repayment_allocations (
        id TEXT PRIMARY KEY,
        repayment_id TEXT NOT NULL,
        receivable_id TEXT NOT NULL,
        amount_paise INTEGER NOT NULL,
        FOREIGN KEY (repayment_id) REFERENCES repayments(id) ON DELETE CASCADE,
        FOREIGN KEY (receivable_id) REFERENCES receivables(id) ON DELETE CASCADE
      )""",
      """CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        receivable_id TEXT NOT NULL,
        scheduled_at TEXT NOT NULL,
        channel TEXT NOT NULL DEFAULT 'local_notification',
        status TEXT NOT NULL DEFAULT 'scheduled',
        note TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_user_id) REFERENCES users(id),
        FOREIGN KEY (receivable_id) REFERENCES receivables(id) ON DELETE CASCADE
      )""",
      """CREATE TABLE IF NOT EXISTS detected_payment_events (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        source_app TEXT NOT NULL,
        notification_fingerprint TEXT NOT NULL UNIQUE,
        amount_paise INTEGER,
        event_at TEXT NOT NULL,
        merchant TEXT,
        external_reference TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        transaction_id TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (owner_user_id) REFERENCES users(id)
      )""",
      """CREATE TABLE IF NOT EXISTS transaction_audit_logs (
        id TEXT PRIMARY KEY,
        transaction_id TEXT NOT NULL,
        action TEXT NOT NULL,
        summary TEXT NOT NULL,
        previous_json TEXT,
        new_json TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
      )""",
      """CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )""",
      "CREATE INDEX IF NOT EXISTS idx_tx_owner_date ON transactions(owner_user_id, transaction_at DESC)",
      "CREATE INDEX IF NOT EXISTS idx_tx_status ON transactions(detection_status)",
      "CREATE INDEX IF NOT EXISTS idx_rec_owner_person ON receivables(owner_user_id, person_id, status)",
      "CREATE INDEX IF NOT EXISTS idx_rep_alloc_rec ON repayment_allocations(receivable_id)",
      "CREATE INDEX IF NOT EXISTS idx_detect_fp ON detected_payment_events(notification_fingerprint)",
    )
  }
}
