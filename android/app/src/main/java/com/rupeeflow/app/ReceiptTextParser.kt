package com.rupeeflow.app

import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.util.regex.Pattern

data class OcrLine(
  val text: String,
  val height: Int,
  val top: Int,
)

data class ParsedReceipt(
  val amountPaise: Long?,
  val sourceApp: String,
  val merchant: String?,
  val isLikelyPerson: Boolean,
  val upiId: String?,
  val externalReference: String?,
  val transactionAtIso: String?,
  val suggestedCategoryId: String?,
  val purpose: String?,
  val fromOcr: Boolean,
  val lineCount: Int = 0,
  val amountRule: String = "none",
  val extractedNote: String? = null,
  val paymentStatus: String = "unknown", // success | pending | failed | received | unknown
)

/**
 * Multi-app receipt parser tuned for Google Pay, BHIM, PhonePe, Paytm,
 * Amazon Pay, CRED, WhatsApp Pay, bank apps, and debit SMS receipts.
 * Runs 100% offline; never persists raw receipt text or images.
 */
object ReceiptTextParser {
  private val CURRENCY_LINE_PATTERN = Pattern.compile(
    "(?:₹|rs\\.?|inr)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)",
    Pattern.CASE_INSENSITIVE,
  )
  private val BARE_NUMBER_PATTERN = Pattern.compile(
    "^\\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\\.[0-9]{1,2})?|[0-9]+(?:\\.[0-9]{1,2})?)\\s*$",
  )
  private val OCR_RUPEE_PREFIX_PATTERN = Pattern.compile(
    "^\\s*(?:[?¥₹€£§¢Tt7FfRrZzEeSsIiLl]|\\d\\s+)\\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\\.[0-9]{1,2})?|[0-9]+(?:\\.[0-9]{1,2})?)\\s*$",
  )
  private val UPI_ID_PATTERN = Pattern.compile(
    "\\b([a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,24})\\b",
  )
  private val REF_INLINE_PATTERN = Pattern.compile(
    "\\b(?:upi\\s*transaction\\s*id|upi\\s*ref(?:\\s*no)?\\.?|google\\s*transaction\\s*id|phonepe\\s*transaction\\s*id|paytm\\s*(?:order|ref|txn)\\s*id|ref(?:erence)?\\s*(?:no|id)?\\.?|utr(?:\\s*no)?\\.?|rrn|order\\s*id|txn\\s*(?:id|no)|transaction\\s*id)\\s*[:#-]?\\s*([0-9]{10,20}|[0-9]{4}(?:\\s+[0-9]{4}){2,3}|CIC[A-Za-z0-9]{8,24}|T[0-9]{12,24}|PTM[A-Za-z0-9]{8,24}|NX[A-Za-z0-9]{8,24})\\b",
    Pattern.CASE_INSENSITIVE,
  )
  private val REF_HEADER_PATTERN = Pattern.compile(
    "\\b(upi\\s*transaction\\s*id|google\\s*transaction\\s*id|phonepe\\s*transaction\\s*id|paytm\\s*(?:order|ref|txn)\\s*id|ref(?:erence)?\\s*(?:no|id)|utr|rrn|order\\s*id|transaction\\s*id|txn\\s*id)\\b",
    Pattern.CASE_INSENSITIVE,
  )
  private val REF_VALUE_PATTERN = Pattern.compile(
    "\\b([0-9][0-9 ]{9,19}|CIC[A-Za-z0-9]{8,24}|T[0-9]{14,24}|PTM[A-Za-z0-9]{8,24}|NX[A-Za-z0-9]{8,24})\\b",
    Pattern.CASE_INSENSITIVE,
  )

