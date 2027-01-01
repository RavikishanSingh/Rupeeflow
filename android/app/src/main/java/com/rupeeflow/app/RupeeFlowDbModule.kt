package com.rupeeflow.app

import android.database.Cursor
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableType
import java.util.Locale

class RupeeFlowDbModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val helper = RupeeFlowDbHelper.getInstance(reactContext)

  override fun getName(): String = "RupeeFlowDb"

  private fun readableArrayToList(arr: ReadableArray?): List<Any?> {
    if (arr == null) return emptyList()
    val list = ArrayList<Any?>(arr.size())
    for (i in 0 until arr.size()) {
      when (arr.getType(i)) {
        ReadableType.Null -> list.add(null)
        ReadableType.Boolean -> list.add(arr.getBoolean(i))
        ReadableType.Number -> list.add(arr.getDouble(i))
        ReadableType.String -> list.add(arr.getString(i))
        else -> list.add(arr.toString())
      }
    }
    return list
  }

  @ReactMethod
  fun exec(sql: String, promise: Promise) {
    try {
      helper.writableDatabase.execSQL(sql)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SQLITE_EXEC_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun run(sql: String, params: ReadableArray?, promise: Promise) {
    try {
      val db = helper.writableDatabase
      val values = readableArrayToList(params)
      val stmt = db.compileStatement(sql)
      try {
        helper.bindParams(stmt, values)
        val trimmed = sql.trimStart().lowercase(Locale.US)
        val map = Arguments.createMap()
        if (trimmed.startsWith("insert")) {
          val rowId = stmt.executeInsert()
          map.putDouble("lastInsertRowId", rowId.toDouble())
          map.putInt("rowsAffected", if (rowId >= 0) 1 else 0)
        } else {
          val affected = stmt.executeUpdateDelete()
          map.putDouble("lastInsertRowId", -1.0)
          map.putInt("rowsAffected", affected)
        }
        promise.resolve(map)
      } finally {
        stmt.close()
      }
    } catch (e: Exception) {
      promise.reject("SQLITE_RUN_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun query(sql: String, params: ReadableArray?, promise: Promise) {
    try {
      val values = readableArrayToList(params)
      val cursor = helper.rawSelect(sql, values)
      val result = Arguments.createArray()
      cursor.use { c ->
        val colCount = c.columnCount
        val colNames = Array(colCount) { c.getColumnName(it) }
        while (c.moveToNext()) {
          val row = Arguments.createMap()
          for (i in 0 until colCount) {
            when (c.getType(i)) {
              Cursor.FIELD_TYPE_NULL -> row.putNull(colNames[i])
              Cursor.FIELD_TYPE_INTEGER -> row.putDouble(colNames[i], c.getLong(i).toDouble())
              Cursor.FIELD_TYPE_FLOAT -> row.putDouble(colNames[i], c.getDouble(i))
              Cursor.FIELD_TYPE_STRING -> row.putString(colNames[i], c.getString(i))
              Cursor.FIELD_TYPE_BLOB -> row.putNull(colNames[i])
            }
          }
          result.pushMap(row)
        }
      }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("SQLITE_QUERY_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun batch(statements: ReadableArray, promise: Promise) {
    val db = helper.writableDatabase
    db.beginTransaction()
    try {
      for (i in 0 until statements.size()) {
        val entry = statements.getMap(i) ?: continue
        val sql = entry.getString("sql") ?: continue
        val params = if (entry.hasKey("params") && !entry.isNull("params")) {
          readableArrayToList(entry.getArray("params"))
        } else {
          emptyList()
        }
        val stmt = db.compileStatement(sql)
        try {
          helper.bindParams(stmt, params)
          stmt.execute()
        } finally {
          stmt.close()
        }
      }
      db.setTransactionSuccessful()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SQLITE_BATCH_ERROR", e.message, e)
    } finally {
      db.endTransaction()
    }
  }
}
