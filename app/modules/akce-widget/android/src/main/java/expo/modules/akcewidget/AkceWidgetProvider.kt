package expo.modules.akcewidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

/**
 * Akçe ana ekran aracı. Veritabanı şifreli olduğu için araç onu açmaz; uygulama açıkken hesaplanan özeti
 * (src/lib/widget.ts) uygulamanın kendi alanından okur. Özet yoksa ya da ay değiştiyse tutar göstermez.
 */
class AkceWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val views = render(context)
    for (id in ids) manager.updateAppWidget(id, views)
  }

  /** Son araç kaldırılınca özet de silinir: telefonda gereksiz yere rakam kalmasın. */
  override fun onDisabled(context: Context) {
    store(context, null)
  }

  companion object {
    private const val PREFS = "akce_widget"
    private const val KEY = "data"
    private const val GOLD = 0xFFD6B676.toInt()
    private const val SECONDARY = 0xFF9AA3B2.toInt()
    private const val WARNING = 0xFFE9B949.toInt()
    private const val EXPENSE = 0xFFE5675B.toInt()
    private const val MASK = "•••"
    private val SHORT = arrayOf("Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara")

    fun ids(context: Context): IntArray =
      AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, AkceWidgetProvider::class.java))

    fun store(context: Context, json: String?) {
      val e = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      if (json == null) e.remove(KEY) else e.putString(KEY, json)
      e.apply()
    }

    fun refresh(context: Context) {
      val ids = ids(context)
      if (ids.isEmpty()) return
      val views = render(context)
      val m = AppWidgetManager.getInstance(context)
      for (id in ids) m.updateAppWidget(id, views)
    }

    private fun link(context: Context, uri: String, code: Int): PendingIntent {
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uri)).setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      return PendingIntent.getActivity(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun openApp(context: Context): PendingIntent {
      val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
      return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    /** 1234567 kuruş → "12.346 ₺" (araçta kuruş yazılmaz). */
    private fun tl(kurus: Long): String {
      val lira = Math.round(Math.abs(kurus) / 100.0)
      val grouped = lira.toString().reversed().chunked(3).joinToString(".").reversed()
      return (if (kurus < 0) "−" else "") + grouped + " ₺"
    }

    private fun ymd(c: Calendar) = String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))

    private fun dayText(date: String, today: Calendar): String {
      val tomorrow = (today.clone() as Calendar).apply { add(Calendar.DAY_OF_MONTH, 1) }
      if (date == ymd(today)) return "bugün"
      if (date == ymd(tomorrow)) return "yarın"
      val p = date.split("-")
      return "${p[2].toInt()} ${SHORT[p[1].toInt() - 1]}"
    }

    private fun message(v: RemoteViews, label: String, text: String) {
      v.setTextViewText(R.id.akce_widget_label, label)
      v.setViewVisibility(R.id.akce_widget_amount, View.GONE)
      v.setViewVisibility(R.id.akce_widget_line1, View.GONE)
      v.setViewVisibility(R.id.akce_widget_line2, View.GONE)
      v.setViewVisibility(R.id.akce_widget_message, View.VISIBLE)
      v.setTextViewText(R.id.akce_widget_message, text)
    }

    fun render(context: Context): RemoteViews {
      val v = RemoteViews(context.packageName, R.layout.akce_widget)
      v.setOnClickPendingIntent(R.id.akce_widget_root, openApp(context))
      v.setOnClickPendingIntent(R.id.akce_widget_add, link(context, "akce://islem-ekle", 1))

      val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)
      val d = raw?.let { runCatching { JSONObject(it) }.getOrNull() }
      if (d == null) {
        message(v, "AKÇE", "Bu ayın özeti için Akçe'yi bir kez aç.")
        return v
      }
      if (d.optString("state") == "premium") {
        message(v, "AKÇE PREMIUM", "Ana ekran aracı Akçe Premium ile açılır.")
        v.setOnClickPendingIntent(R.id.akce_widget_root, link(context, "akce://premium", 2))
        return v
      }

      val today = Calendar.getInstance()
      val month = String.format(Locale.US, "%04d-%02d", today.get(Calendar.YEAR), today.get(Calendar.MONTH) + 1)
      if (d.optString("month") != month) {
        message(v, "AKÇE", "Yeni ay başladı. Güncellemek için Akçe'yi aç.")
        return v
      }

      val hidden = d.optBoolean("hidden", false)
      v.setTextViewText(R.id.akce_widget_label, d.optString("monthName").uppercase(Locale.forLanguageTag("tr-TR")) + " · HARCANAN")
      v.setViewVisibility(R.id.akce_widget_message, View.GONE)
      v.setViewVisibility(R.id.akce_widget_amount, View.VISIBLE)
      v.setViewVisibility(R.id.akce_widget_line1, View.VISIBLE)
      v.setTextViewText(R.id.akce_widget_amount, if (hidden || d.isNull("spentKurus")) MASK + " ₺" else tl(d.optLong("spentKurus")))

      // 1. satır: bütçe (günde ne kadar kaldı) ya da bu ayın geliri.
      var line1: String
      var color1 = SECONDARY
      val budget = d.optJSONObject("budget")
      if (hidden) {
        line1 = "Tutarlar gizli"
      } else if (budget != null && budget.optLong("limitKurus") > 0) {
        val left = budget.optLong("limitKurus") - budget.optLong("spentKurus")
        val daysLeft = today.getActualMaximum(Calendar.DAY_OF_MONTH) - today.get(Calendar.DAY_OF_MONTH) + 1
        if (left > 0) {
          line1 = "Bütçe: günde ${tl(left / daysLeft)} · ${tl(left)} kaldı"
          if (left * 5 < budget.optLong("limitKurus")) color1 = WARNING
        } else {
          line1 = "Bütçe aşıldı: ${tl(-left)} fazla"
          color1 = EXPENSE
        }
      } else {
        line1 = "Gelir ${tl(d.optLong("incomeKurus"))}"
      }
      v.setTextViewText(R.id.akce_widget_line1, line1)
      v.setTextColor(R.id.akce_widget_line1, color1)

      // 2. satır: tarihi bugün ya da sonra olan ilk ödeme.
      val todayStr = ymd(today)
      val payments = d.optJSONArray("payments")
      var next: JSONObject? = null
      if (payments != null) for (i in 0 until payments.length()) {
        val p = payments.optJSONObject(i) ?: continue
        if (p.optString("date") >= todayStr) { next = p; break }
      }
      if (next == null) {
        v.setViewVisibility(R.id.akce_widget_line2, View.GONE)
      } else {
        val amount = if (hidden) MASK else tl(next.optLong("amountKurus"))
        val day = dayText(next.optString("date"), today)
        v.setViewVisibility(R.id.akce_widget_line2, View.VISIBLE)
        v.setTextViewText(R.id.akce_widget_line2, "${next.optString("title")} · $day · $amount")
        v.setTextColor(R.id.akce_widget_line2, if (day == "bugün" || day == "yarın") GOLD else SECONDARY)
      }
      return v
    }
  }
}