  private val PAID_TO_INLINE_PATTERN = Pattern.compile(
    "\\b(?:paid\\s+to|sent\\s+to|money\\s+sent\\s+to|transferred\\s+to|transfer\\s+to|trf\\s+to|payment\\s+to|you\\s+paid|banking\\s*name|received\\s+from|credited\\s+from|trf\\s+from|sent\\s+by|paid\\s+by|to)\\s*:?\\s+(?:vpa\\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\\s+(?:on|via|using|ref|utr|upi|from|completed|successful|at|₹|rs\\.?|inr|\\?|¥|€)|[.,;\\n]|$)",
    Pattern.CASE_INSENSITIVE,
  )
  private val PAID_YOU_INLINE_PATTERN = Pattern.compile(
    "^\\s*([A-Za-z][A-Za-z0-9 &.'_-]{1,42}?)\\s+(?:paid|sent)\\s+you\\b",
    Pattern.CASE_INSENSITIVE,
  )
  private val PAID_TO_HEADER_PATTERN = Pattern.compile(
    "^\\s*(?:paid\\s+to|sent\\s+to|money\\s+sent\\s+to|transferred\\s+to|to|beneficiary|payee|merchant|banking\\s*name|received\\s+from|from|sender|paid\\s+by|sent\\s+by)\\s*:?\\s*$",
    Pattern.CASE_INSENSITIVE,
  )
  private val NOTE_INLINE_PATTERN = Pattern.compile(
    "^\\s*(?:note|message|remark|remarks|memo|description|comment|for)\\s*[:=-]\\s*(.{2,48})$",
    Pattern.CASE_INSENSITIVE,
  )
  private val NOTE_HEADER_PATTERN = Pattern.compile(
    "^\\s*(?:note|message|remark|remarks|memo)\\s*:?\\s*$",
    Pattern.CASE_INSENSITIVE,
  )

  private val SKIP_AMOUNT_LABEL_PATTERN = Pattern.compile(
    "\\b(upi\\s*id|transaction\\s*id|order\\s*id|ref|utr|rrn|account|a/c|phone|mobile|pm|am|xxxx|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|cashback|reward|scratch|earned|coins)\\b|[•*]|\\+91",
    Pattern.CASE_INSENSITIVE,
  )
  private val COMPLETED_PATTERN = Pattern.compile(
    "\\b(completed|payment successful|transaction successful|paid successfully|money sent|pay again|debited|paid on|sent successfully|transferred successfully)\\b",
    Pattern.CASE_INSENSITIVE,
  )
  private val AMOUNT_HEADER_PATTERN = Pattern.compile(
    "^\\s*(?:amount|total(?:\\s+amount)?|amount\\s+paid|paid|sent)\\s*[:₹]?\\s*$",
    Pattern.CASE_INSENSITIVE,
  )
  private val DEBIT_INLINE_AMOUNT_PATTERN = Pattern.compile(
    "\\b(?:debited|paid|sent|transferred|bill\\s+of)\\s+(?:by|for|of|with|rs\\.?|inr|₹)?\\s*(?:₹|rs\\.?|inr)?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)",
    Pattern.CASE_INSENSITIVE,
  )
  private val UPI_NARRATION_PATTERN = Pattern.compile(
    "\\bupi/(?:dr|p2m|p2a|cr)/[0-9]{6,16}/([A-Za-z0-9 ._-]{2,40})",
    Pattern.CASE_INSENSITIVE,
  )
  private val BANK_NAME_PATTERN = Pattern.compile(
    "\\b(state bank of india|hdfc bank|icici bank|axis bank|kotak mahindra|bank of baroda|punjab national bank|canara bank|union bank|indusind bank|yes bank|idfc|federal bank|sbi card|hdfc card|icici card)\\b",
    Pattern.CASE_INSENSITIVE,
  )
  private val BUSINESS_HINT_PATTERN = Pattern.compile(
    "\\b(pvt|ltd|llp|limited|private|store|stores|mart|supermarket|market|cafe|coffee|restaurant|hotel|foods|bakery|sweets|kitchen|dhaba|pharmacy|medical|chemist|hospital|clinic|labs?|diagnostic|motors|fuels?|petrol|oil|gas|travels?|agency|traders?|enterprises?|services?|solutions?|telecom|broadband|fibernet|technologies|tech|digital|payments?|utilities|electricity|power|water|dairy|fresh|station|salon|spa|gym|fitness|cinema|theatres?|multiplex|books?|school|college|academy|institute|fashion|apparel|garments|jewellers|electronics|hardware|optical)\\b",
    Pattern.CASE_INSENSITIVE,
  )
  private val MERCHANT_VPA_PATTERN = Pattern.compile(
    "(?:paytmqr|paytm\\.s|bharatpe|razorpay|rzp\\.|cashfree|billdesk|pinelabs|gpay-\\d|pos\\.|merchant|store|mart|shop|q\\d{6,}|vyapar|okbiz|biz\\.|mpos|easypay|juspay|ccavenue|payu)",
    Pattern.CASE_INSENSITIVE,
  )

