package com.rupeeflow.app

import java.security.MessageDigest
import java.util.Locale
import java.util.regex.Pattern

data class ParsedPayment(
  val sourceApp: String,
  val amountPaise: Long,
  val merchant: String?,
  val externalReference: String?,
  val fingerprint: String,
)

data class ParseOutcome(
  val parsed: ParsedPayment?,
  val reason: String,
)

object PaymentNotificationParser {
  private const val GPAY_PACKAGE = "com.google.android.apps.nbu.paisa.user"
  private const val BHIM_PACKAGE = "in.org.npci.upiapp"
  private const val PHONEPE_PACKAGE = "com.phonepe.app"
  private const val PAYTM_PACKAGE = "net.one97.paytm"
  private const val AMAZON_PAY_PACKAGE = "in.amazon.mShop.android.shopping"

  private val IGNORE_PATTERNS = listOf(
    Pattern.compile(
      "\\b(otp|one[ -]?time password|verification code|cvv|login code|signin code|cashback|scratch card|coupon|voucher|collect request|has requested|requested rs|requested ₹|payment failed|transaction failed|declined|expired|insufficient|mandate created|autopay scheduled|bill due|minimum due)\\b",
      Pattern.CASE_INSENSITIVE,
    ),
    Pattern.compile(
      "\\b(credited|has been credited|is credited|received\\s+(?:₹|rs\\.?|inr)|you (?:got|won|earned|received)|deposited)\\b",
      Pattern.CASE_INSENSITIVE,
    ),
  )

  private val DEBIT_PATTERNS = listOf(
    Pattern.compile(
      "\\b(paid|you paid|sent|debited|debit|withdrawn|payment of|payment successful|transferred|spent|purchased|txn of|transaction of|upi/dr|dr\\.|charged)\\b",
      Pattern.CASE_INSENSITIVE,
    ),
  )

  // Matches ₹1,500.50 | Rs.500 | Rs 500 | INR 500 | INR500 | "debited by 50.00" | "debited for 50"
  private val CURRENCY_AMOUNT_PATTERN = Pattern.compile(
    "(?:₹|rs\\.?|inr)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)",
    Pattern.CASE_INSENSITIVE,
  )
  private val DEBITED_BARE_AMOUNT_PATTERN = Pattern.compile(
    "\\b(?:debited|paid|sent)\\s+(?:by|for|of|with)\\s+(?:₹|rs\\.?|inr)?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)",
    Pattern.CASE_INSENSITIVE,
  )

  private val MERCHANT_PATTERNS = listOf(
    // SBI UPI SMS: "trf to RAHUL SHARMA Refno ..."
    Pattern.compile(
      "\\btrf\\s+to\\s+([A-Za-z0-9 &.'@_-]{2,48}?)(?:\\s+(?:refno|ref|utr|upi|on|if not)|[.,;\\n]|$)",
      Pattern.CASE_INSENSITIVE,
    ),
    // HDFC / ICICI / Axis / Kotak / GPay: "paid Rs.500 to XYZ", "sent ₹500 to XYZ", "to VPA xyz@upi"
    Pattern.compile(
      "\\b(?:paid|sent|transferred)\\s+(?:(?:₹|rs\\.?|inr)?\\s*[0-9,.]+\\s+)?(?:from\\s+[A-Za-z0-9 *xX-]+\\s+)?to\\s+(?:vpa\\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\\s+(?:via|using|on|ref|utr|upi|from|info|not you|if not|call|avl)|[.,;\\n]|$)",
      Pattern.CASE_INSENSITIVE,
    ),
    Pattern.compile(
      "\\b(?:to|towards)\\s+(?:vpa\\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\\s+(?:via|using|on|ref|utr|upi|from|info|is successful|not you|if not|avl)|[.,;\\n]|$)",
      Pattern.CASE_INSENSITIVE,
    ),
    Pattern.compile(
      "\\bat\\s+([A-Za-z0-9 &.'()_-]{2,48}?)(?:\\s+(?:via|using|on|ref|utr|upi|from|avl|not you)|[.,;\\n]|$)",
      Pattern.CASE_INSENSITIVE,
    ),
    // ICICI / Axis UPI narration: "Info: UPI/123456/MerchantName" or "UPI/DR/123456/NAME/"
    Pattern.compile(
      "\\bupi/(?:dr|p2m|p2a)/[0-9]{6,16}/([A-Za-z0-9 ._-]{2,40})",
      Pattern.CASE_INSENSITIVE,
    ),
  )

