package expo.modules.akcewidget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Uygulamadan araca: özeti yazar, aracı yeniler, ana ekrana ekleme penceresini açar. */
class AkceWidgetModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("AkceWidget")

    /** Ana ekrandaki Akçe aracı sayısı. Araç yoksa uygulama özet yazmaz. */
    Function("count") { AkceWidgetProvider.ids(context).size }

    /** Özeti yazar (null: siler) ve araçları hemen yeniler. */
    Function("setData") { json: String? ->
      AkceWidgetProvider.store(context, json)
      AkceWidgetProvider.refresh(context)
    }

    /** Başlatıcı "ana ekrana ekle" penceresini destekliyor mu (Android 8+ ve çoğu başlatıcı). */
    Function("canPin") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported
    }

    /** "Ana ekrana ekle" penceresini açar; açılamadıysa false. */
    Function("pin") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val m = AppWidgetManager.getInstance(context)
      if (!m.isRequestPinAppWidgetSupported) return@Function false
      m.requestPinAppWidget(ComponentName(context, AkceWidgetProvider::class.java), null, null)
    }
  }
}