  private val DATE_DMY_MONTH = Pattern.compile(
    "\\b([0-3]?[0-9])[\\s-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[,\\s'-]*(20[2-3][0-9]|[2-3][0-9])(?:(?:[,\\s]+|\\s+at\\s+)([0-2]?[0-9]):([0-5][0-9])\\s*(am|pm)?)?",
    Pattern.CASE_INSENSITIVE,
  )
  private val DATE_MDY_MONTH = Pattern.compile(
    "\\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\s+([0-3]?[0-9])[,\\s'-]*(20[2-3][0-9]|[2-3][0-9])(?:(?:[,\\s]+|\\s+at\\s+)([0-2]?[0-9]):([0-5][0-9])\\s*(am|pm)?)?",
    Pattern.CASE_INSENSITIVE,
  )
  private val DATE_TIME_FIRST_DMY = Pattern.compile(
    "\\b([0-2]?[0-9]):([0-5][0-9])\\s*(am|pm)?[,\\s]+([0-3]?[0-9])[\\s-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[,\\s'-]*(20[2-3][0-9]|[2-3][0-9])",
    Pattern.CASE_INSENSITIVE,
  )
  private val DATE_NUM = Pattern.compile(
    "\\b([0-3]?[0-9])[/-]([0-1]?[0-9])[/-](20[2-3][0-9]|[2-3][0-9])(?:(?:[,\\s]+|\\s+at\\s+)([0-2]?[0-9]):([0-5][0-9])\\s*(am|pm)?)?",
    Pattern.CASE_INSENSITIVE,
  )

  private val MONTH_MAP = mapOf(
    "jan" to 0, "feb" to 1, "mar" to 2, "apr" to 3,
    "may" to 4, "jun" to 5, "jul" to 6, "aug" to 7,
    "sep" to 8, "sept" to 8, "oct" to 9, "nov" to 10, "dec" to 11,
  )

  private val NON_MERCHANT_WORDS = setOf(
    "you", "your", "me", "self", "bank", "account", "upi",
    "google pay", "g pay", "gpay", "bhim", "phonepe", "phone pe",
    "paytm", "amazon pay", "cred", "whatsapp", "whatsapp pay",
    "navi", "super.money", "fampay", "mobikwik", "freecharge",
    "completed", "successful", "success", "paid", "pay again", "send again",
    "amount", "status", "date", "details", "from", "to", "debited from",
    "sbi", "hdfc", "icici", "axis", "kotak", "receipt", "share",
    "paid on", "upi transaction id", "google transaction id", "powered by upi",
    "having issues", "split with friends", "send message", "note", "add a note",
    "adding a note", "view details", "transaction details", "transfer details",
    "repeat", "remind", "help", "support", "contact support", "need help",
    "credit card bill", "credited to", "message", "remark",
  )

  private fun parseAmountToPaise(raw: String): Long? {
    val cleaned = raw.replace(",", "").trim()
    val parts = cleaned.split(".")
    if (parts.size > 2) return null
    val whole = parts[0].toLongOrNull() ?: return null
    val frac = if (parts.size == 2) parts[1].padEnd(2, '0').take(2).toLongOrNull() ?: 0L else 0L
    val total = whole * 100L + frac
    return if (total > 0L && total < 100_000_000L) total else null
  }

  private fun isSafeBareAmount(raw: String): Long? {
    val cleaned = raw.replace(",", "").trim()
    val intPart = cleaned.substringBefore(".")
    if (intPart.length > 7) return null
    val intVal = intPart.toLongOrNull() ?: return null
    if (!cleaned.contains(".") && intVal in 2020L..2035L) return null
    return parseAmountToPaise(cleaned)
  }

  private fun isLikelyMerchant(raw: String): Boolean {
    val cleaned = raw.replace(Regex("\\s+"), " ").trim()
    if (cleaned.length < 2 || cleaned.length > 48) return false
    val lower = cleaned.lowercase(Locale.US)
    if (lower in NON_MERCHANT_WORDS) return false
    if (lower.startsWith("from ") || lower.startsWith("debited from") || lower.startsWith("paid from")) return false
    if (lower.startsWith("+91") || lower.startsWith("add ")) return false
    if (lower.contains("@") || lower.contains("transaction id") || lower.contains("utr")) return false
    if (BANK_NAME_PATTERN.matcher(lower).find()) return false
    if (cleaned.matches(Regex("^[0-9\\s:./+-]+$"))) return false
    return true
  }

