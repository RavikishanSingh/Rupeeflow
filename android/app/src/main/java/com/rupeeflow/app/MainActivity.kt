package com.rupeeflow.app

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.ImageDecoder
import android.graphics.Paint
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.util.Log
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

class MainActivity : ReactActivity() {

  companion object {
    const val REQ_PICK_RECEIPT = 4901
  }

  override fun getMainComponentName(): String = "RupeeFlow"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    DefaultReactActivityDelegate(this, mainComponentName)

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    NotificationChannels.ensureCreated(this)
    handleIncomingIntent(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    handleIncomingIntent(intent)
  }

  @Suppress("DEPRECATION")
  fun openReceiptPicker() {
    runOnUiThread {
      val pickerIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        Intent(MediaStore.ACTION_PICK_IMAGES).apply {
          type = "image/*"
        }
      } else {
        Intent(Intent.ACTION_GET_CONTENT).apply {
          type = "image/*"
          addCategory(Intent.CATEGORY_OPENABLE)
        }
      }
      startActivityForResult(pickerIntent, REQ_PICK_RECEIPT)
    }
  }

  @Deprecated("Deprecated in Java")
  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    if (requestCode == REQ_PICK_RECEIPT && resultCode == Activity.RESULT_OK) {
      val uri = data?.data ?: return
      processSharedReceiptImage(uri)
    }
  }

  private fun handleIncomingIntent(intent: Intent?) {
    if (intent == null) return

    if (intent.action == Intent.ACTION_SEND) {
      val mime = intent.type ?: ""
      if (mime.startsWith("text/")) {
        val sharedText = listOfNotNull(
          intent.getStringExtra(Intent.EXTRA_SUBJECT),
          intent.getStringExtra(Intent.EXTRA_TEXT),
        ).joinToString("\n").trim()
        intent.action = Intent.ACTION_MAIN
        if (sharedText.isNotEmpty()) {
          val parsed = ReceiptTextParser.parse(sharedText, fromOcr = false)
          logParsedSummary(parsed)
          RupeeFlowNativeModule.setPendingSharedReceipt(parsed)
        }
        return
      }

      if (mime.startsWith("image/")) {
        val uri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
        } else {
          @Suppress("DEPRECATION")
          intent.getParcelableExtra(Intent.EXTRA_STREAM)
        }
        intent.action = Intent.ACTION_MAIN
        if (uri != null) {
          processSharedReceiptImage(uri)
        }
        return
      }
    }

    val type = intent.getStringExtra(RupeeFlowNativeModule.EXTRA_ACTION_TYPE) ?: return
    val id = intent.getStringExtra(RupeeFlowNativeModule.EXTRA_ACTION_ID) ?: return
    intent.removeExtra(RupeeFlowNativeModule.EXTRA_ACTION_TYPE)
    intent.removeExtra(RupeeFlowNativeModule.EXTRA_ACTION_ID)
    RupeeFlowNativeModule.setPendingAction(type, id)
  }

  private fun logParsedSummary(
    p: ParsedReceipt,
    ocrLines: List<OcrLine> = emptyList(),
    extra: String = "",
  ) {
    // Strictly boolean/shape metadata — zero personal names, amounts, IDs, or raw text logged
    val sortedShapes = ocrLines
      .sortedBy { it.top }
      .take(24)
      .joinToString(" | ") { "y=${it.top} h=${it.height}:'${ReceiptTextParser.maskShape(it.text)}'" }
    Log.i(
      "RupeeFlowShare",
      "parsed ocr=${p.fromOcr} app=${p.sourceApp} lines=${p.lineCount} " +
        "amt=${p.amountPaise != null}(${p.amountRule}) merch=${p.merchant != null} person=${p.isLikelyPerson} " +
        "upi=${p.upiId != null} ref=${p.externalReference != null} date=${p.transactionAtIso != null} cat=${p.suggestedCategoryId != null} " +
        "note=${p.extractedNote != null} status=${p.paymentStatus} " +
        "$extra all=[$sortedShapes]",
    )
  }

  private fun extractOcrLines(result: Text): List<OcrLine> {
    val ocrLines = mutableListOf<OcrLine>()
    for (block in result.textBlocks) {
      for (line in block.lines) {
        val box = line.boundingBox
        ocrLines.add(
          OcrLine(
            text = line.text,
            height = box?.height() ?: 0,
            top = box?.top ?: 0,
          ),
        )
      }
    }
    return ocrLines
  }

  private fun decodeSharedBitmap(uri: Uri): Bitmap? = runCatching {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      val src = ImageDecoder.createSource(contentResolver, uri)
      ImageDecoder.decodeBitmap(src) { decoder, _, _ ->
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        decoder.isMutableRequired = false
      }
    } else {
      contentResolver.openInputStream(uri)?.use { stream ->
        BitmapFactory.decodeStream(stream)
      }
    }
  }.getOrNull()

  private fun sampleAverageLuma(bmp: Bitmap, startRatio: Float, endRatio: Float): Int {
    val y0 = (bmp.height * startRatio).toInt().coerceIn(0, bmp.height - 1)
    val y1 = (bmp.height * endRatio).toInt().coerceIn(y0 + 1, bmp.height)
    val xStep = maxOf(1, bmp.width / 16)
    val yStep = maxOf(1, (y1 - y0) / 16)
    var sum = 0L
    var count = 0L
    var y = y0
    while (y < y1) {
      var x = 0
      while (x < bmp.width) {
        val c = bmp.getPixel(x, y)
        sum += (Color.red(c) * 299L + Color.green(c) * 587L + Color.blue(c) * 114L) / 1000L
        count++
        x += xStep
      }
      y += yStep
    }
    return if (count > 0L) (sum / count).toInt() else 255
  }

  private fun buildPassBitmap(
    src: Bitmap,
    topRatio: Float,
    bottomRatio: Float,
    targetWidth: Int,
    highContrast: Boolean,
    invert: Boolean,
    padPx: Int,
  ): Bitmap {
    val cropTop = (src.height * topRatio).toInt().coerceIn(0, src.height - 1)
    val cropBottom = (src.height * bottomRatio).toInt().coerceIn(cropTop + 1, src.height)
    val cropH = cropBottom - cropTop
    val scale = targetWidth.toFloat() / maxOf(1, src.width).toFloat()
    val scaledW = maxOf(1, (src.width * scale).toInt())
    val scaledH = maxOf(1, (cropH * scale).toInt())

    val out = Bitmap.createBitmap(scaledW + padPx * 2, scaledH + padPx * 2, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(out)
    val bgColor = if (invert) {
      Color.WHITE
    } else {
      val corner = src.getPixel(minOf(4, src.width - 1), cropTop)
      val cLuma = (Color.red(corner) * 299 + Color.green(corner) * 587 + Color.blue(corner) * 114) / 1000
      if (highContrast && cLuma > 128) Color.WHITE else corner
    }
    canvas.drawColor(bgColor)

    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    if (highContrast || invert) {
      val cm = ColorMatrix()
      // Grayscale
      cm.setSaturation(0f)
      if (highContrast) {
        val c = 1.65f
        val t = (-0.5f * c + 0.5f) * 255f
        val contrast = ColorMatrix(
          floatArrayOf(
            c, 0f, 0f, 0f, t,
            0f, c, 0f, 0f, t,
            0f, 0f, c, 0f, t,
            0f, 0f, 0f, 1f, 0f,
          ),
        )
        cm.postConcat(contrast)
      }
      if (invert) {
        val inv = ColorMatrix(
          floatArrayOf(
            -1f, 0f, 0f, 0f, 255f,
            0f, -1f, 0f, 0f, 255f,
            0f, 0f, -1f, 0f, 255f,
            0f, 0f, 0f, 1f, 0f,
          ),
        )
        cm.postConcat(inv)
      }
      paint.colorFilter = ColorMatrixColorFilter(cm)
    }

    val srcRect = android.graphics.Rect(0, cropTop, src.width, cropBottom)
    val dstRect = android.graphics.Rect(padPx, padPx, padPx + scaledW, padPx + scaledH)
    canvas.drawBitmap(src, srcRect, dstRect, paint)
    return out
  }

  private data class AmountPassSpec(
    val tag: String,
    val topRatio: Float,
    val bottomRatio: Float,
    val targetWidth: Int,
    val highContrast: Boolean,
    val invert: Boolean,
    val isCrop: Boolean,
  )

  private fun runAmountFallbackPasses(
    recognizer: TextRecognizer,
    srcBitmap: Bitmap,
    baseParsed: ParsedReceipt,
    pass1Lines: List<OcrLine>,
    passes: List<AmountPassSpec>,
    index: Int,
    luma: Int,
    diagNotes: MutableList<String>,
  ) {
    if (index >= passes.size) {
      logParsedSummary(
        baseParsed,
        pass1Lines,
        extra = "img=${srcBitmap.width}x${srcBitmap.height} luma=$luma passes=[${diagNotes.joinToString(";")}]",
      )
      recognizer.close()
      srcBitmap.recycle()
      RupeeFlowNativeModule.setPendingSharedReceipt(baseParsed)
      return
    }
    val spec = passes[index]
    val passBmp = runCatching {
      buildPassBitmap(
        src = srcBitmap,
        topRatio = spec.topRatio,
        bottomRatio = spec.bottomRatio,
        targetWidth = spec.targetWidth,
        highContrast = spec.highContrast,
        invert = spec.invert,
        padPx = 36,
      )
    }.getOrNull()

    if (passBmp == null) {
      diagNotes.add("${spec.tag}:err")
      runAmountFallbackPasses(recognizer, srcBitmap, baseParsed, pass1Lines, passes, index + 1, luma, diagNotes)
      return
    }

    recognizer.process(InputImage.fromBitmap(passBmp, 0))
      .addOnSuccessListener { result ->
        val pLines = extractOcrLines(result)
        val (amt, rule) = ReceiptTextParser.extractAmountFromOcrPass(
          result.text,
          pLines,
          isCropPass = spec.isCrop,
        )
        val shapes = pLines
          .filter { it.text.any { ch -> ch.isDigit() } || it.height >= 28 }
          .sortedByDescending { it.height }
          .take(5)
          .joinToString(",") { "h=${it.height}:'${ReceiptTextParser.maskShape(it.text)}'" }
        diagNotes.add("${spec.tag}(${pLines.size}):$shapes")
        passBmp.recycle()

        if (amt != null) {
          val merged = baseParsed.copy(
            amountPaise = amt,
            amountRule = "$rule@${spec.tag}",
          )
          logParsedSummary(
            merged,
            pass1Lines,
            extra = "img=${srcBitmap.width}x${srcBitmap.height} luma=$luma hit=${spec.tag} passes=[${diagNotes.joinToString(";")}]",
          )
          recognizer.close()
          srcBitmap.recycle()
          RupeeFlowNativeModule.setPendingSharedReceipt(merged)
        } else {
          runAmountFallbackPasses(recognizer, srcBitmap, baseParsed, pass1Lines, passes, index + 1, luma, diagNotes)
        }
      }
      .addOnFailureListener {
        passBmp.recycle()
        diagNotes.add("${spec.tag}:fail")
        runAmountFallbackPasses(recognizer, srcBitmap, baseParsed, pass1Lines, passes, index + 1, luma, diagNotes)
      }
  }

  private fun emptyOcrReceipt() = ParsedReceipt(
    amountPaise = null,
    sourceApp = "GPay",
    merchant = null,
    isLikelyPerson = false,
    upiId = null,
    externalReference = null,
    transactionAtIso = null,
    suggestedCategoryId = null,
    purpose = null,
    fromOcr = true,
  )

  private fun processSharedReceiptImage(uri: Uri) {
    RupeeFlowNativeModule.emitReceiptLoading()
    runCatching {
      val decodedBitmap = decodeSharedBitmap(uri)
      val inputImage = if (decodedBitmap != null) {
        InputImage.fromBitmap(decodedBitmap, 0)
      } else {
        InputImage.fromFilePath(this, uri)
      }
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(inputImage)
        .addOnSuccessListener { result ->
          val ocrLines = extractOcrLines(result)
          val parsed = ReceiptTextParser.parse(result.text, fromOcr = true, ocrLines = ocrLines)
          if (parsed.amountPaise != null || decodedBitmap == null) {
            logParsedSummary(
              parsed,
              ocrLines,
              extra = "img=${decodedBitmap?.width ?: 0}x${decodedBitmap?.height ?: 0} hit=p1",
            )
            recognizer.close()
            decodedBitmap?.recycle()
            RupeeFlowNativeModule.setPendingSharedReceipt(parsed)
            return@addOnSuccessListener
          }

          val luma = sampleAverageLuma(decodedBitmap, 0.05f, 0.50f)
          val isDark = luma < 135
          // Multi-pass amount recovery: downscaling shrinks huge 150-220px GPay ₹ digits
          // into ML Kit's sweet spot; contrast + invert fixes dark/colored receipt headers.
          val passes = listOf(
            AmountPassSpec("p2_down", 0.0f, 1.0f, 540, highContrast = false, invert = false, isCrop = false),
            AmountPassSpec("p3_top_hc", 0.0f, 0.58f, 440, highContrast = true, invert = isDark, isCrop = true),
            AmountPassSpec("p4_band_sm", 0.08f, 0.52f, 340, highContrast = true, invert = isDark, isCrop = true),
            AmountPassSpec("p5_top_alt", 0.0f, 0.58f, 420, highContrast = true, invert = !isDark, isCrop = true),
            AmountPassSpec("p6_full_alt", 0.0f, 1.0f, 380, highContrast = true, invert = !isDark, isCrop = false),
          )
          runAmountFallbackPasses(
            recognizer = recognizer,
            srcBitmap = decodedBitmap,
            baseParsed = parsed,
            pass1Lines = ocrLines,
            passes = passes,
            index = 0,
            luma = luma,
            diagNotes = mutableListOf(),
          )
        }
        .addOnFailureListener { err ->
          Log.w("RupeeFlowShare", "OCR failed: ${err.message}")
          recognizer.close()
          decodedBitmap?.recycle()
          RupeeFlowNativeModule.setPendingSharedReceipt(emptyOcrReceipt())
        }
    }.onFailure { err ->
      Log.w("RupeeFlowShare", "Could not read shared image: ${err.message}")
      RupeeFlowNativeModule.setPendingSharedReceipt(emptyOcrReceipt())
    }
  }
}
