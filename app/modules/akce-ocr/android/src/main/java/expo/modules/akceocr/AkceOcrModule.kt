package expo.modules.akceocr

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import android.util.Base64
import android.view.WindowManager
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.google.mlkit.vision.barcode.BarcodeScanner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Uzun kenarı bundan büyük fotoğraflar küçültülür: fiş yazısı için yeterli, belleği korur. */
private const val MAX_SIDE = 2400

class AkceOcrModule : Module() {
  private val recognizer by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }
  private val qrScanner: BarcodeScanner by lazy {
    BarcodeScanning.getClient(BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build())
  }

  override fun definition() = ModuleDefinition {
    Name("AkceOcr")

    AsyncFunction("recognize") { uri: String, promise: Promise ->
      val bitmap = try {
        loadBitmap(Uri.parse(uri), MAX_SIDE)
      } catch (e: Throwable) {
        promise.reject("E_OCR_IMAGE", "Fotoğraf açılamadı", e)
        return@AsyncFunction
      }
      val image = InputImage.fromBitmap(bitmap, 0)
      // Önce karekod (bulunamazsa boş liste), sonra yazı.
      val codes = ArrayList<String>()
      qrScanner
        .process(image)
        .continueWithTask { task ->
          if (task.isSuccessful) task.result?.forEach { b -> b.rawValue?.let { codes.add(it) } }
          recognizer.process(image)
        }
        .addOnSuccessListener { text ->
          val lines = ArrayList<Map<String, Any>>()
          for (block in text.textBlocks) {
            for (line in block.lines) {
              val box = line.boundingBox
              // Eğim: köşe noktaları saat yönünde, ilk ikisi üst kenar (sol üst → sağ üst).
              val c = line.cornerPoints
              val angle = if (c != null && c.size >= 2) {
                Math.toDegrees(kotlin.math.atan2((c[1].y - c[0].y).toDouble(), (c[1].x - c[0].x).toDouble()))
              } else 0.0
              // Döndürülmemiş satırın uzunluğu (üst kenar) ve yazı yüksekliği (sol kenar).
              val corners = if (c != null && c.size >= 4) c else null
              val width = if (corners != null) {
                kotlin.math.hypot((corners[1].x - corners[0].x).toDouble(), (corners[1].y - corners[0].y).toDouble())
              } else (box?.width() ?: 0).toDouble()
              val height = if (corners != null) {
                kotlin.math.hypot((corners[3].x - corners[0].x).toDouble(), (corners[3].y - corners[0].y).toDouble())
              } else (box?.height() ?: 0).toDouble()
              // Kelimelerin satır boyunca başı ve sonu: eşit aralıklı etiket yazısında "CEK IRDEGI" gibi
              // yanlış bölünmeleri JS tarafı aradaki boşluğun darlığından anlayıp birleştirir.
              val words = ArrayList<Map<String, Any>>()
              if (corners != null) {
                val ox = corners[0].x.toDouble()
                val oy = corners[0].y.toDouble()
                val len = maxOf(1.0, width)
                val dx = (corners[1].x - corners[0].x) / len
                val dy = (corners[1].y - corners[0].y) / len
                for (el in line.elements) {
                  val ec = el.cornerPoints ?: continue
                  if (ec.size < 2) continue
                  val start = (ec[0].x - ox) * dx + (ec[0].y - oy) * dy
                  val end = (ec[1].x - ox) * dx + (ec[1].y - oy) * dy
                  words.add(mapOf("text" to el.text, "s" to start, "e" to end))
                }
              }
              lines.add(
                mapOf(
                  "text" to line.text,
                  "words" to words,
                  "left" to (box?.left ?: 0),
                  "top" to (box?.top ?: 0),
                  "right" to (box?.right ?: 0),
                  "bottom" to (box?.bottom ?: 0),
                  "angle" to angle,
                  "width" to width,
                  "height" to height,
                )
              )
            }
          }
          promise.resolve(mapOf("width" to bitmap.width, "height" to bitmap.height, "lines" to lines, "codes" to codes))
          bitmap.recycle()
        }
        .addOnFailureListener { e ->
          bitmap.recycle()
          promise.reject("E_OCR", "Yazı okunamadı", e)
        }
    }

    /**
     * Fişin saklanacak kopyası: uzun kenarı en çok maxSide, gri tonlu JPEG, base64. Yazı okunaklı kalır,
     * boyut çoğunlukla 100-300 KB. Telefonun galerisine yazılmaz; uygulama kendi veritabanında tutar.
     */
    AsyncFunction("compress") { uri: String, maxSide: Int, quality: Int ->
      val src = loadBitmap(Uri.parse(uri), maxSide)
      val scale = minOf(1.0, maxSide.toDouble() / maxOf(src.width, src.height))
      val w = maxOf(1, (src.width * scale).toInt())
      val h = maxOf(1, (src.height * scale).toInt())
      val gray = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
      val paint = Paint(Paint.FILTER_BITMAP_FLAG).apply { colorFilter = ColorMatrixColorFilter(ColorMatrix().apply { setSaturation(0f) }) }
      Canvas(gray).drawBitmap(src, null, android.graphics.Rect(0, 0, w, h), paint)
      src.recycle()
      val out = java.io.ByteArrayOutputStream()
      gray.compress(Bitmap.CompressFormat.JPEG, quality.coerceIn(30, 95), out)
      gray.recycle()
      mapOf("data" to Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP), "width" to w, "height" to h)
    }

    /** Ekran görüntüsü engeli (Akçe ayarı). Pencere bayrağı ana iş parçacığında değişir. */
    Function("setSecure") { on: Boolean ->
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread {
        if (on) activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
      }
    }

    OnDestroy {
      recognizer.close()
      qrScanner.close()
    }
  }

  /** Küçültülmüş ve EXIF yönüne göre döndürülmüş fotoğraf. */
  private fun loadBitmap(uri: Uri, maxSide: Int): Bitmap {
    val resolver = (appContext.reactContext ?: throw Exceptions.ReactContextLost()).contentResolver
    fun open() = if (uri.scheme == null || uri.scheme == "file") java.io.FileInputStream(uri.path!!) else resolver.openInputStream(uri)!!

    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open().use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw IllegalArgumentException("not an image")

    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxSide) sample *= 2
    val decoded = open().use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) }
      ?: throw IllegalArgumentException("decode failed")

    val orientation = try {
      open().use { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL) }
    } catch (_: Throwable) {
      ExifInterface.ORIENTATION_NORMAL
    }
    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.preScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.preScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> { matrix.postRotate(90f); matrix.preScale(-1f, 1f) }
      ExifInterface.ORIENTATION_TRANSVERSE -> { matrix.postRotate(270f); matrix.preScale(-1f, 1f) }
      else -> return decoded
    }
    val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
    if (rotated !== decoded) decoded.recycle()
    return rotated
  }
}