  private fun detectSourceApp(fullText: String, upiId: String?): String {
    val lower = fullText.lowercase(Locale.US)
    val upi = upiId?.lowercase(Locale.US) ?: ""
    return when {
      lower.contains("phonepe") || lower.contains("phone pe") || lower.contains("phonepe transaction") -> "PhonePe"
      lower.contains("paytm") || upi.endsWith("@paytm") || upi.endsWith("@ptsbi") || upi.endsWith("@ptaxis") || upi.endsWith("@pthdfc") || upi.endsWith("@ptyes") -> "Paytm"
      lower.contains("amazon pay") || lower.contains("amazonpay") || upi.endsWith("@apl") || upi.endsWith("@rapl") || upi.endsWith("@yapl") -> "AmazonPay"
      lower.contains("cred club") || lower.contains("paid via cred") || lower.contains("cred pay") || Regex("\\bcred\\b").containsMatchIn(lower) && (lower.contains("bill") || lower.contains("coin") || lower.contains("card") || lower.contains("upi")) -> "CRED"
      lower.contains("whatsapp pay") || (lower.contains("whatsapp") && lower.contains("upi")) || upi.endsWith("@waaxis") || upi.endsWith("@wahdfcbank") || upi.endsWith("@waicici") || upi.endsWith("@wasbi") -> "WhatsApp"
      lower.contains("google pay") || lower.contains("g pay") || lower.contains("gpay") || lower.contains("google transaction id") || upi.endsWith("@okicici") || upi.endsWith("@okhdfcbank") || upi.endsWith("@okaxis") || upi.endsWith("@oksbi") -> "GPay"
      lower.contains("bhim") || lower.contains("npci") && !lower.contains("phonepe") && !lower.contains("paytm") || upi.endsWith("@upi") -> "BHIM"
      else -> "other"
    }
  }

  private fun detectPaymentStatus(fullText: String): String {
    val lower = fullText.lowercase(Locale.US)
    val isExplicitOutgoing = Regex("\\b(debited|withdrawn|you paid|upi/dr|spent)\\b").containsMatchIn(lower) &&
      !Regex("\\b(credited to your|received from|paid you|sent you|money received|payment received)\\b").containsMatchIn(lower)
    return when {
      Regex("\\b(payment failed|transaction failed|declined|failed|unsuccessful)\\b").containsMatchIn(lower) -> "failed"
      Regex("\\b(payment pending|transaction pending|processing|awaiting|in progress)\\b").containsMatchIn(lower) -> "pending"
      !isExplicitOutgoing && Regex("\\b(received from|credited to your|credited by|has been credited|is credited|you received|money received|payment received|paid you|sent you|deposited to|refund received|refund processed|upi/cr)\\b").containsMatchIn(lower) -> "received"
      Regex("\\b(completed|successful|paid successfully|money sent|debited|paid to|sent to|transferred)\\b").containsMatchIn(lower) -> "success"
      else -> "unknown"
    }
  }

  private fun normalizeAmountCandidate(raw: String): String {
    val spaced = raw
      .replace(Regex(",\\s+"), ",")
      .replace(Regex("\\s+\\."), ".")
      .trim()
    if (!spaced.any { it.isDigit() }) return spaced
    return spaced.map { ch ->
      when (ch) {
        'O', 'o' -> '0'
        'I', 'l' -> '1'
        else -> ch
      }
    }.joinToString("")
  }