  private val UPI_REF_PATTERN = Pattern.compile(
    "\\b(?:upi\\s*ref(?:\\s*no)?\\.?|refno|utr|ref(?:\\s*no)?\\.?|rrn|upi/(?:dr|p2m|p2a)/)\\s*[:# -]?\\s*([0-9]{10,16})\\b",
    Pattern.CASE_INSENSITIVE,
  )

  private val INVALID_MERCHANTS = setOf(
    "you",
    "your",
    "account",
    "bank",
    "upi",
    "self",
    "a/c",
    "ac",
    "merchant",
    "wallet",
  )

  fun mapPackageToSource(packageName: String): String? {
    return when (packageName.lowercase(Locale.US)) {
      GPAY_PACKAGE -> "GPay"
      BHIM_PACKAGE -> "BHIM"
      PHONEPE_PACKAGE -> "other"
      PAYTM_PACKAGE -> "other"
      AMAZON_PAY_PACKAGE -> "other"
      else -> null
    }
  }

  private fun inferSourceFromText(combined: String, mapped: String?): String {
    if (mapped != null) return mapped
    val lower = combined.lowercase(Locale.US)
    return when {
      lower.contains("gpay") || lower.contains("google pay") -> "GPay"
      lower.contains("bhim") -> "BHIM"
      else -> "other"
    }
  }

  private fun parseAmountToPaise(raw: String): Long? {
    val cleaned = raw.replace(",", "").trim()
    val parts = cleaned.split(".")
    if (parts.size > 2) return null
    val whole = parts[0].toLongOrNull() ?: return null
    val frac = if (parts.size == 2) parts[1].padEnd(2, '0').take(2).toLongOrNull() ?: 0L else 0L
    val total = whole * 100L + frac
    return if (total > 0L) total else null
  }

  private fun sha256Short(input: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
    return digest.take(12).joinToString("") { "%02x".format(it) }
  }

  fun parseWithReason(
    packageName: String,
    title: String,
    text: String,
    eventAtMs: Long,
    allowOtherApps: Boolean = false,
  ): ParseOutcome {
    val mapped = mapPackageToSource(packageName)
    if (mapped == null && !allowOtherApps) {
      return ParseOutcome(null, "ignored_package")
    }

    val combined = "$title $text".replace(Regex("\\s+"), " ").trim()
    if (combined.isEmpty()) {
      return ParseOutcome(null, "empty_text")
    }

    if (IGNORE_PATTERNS.any { it.matcher(combined).find() }) {
      return ParseOutcome(null, "ignored_credit_or_promo")
    }

    if (DEBIT_PATTERNS.none { it.matcher(combined).find() }) {
      return ParseOutcome(null, "not_a_debit")
    }

    val amtMatcher = CURRENCY_AMOUNT_PATTERN.matcher(combined)
    val bareMatcher = DEBITED_BARE_AMOUNT_PATTERN.matcher(combined)
    val rawAmount = when {
      amtMatcher.find() -> amtMatcher.group(1)
      bareMatcher.find() -> bareMatcher.group(1)
      else -> null
    } ?: return ParseOutcome(null, "no_amount")

    val amountPaise = parseAmountToPaise(rawAmount) ?: return ParseOutcome(null, "bad_amount")

    val sourceApp = inferSourceFromText(combined, mapped)

    var merchant: String? = null
    for (p in MERCHANT_PATTERNS) {
      val m = p.matcher(combined)
      if (m.find()) {
        val candidate = (m.group(1) ?: "").replace(Regex("\\s+"), " ").trim().trimEnd('-', '/', '.')
        if (candidate.length >= 2 && candidate.lowercase(Locale.US) !in INVALID_MERCHANTS) {
          merchant = candidate
          break
        }
      }
    }

    val refMatcher = UPI_REF_PATTERN.matcher(combined)
    val externalRef = if (refMatcher.find()) refMatcher.group(1) else null

    val bucket = eventAtMs / 120_000L
    val normMerchant = (merchant ?: "").lowercase(Locale.US).trim()
    // Dedup across GPay app alert + bank SMS if both carry the exact same UPI ref number!
    val rawKey = if (externalRef != null) {
      "ref:$externalRef"
    } else {
      "amt:$amountPaise:m:$normMerchant:b:$bucket"
    }
    val fingerprint = "rf_${sha256Short(rawKey)}"

    return ParseOutcome(
      parsed = ParsedPayment(
        sourceApp = sourceApp,
        amountPaise = amountPaise,
        merchant = merchant,
        externalReference = externalRef,
        fingerprint = fingerprint,
      ),
      reason = "matched",
    )
  }

  fun parse(
    packageName: String,
    title: String,
    text: String,
    eventAtMs: Long,
    allowOtherApps: Boolean = false,
  ): ParsedPayment? = parseWithReason(packageName, title, text, eventAtMs, allowOtherApps).parsed
}
