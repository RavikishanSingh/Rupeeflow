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
  val direction: String = "expense", // "expense" | "income"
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
      "\\b(otp|one[ -]?time password|verification code|cvv|login code|signin code|cashback|scratch card|coupon|voucher|reward|rewards|you won|you earned|collect request|has requested|requested rs|requested ₹|payment failed|transaction failed|declined|expired|insufficient|mandate created|autopay scheduled|bill due|minimum due|credit limit|pre-approved)\\b",
      Pattern.CASE_INSENSITIVE,
    ),
  )

  private val EXPLICIT_OUTGOING_PATTERN = Pattern.compile(
    "\\b(debited|withdrawn|you paid|upi/dr|spent|charged)\\b",
    Pattern.CASE_INSENSITIVE,
  )

  private val STRONG_CREDIT_PATTERN = Pattern.compile(
    "\\b(credited to your|has been credited to your|is credited to your|received\\s+from|paid\\s+you|sent\\s+you|money\\s+received|payment\\s+received|upi/cr|deposited\\s+to\\s+your|transferred\\s+to\\s+your|sent\\s+to\\s+your|refund\\s+(?:credited|received))\\b",
    Pattern.CASE_INSENSITIVE,
  )

  private val CREDIT_PATTERNS = listOf(
    STRONG_CREDIT_PATTERN,
    Pattern.compile(
      "\\b(credited|has been credited|is credited|received\\s+(?:₹|rs\\.?|inr)|(?:₹|rs\\.?|inr|[0-9,.]+)\\s+received|you (?:got|received)|deposited|cr\\.)\\b",
      Pattern.CASE_INSENSITIVE,
    ),
  )

  private val DEBIT_PATTERNS = listOf(
    Pattern.compile(
      "\\b(paid|you paid|sent|debited|debit|withdrawn|payment of|payment successful|transferred|spent|purchased|txn of|transaction of|upi/dr|dr\\.|charged)\\b",
      Pattern.CASE_INSENSITIVE,
    ),
  )

  // Matches ₹1,500.50 | Rs.500 | Rs 500 | INR 500 | INR500 | "debited by 50.00" | "credited by 500.00"
  private val CURRENCY_AMOUNT_PATTERN = Pattern.compile(
    "(?:₹|rs\\.?|inr)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)",
    Pattern.CASE_INSENSITIVE,
  )
  private val DEBITED_BARE_AMOUNT_PATTERN = Pattern.compile(
    "\\b(?:debited|paid|sent|credited|received|deposited)\\s+(?:by|for|of|with)\\s+(?:₹|rs\\.?|inr)?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)",
    Pattern.CASE_INSENSITIVE,
  )

  private val SENDER_PATTERNS = listOf(
    // GPay / PhonePe / Paytm: "Rahul paid you ₹500" / "Aarav sent you Rs.250"
    Pattern.compile(
      "^\\s*([A-Za-z][A-Za-z0-9 &.'_-]{1,42}?)\\s+(?:paid|sent)\\s+you\\b",
      Pattern.CASE_INSENSITIVE,
    ),
    Pattern.compile(
      "\\b([A-Za-z][A-Za-z0-9 &.'_-]{1,42}?)\\s+(?:paid|sent)\\s+you\\b",
      Pattern.CASE_INSENSITIVE,
    ),
    // SBI credit SMS: "credited by 500.00 ... trf from RAHUL SHARMA Refno ..."
    Pattern.compile(
      "\\btrf\\s+from\\s+([A-Za-z0-9 &.'@_-]{2,48}?)(?:\\s+(?:refno|ref|utr|upi|on|if not)|[.,;\\n]|$)",
      Pattern.CASE_INSENSITIVE,
    ),
    // "Received ₹500 from Aarav", "Credited from VPA xyz@upi", "transferred to your account from Kabir"
    Pattern.compile(
      "\\b(?:received|credited|deposited|transferred)\\b[^\\n.;]{0,55}?\\bfrom\\s+(?:vpa\\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\\s+(?:via|using|on|ref|utr|upi|info|into|to|not you|if not|call|avl)|[.,;\\n]|$)",
      Pattern.CASE_INSENSITIVE,
    ),
    Pattern.compile(
      "\\bfrom\\s+(?:vpa\\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\\s+(?:via|using|on|ref|utr|upi|into|to|info|not you|if not|avl)|[.,;\\n]|$)",
      Pattern.CASE_INSENSITIVE,
    ),
    // ICICI / Axis credit UPI narration: "UPI/CR/123456/NAME/"
    Pattern.compile(
      "\\bupi/cr/[0-9]{6,16}/([A-Za-z0-9 ._-]{2,40})",
      Pattern.CASE_INSENSITIVE,
    ),
  )

  private val MERCHANT_PATTERNS = listOf(
    // SBI UPI SMS: "trf to RAHUL SHARMA Refno ..."
    Pattern.compile(
      "\\b(?:trf\\s+to|credited\\s+to)\\s+(?:vpa\\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\\s+(?:refno|ref|utr|upi|on|if not)|[.,;\\n]|$)",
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
    "\\b(?:upi\\s*ref(?:\\s*no)?\\.?|refno|utr|ref(?:\\s*no)?\\.?|rrn|upi/(?:dr|cr|p2m|p2a)/)\\s*[:# -]?\\s*([0-9]{10,16})\\b",
    Pattern.CASE_INSENSITIVE,
  )

  private val APP_PREFIX_STRIP = Regex(
    "^(?:google\\s+pay|gpay|g\\s+pay|bhim|phonepe|phone\\s+pe|paytm|amazon\\s+pay|whatsapp(?:\\s+pay)?|cred)\\s*[:\\-•]?\\s*",
    RegexOption.IGNORE_CASE,
  )

  private val INVALID_MERCHANTS = setOf(
    "you",
    "your",
    "your account",
    "your a/c",
    "account",
    "bank",
    "upi",
    "self",
    "a/c",
    "ac",
    "merchant",
    "wallet",
    "google pay",
    "gpay",
    "bhim",
    "phonepe",
    "paytm",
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
      return ParseOutcome(null, "ignored_promo_or_otp")
    }

    val isExplicitOutgoing = EXPLICIT_OUTGOING_PATTERN.matcher(combined).find() &&
      !STRONG_CREDIT_PATTERN.matcher(combined).find()
    val isCredit = !isExplicitOutgoing && CREDIT_PATTERNS.any { it.matcher(combined).find() }
    val isDebit = !isCredit && DEBIT_PATTERNS.any { it.matcher(combined).find() }

    if (!isCredit && !isDebit) {
      return ParseOutcome(null, "not_a_payment")
    }

    val direction = if (isCredit) "income" else "expense"

    val amtMatcher = CURRENCY_AMOUNT_PATTERN.matcher(combined)
    val bareMatcher = DEBITED_BARE_AMOUNT_PATTERN.matcher(combined)
    val rawAmount = when {
      amtMatcher.find() -> amtMatcher.group(1)
      bareMatcher.find() -> bareMatcher.group(1)
      else -> null
    } ?: return ParseOutcome(null, "no_amount")

    val amountPaise = parseAmountToPaise(rawAmount) ?: return ParseOutcome(null, "bad_amount")

    val sourceApp = inferSourceFromText(combined, mapped)

    val patterns = if (isCredit) SENDER_PATTERNS else MERCHANT_PATTERNS
    val searchSlices = listOf(title.trim(), text.trim(), combined).filter { it.isNotEmpty() }
    var merchant: String? = null
    outer@ for (slice in searchSlices) {
      for (p in patterns) {
        val m = p.matcher(slice)
        if (m.find()) {
          val candidate = (m.group(1) ?: "")
            .replace(Regex("\\s+"), " ")
            .replace(APP_PREFIX_STRIP, "")
            .trim()
            .trimEnd('-', '/', '.')
          val low = candidate.lowercase(Locale.US)
          if (
            candidate.length >= 2 &&
            low !in INVALID_MERCHANTS &&
            !low.startsWith("your ") &&
            !low.contains("a/c") &&
            !low.contains("account")
          ) {
            merchant = candidate
            break@outer
          }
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
      val dirTag = if (isCredit) "cr" else "dr"
      "$dirTag:amt:$amountPaise:m:$normMerchant:b:$bucket"
    }
    val fingerprint = "rf_${sha256Short(rawKey)}"

    return ParseOutcome(
      parsed = ParsedPayment(
        sourceApp = sourceApp,
        amountPaise = amountPaise,
        merchant = merchant,
        externalReference = externalRef,
        fingerprint = fingerprint,
        direction = direction,
      ),
      reason = if (isCredit) "matched_received" else "matched",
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