  private fun extractAmountPaise(
    lines: List<String>,
    ocrLines: List<OcrLine>,
    fullText: String,
    isCropPass: Boolean = false,
  ): Pair<Long?, String> {
    val cleanFull = fullText
      .replace(Regex(",\\s+"), ",")
      .replace(Regex("\\s+\\."), ".")

    // 1. Explicit currency symbol (₹, Rs., INR) — skip cashback/reward lines
    for (line in lines) {
      if (Regex("\\b(cashback|reward|scratch|earned|coins|save up to)\\b", RegexOption.IGNORE_CASE).containsMatchIn(line)) {
        continue
      }
      val normalizedLine = line.replace(Regex(",\\s+"), ",").replace(Regex("\\s+\\."), ".")
      val cm = CURRENCY_LINE_PATTERN.matcher(normalizedLine)
      if (cm.find()) {
        val v = parseAmountToPaise(cm.group(1) ?: "")
        if (v != null) return v to "currency"
      }
    }

    // 2. Bounding-box height heuristic: pick tallest line that yields an amount
    if (ocrLines.isNotEmpty()) {
      val byHeight = ocrLines
        .filter { it.height >= if (isCropPass) 18 else 1 }
        .sortedByDescending { it.height }
      for (cand in byHeight) {
        val t = normalizeAmountCandidate(cand.text.trim())
        if (t.length == 1 && !t[0].isDigit()) continue
        if (SKIP_AMOUNT_LABEL_PATTERN.matcher(t).find() || t.contains(":") || t.contains("@")) continue
        val om = OCR_RUPEE_PREFIX_PATTERN.matcher(t)
        if (om.matches()) {
          val v = isSafeBareAmount(om.group(1) ?: "")
          if (v != null) return v to "tall_prefix"
        }
        val bm = BARE_NUMBER_PATTERN.matcher(t)
        if (bm.matches()) {
          val v = isSafeBareAmount(bm.group(1) ?: "")
          if (v != null) return v to "tall_bare"
        }
        val tailMatch = Pattern.compile("([0-9]{1,3}(?:,[0-9]{2,3})*(?:\\.[0-9]{1,2})?|[0-9]+(?:\\.[0-9]{1,2})?)\\s*$").matcher(t)
        if (tailMatch.find() && t.length <= 16) {
          val prefix = t.substring(0, tailMatch.start()).trim()
          if (prefix.length <= 4 && prefix.none { it.isDigit() }) {
            val v = isSafeBareAmount(tailMatch.group(1) ?: "")
            if (v != null) return v to "tall_tail"
          }
        }
      }
    }

    // 3. Line immediately after "Amount" / "Total" / "Paid" / "Sent"
    for (i in 0 until lines.size - 1) {
      if (AMOUNT_HEADER_PATTERN.matcher(lines[i]).matches()) {
        val next = normalizeAmountCandidate(lines[i + 1])
        val bm = BARE_NUMBER_PATTERN.matcher(next)
        val om = OCR_RUPEE_PREFIX_PATTERN.matcher(next)
        val raw = when {
          bm.matches() -> bm.group(1)
          om.matches() -> om.group(1)
          else -> null
        }
        val v = raw?.let { isSafeBareAmount(it) }
        if (v != null) return v to "after_header"
      }
    }

    // 4. Standalone OCR-prefix or bare number before date/transaction IDs
    val completedIdx = lines.indexOfFirst { COMPLETED_PATTERN.matcher(it).find() }
    val upper = if (completedIdx > 0) minOf(lines.size, completedIdx + 3) else lines.size
    for (i in 0 until upper) {
      val line = normalizeAmountCandidate(lines[i].trim())
      if (line.isEmpty() || SKIP_AMOUNT_LABEL_PATTERN.matcher(line).find() || line.contains(":") || line.contains("@")) continue
      val om = OCR_RUPEE_PREFIX_PATTERN.matcher(line)
      if (om.matches()) {
        val v = isSafeBareAmount(om.group(1) ?: "")
        if (v != null) return v to "near_completed_prefix"
      }
      val bm = BARE_NUMBER_PATTERN.matcher(line)
      if (bm.matches()) {
        val v = isSafeBareAmount(bm.group(1) ?: "")
        if (v != null) return v to "near_completed_bare"
      }
    }

    // 5. Inline "debited by 250.00" / "bill of 1,299"
    val dm = DEBIT_INLINE_AMOUNT_PATTERN.matcher(cleanFull)
    if (dm.find()) {
      val v = parseAmountToPaise(dm.group(1) ?: "")
      if (v != null) return v to "debit_inline"
    }
    return null to "none"
  }

  /**
   * Used by secondary downscaled/cropped/high-contrast OCR passes in MainActivity
   * when Pass 1 misses oversized stylized ₹ numerals.
   */
  fun extractAmountFromOcrPass(
    rawText: String,
    ocrLines: List<OcrLine>,
    isCropPass: Boolean,
  ): Pair<Long?, String> {
    val lines = if (ocrLines.isNotEmpty()) {
      ocrLines.sortedBy { it.top }.map { it.text.trim() }.filter { it.isNotEmpty() }
    } else {
      rawText.split(Regex("\\r?\\n")).map { it.trim() }.filter { it.isNotEmpty() }
    }
    val fullText = lines.joinToString(" ").replace(Regex("\\s+"), " ").trim()
    return extractAmountPaise(lines, ocrLines, fullText, isCropPass = isCropPass)
  }

  private fun extractMerchant(lines: List<String>, fullText: String): String? {
    // 1. Header-on-own-line ("Paid to", "Banking name", "Transferred to", "Money sent to")
    for (i in 0 until lines.size - 1) {
      if (PAID_TO_HEADER_PATTERN.matcher(lines[i]).matches()) {
        val candidate = lines[i + 1].trim().replaceFirst(Regex("^vpa\\s+", RegexOption.IGNORE_CASE), "")
        if (isLikelyMerchant(candidate)) return candidate
      }
    }
    // 2. Per-line inline ("Rahul paid you", "Paid to: XYZ", "To: XYZ", "Banking name: XYZ", "You paid XYZ")
    for (line in lines) {
      val pm = PAID_YOU_INLINE_PATTERN.matcher(line)
      if (pm.find()) {
        val cleaned = (pm.group(1) ?: "").trim().trimEnd('-', '/', '.', ':')
        if (isLikelyMerchant(cleaned)) return cleaned
      }
      val im = PAID_TO_INLINE_PATTERN.matcher(line)
      if (im.find()) {
        val cleaned = (im.group(1) ?: "").trim().trimEnd('-', '/', '.', ':')
        if (isLikelyMerchant(cleaned)) return cleaned
      }
    }
    // 3. Line immediately above UPI ID or masked phone number (PhonePe / Paytm / GPay)
    for (i in 1 until lines.size) {
      val cur = lines[i].trim()
      if (UPI_ID_PATTERN.matcher(cur).find() || cur.startsWith("+91")) {
        val prev = lines[i - 1].trim()
        if (isLikelyMerchant(prev)) return prev
      }
    }
    // 4. Bank narration: UPI/DR/123456/MERCHANT
    val um = UPI_NARRATION_PATTERN.matcher(fullText)
    if (um.find()) {
      val cleaned = (um.group(1) ?: "").trim()
      if (isLikelyMerchant(cleaned)) return cleaned
    }
    return null
  }

  private fun extractNote(lines: List<String>): String? {
    for (line in lines) {
      val m = NOTE_INLINE_PATTERN.matcher(line)
      if (m.find()) {
        val cleaned = (m.group(1) ?: "").trim()
        if (cleaned.length in 2..48 && cleaned.lowercase(Locale.US) !in NON_MERCHANT_WORDS) {
          return cleaned
        }
      }
    }
    for (i in 0 until lines.size - 1) {
      if (NOTE_HEADER_PATTERN.matcher(lines[i]).matches()) {
        val next = lines[i + 1].trim()
        if (next.length in 2..48 && next.lowercase(Locale.US) !in NON_MERCHANT_WORDS && !UPI_ID_PATTERN.matcher(next).find()) {
          return next
        }
      }
    }
    return null
  }

  private fun extractUpiId(fullText: String): String? {
    val m = UPI_ID_PATTERN.matcher(fullText)
    return if (m.find()) m.group(1) else null
  }

  private fun extractReference(lines: List<String>, fullText: String): String? {
    val im = REF_INLINE_PATTERN.matcher(fullText)
    if (im.find()) {
      val raw = (im.group(1) ?: "").replace(" ", "").trim()
      if (raw.length in 9..28 && raw.any { it.isDigit() }) {
        return raw
      }
    }
    for (i in lines.indices) {
      if (REF_HEADER_PATTERN.matcher(lines[i]).find()) {
        for (offset in 1..2) {
          if (i + offset >= lines.size) break
          val candidate = lines[i + offset]
          val nm = REF_VALUE_PATTERN.matcher(candidate)
          if (nm.find()) {
            val cleaned = (nm.group(1) ?: "").replace(" ", "")
            if (cleaned.length >= 10) return cleaned
          }
        }
      }
    }
    return null
  }

  private fun normalizeYear(raw: Int): Int = if (raw < 100) 2000 + raw else raw

  private fun buildIsoDate(yearRaw: Int, monthZero: Int, day: Int, hourRaw: Int?, min: Int?, ampm: String?): String? {
    val year = normalizeYear(yearRaw)
    if (monthZero !in 0..11 || day !in 1..31 || year !in 2020..2035) return null
    val cal = Calendar.getInstance()
    cal.set(Calendar.YEAR, year)
    cal.set(Calendar.MONTH, monthZero)
    cal.set(Calendar.DAY_OF_MONTH, day)
    if (hourRaw != null && min != null) {
      var h = hourRaw
      val ap = ampm?.lowercase(Locale.US)
      if (ap == "pm" && h < 12) h += 12
      if (ap == "am" && h == 12) h = 0
      cal.set(Calendar.HOUR_OF_DAY, h.coerceIn(0, 23))
      cal.set(Calendar.MINUTE, min.coerceIn(0, 59))
      cal.set(Calendar.SECOND, 0)
    } else {
      cal.set(Calendar.HOUR_OF_DAY, 12)
      cal.set(Calendar.MINUTE, 0)
      cal.set(Calendar.SECOND, 0)
    }
    val sdf = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
    sdf.timeZone = TimeZone.getTimeZone("UTC")
    return sdf.format(cal.time)
  }

  private fun extractDateIso(fullText: String): String? {
    DATE_TIME_FIRST_DMY.matcher(fullText).let { m ->
      if (m.find()) {
        val hr = m.group(1)?.toIntOrNull()
        val mn = m.group(2)?.toIntOrNull()
        val ap = m.group(3)
        val day = m.group(4)?.toIntOrNull() ?: return null
        val mon = MONTH_MAP[m.group(5)?.lowercase(Locale.US)] ?: return null
        val year = m.group(6)?.toIntOrNull() ?: return null
        return buildIsoDate(year, mon, day, hr, mn, ap)
      }
    }
    DATE_DMY_MONTH.matcher(fullText).let { m ->
      if (m.find()) {
        val day = m.group(1)?.toIntOrNull() ?: return null
        val mon = MONTH_MAP[m.group(2)?.lowercase(Locale.US)] ?: return null
        val year = m.group(3)?.toIntOrNull() ?: return null
        return buildIsoDate(year, mon, day, m.group(4)?.toIntOrNull(), m.group(5)?.toIntOrNull(), m.group(6))
      }
    }
    DATE_MDY_MONTH.matcher(fullText).let { m ->
      if (m.find()) {
        val mon = MONTH_MAP[m.group(1)?.lowercase(Locale.US)] ?: return null
        val day = m.group(2)?.toIntOrNull() ?: return null
        val year = m.group(3)?.toIntOrNull() ?: return null
        return buildIsoDate(year, mon, day, m.group(4)?.toIntOrNull(), m.group(5)?.toIntOrNull(), m.group(6))
      }
    }
    DATE_NUM.matcher(fullText).let { m ->
      if (m.find()) {
        val day = m.group(1)?.toIntOrNull() ?: return null
        val mon = (m.group(2)?.toIntOrNull() ?: return null) - 1
        val year = m.group(3)?.toIntOrNull() ?: return null
        return buildIsoDate(year, mon, day, m.group(4)?.toIntOrNull(), m.group(5)?.toIntOrNull(), m.group(6))
      }
    }
    return null
  }

  private fun inferCategory(merchant: String?, note: String?, fullText: String): String? {
    val hay = "${merchant ?: ""} ${note ?: ""} $fullText".lowercase(Locale.US)
    return when {
      Regex("\\b(zomato|swiggy|eatsure|restaurant|cafe|coffee|starbucks|chai|tea|lunch|dinner|breakfast|biryani|pizza|domino|burger|mcdonald|kfc|subway|bakery|sweet|haldiram|bikanervala|hotel|dine|food|spice|kitchen|dhaba|canteen|mess|snacks)\\b").containsMatchIn(hay) -> "cat-food"
      Regex("\\b(bigbasket|blinkit|zepto|instamart|dmart|reliance\\s*smart|more\\s*retail|spencer|grocery|groceries|supermarket|kirana|mart|fresh|vegetable|fruits?|dairy|milk|amul|mother\\s*dairy)\\b").containsMatchIn(hay) -> "cat-groceries"
      Regex("\\b(uber|ola|rapido|namma\\s*yatri|cab|auto|taxi|metro|irctc|train|indigo|air\\s*india|vistara|akasa|flight|redbus|bus|petrol|diesel|fuel|hpcl|bpcl|indianoil|indian\\s*oil|shell|fastag|parking|toll)\\b").containsMatchIn(hay) -> "cat-travel"
      Regex("\\b(apollo|pharmacy|medplus|medical|chemist|hospital|clinic|doctor|1mg|pharmeasy|netmeds|diagnostic|medicine|tablet|health|lab|dentist|cult\\.fit|gym|fitness)\\b").containsMatchIn(hay) -> "cat-health"
      Regex("\\b(electricity|bescom|tata\\s*power|adani\\s*power|mseb|recharge|jio|airtel|vodafone|bsnl|broadband|act\\s*fibernet|wifi|water|gas|indane|bharatgas|hp\\s*gas|bill|dth|tataplay|postpaid|prepaid|credit\\s*card\\s*bill|card\\s*bill|cred)\\b").containsMatchIn(hay) -> "cat-bills"
      Regex("\\b(rent|maintenance|society|househelp|maid|cook|plumber|electrician|urban\\s*company|furniture|ikea|hardware)\\b").containsMatchIn(hay) -> "cat-household"
      Regex("\\b(amazon|flipkart|myntra|meesho|ajio|nykaa|zudio|westside|reliance\\s*trends|decathlon|croma|vijay\\s*sales|store|shop|mall|clothes|shoes)\\b").containsMatchIn(hay) -> "cat-shopping"
      Regex("\\b(bookmyshow|district|pvr|inox|cinepolis|cinema|movie|concert|netflix|spotify|hotstar|jiohotstar|prime\\s*video|youtube\\s*premium|apple\\s*music|game|gaming|steam)\\b").containsMatchIn(hay) -> "cat-entertainment"
      Regex("\\b(school|college|tuition|course|udemy|coursera|books?|stationery|exam|fee|fees|education)\\b").containsMatchIn(hay) -> "cat-education"
      Regex("\\b(gift|birthday|flowers?|ferns\\s*n\\s*petals|fnp|cakes?)\\b").containsMatchIn(hay) -> "cat-gifts"
      else -> null
    }
  }

  fun maskShape(input: String): String = buildString {
    input.take(28).forEach { ch ->
      append(
        when {
          ch.isDigit() -> 'd'
          ch.isUpperCase() -> 'A'
          ch.isLowerCase() -> 'a'
          else -> ch
        },
      )
    }
  }

  fun parse(rawText: String, fromOcr: Boolean, ocrLines: List<OcrLine> = emptyList()): ParsedReceipt {
    val lines = if (ocrLines.isNotEmpty()) {
      ocrLines.sortedBy { it.top }.map { it.text.trim() }.filter { it.isNotEmpty() }
    } else {
      rawText.split(Regex("\\r?\\n")).map { it.trim() }.filter { it.isNotEmpty() }
    }
    val fullText = lines.joinToString(" ").replace(Regex("\\s+"), " ").trim()

    val upiId = extractUpiId(fullText)
    val sourceApp = detectSourceApp(fullText, upiId)
    val (amountPaise, amountRule) = extractAmountPaise(lines, ocrLines, fullText)
    val merchant = extractMerchant(lines, fullText)
    val extractedNote = extractNote(lines)
    val ref = extractReference(lines, fullText)
    val dateIso = extractDateIso(fullText)
    val catId = inferCategory(merchant, extractedNote, fullText)
    val paymentStatus = detectPaymentStatus(fullText)
    val hasBusinessWord = merchant != null && BUSINESS_HINT_PATTERN.matcher(merchant).find()
    val hasMerchantVpa = upiId != null && MERCHANT_VPA_PATTERN.matcher(upiId).find()
    val isLikelyPerson = merchant != null && catId == null && !hasBusinessWord && !hasMerchantVpa
    val purpose = extractedNote ?: if (merchant != null && !isLikelyPerson) merchant else null

    return ParsedReceipt(
      amountPaise = amountPaise,
      sourceApp = sourceApp,
      merchant = merchant,
      isLikelyPerson = isLikelyPerson,
      upiId = upiId,
      externalReference = ref,
      transactionAtIso = dateIso,
      suggestedCategoryId = catId,
      purpose = purpose,
      fromOcr = fromOcr,
      lineCount = lines.size,
      amountRule = amountRule,
      extractedNote = extractedNote,
      paymentStatus = paymentStatus,
    )
  }
}
