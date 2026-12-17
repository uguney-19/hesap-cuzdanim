package expo.modules.akcebilling

import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Google Play aboneliği. Fiyatlar, deneme süresi ve ödeme tamamen Google Play'de; uygulama yalnızca
 * ürünleri listeler, satın alma ekranını açar, satın alımı onaylar (3 gün içinde onaylanmazsa Google iade eder)
 * ve etkin aboneliği sorar. Sonuç kodları BillingClient.BillingResponseCode ile aynıdır (0 = tamam).
 */
class AkceBillingModule : Module() {
  private var client: BillingClient? = null
  private val waiting = ArrayList<(BillingResult) -> Unit>()
  private var connecting = false
  private val details = HashMap<String, ProductDetails>()
  private var purchasePromise: Promise? = null

  private val listener = PurchasesUpdatedListener { result, purchases ->
    val body = mapOf("code" to result.responseCode, "purchases" to (purchases ?: emptyList()).map(::purchaseMap))
    val p = purchasePromise
    purchasePromise = null
    if (p != null) p.resolve(body) else sendEvent("onPurchasesUpdated", body)
  }

  private fun billing(): BillingClient {
    client?.let { return it }
    val ctx = appContext.reactContext ?: throw IllegalStateException("Uygulama bağlamı yok")
    val c = BillingClient.newBuilder(ctx)
      .setListener(listener)
      .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
      .enableAutoServiceReconnection()
      .build()
    client = c
    return c
  }

  /** Bağlantı hazırsa hemen, değilse bağlanınca çalıştırır; bağlanamazsa hata koduyla. */
  private fun withClient(block: (BillingResult) -> Unit) {
    val c = try {
      billing()
    } catch (e: Throwable) {
      block(BillingResult.newBuilder().setResponseCode(BillingClient.BillingResponseCode.BILLING_UNAVAILABLE).build())
      return
    }
    if (c.isReady) {
      block(BillingResult.newBuilder().setResponseCode(BillingClient.BillingResponseCode.OK).build())
      return
    }
    synchronized(waiting) {
      waiting.add(block)
      if (connecting) return
      connecting = true
    }
    c.startConnection(object : BillingClientStateListener {
      override fun onBillingSetupFinished(result: BillingResult) = flush(result)
      override fun onBillingServiceDisconnected() =
        flush(BillingResult.newBuilder().setResponseCode(BillingClient.BillingResponseCode.SERVICE_DISCONNECTED).build())
    })
  }

  private fun flush(result: BillingResult) {
    val list: List<(BillingResult) -> Unit>
    synchronized(waiting) {
      connecting = false
      list = ArrayList(waiting)
      waiting.clear()
    }
    list.forEach { it(result) }
  }

  override fun definition() = ModuleDefinition {
    Name("AkceBilling")
    Events("onPurchasesUpdated")

    /** Abonelik ürünleri ve teklifleri (temel plan, deneme, fiyat aşamaları). */
    AsyncFunction("getProducts") { ids: List<String>, promise: Promise ->
      withClient { ready ->
        if (ready.responseCode != BillingClient.BillingResponseCode.OK) {
          promise.resolve(mapOf("code" to ready.responseCode, "products" to emptyList<Any>()))
          return@withClient
        }
        val products = ids.map {
          QueryProductDetailsParams.Product.newBuilder().setProductId(it).setProductType(BillingClient.ProductType.SUBS).build()
        }
        val params = QueryProductDetailsParams.newBuilder().setProductList(products).build()
        billing().queryProductDetailsAsync(params) { result, found ->
          val list = found.productDetailsList
          list.forEach { details[it.productId] = it }
          promise.resolve(mapOf("code" to result.responseCode, "products" to list.map(::productMap)))
        }
      }
    }

    /** Etkin (ve beklemedeki) abonelikler; Google Play kendi önbelleğinden de verir. */
    AsyncFunction("getPurchases") { promise: Promise ->
      withClient { ready ->
        if (ready.responseCode != BillingClient.BillingResponseCode.OK) {
          promise.resolve(mapOf("code" to ready.responseCode, "purchases" to emptyList<Any>()))
          return@withClient
        }
        val params = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build()
        billing().queryPurchasesAsync(params) { result, purchases ->
          promise.resolve(mapOf("code" to result.responseCode, "purchases" to purchases.map(::purchaseMap)))
        }
      }
    }

    /** Google Play satın alma penceresini açar; sonuç kapanınca döner. */
    AsyncFunction("purchase") { productId: String, offerToken: String, promise: Promise ->
      val product = details[productId]
      val activity = appContext.currentActivity
      if (product == null || activity == null) {
        promise.resolve(mapOf("code" to BillingClient.BillingResponseCode.DEVELOPER_ERROR, "purchases" to emptyList<Any>()))
        return@AsyncFunction
      }
      if (purchasePromise != null) {
        promise.resolve(mapOf("code" to BillingClient.BillingResponseCode.ERROR, "purchases" to emptyList<Any>()))
        return@AsyncFunction
      }
      withClient { ready ->
        if (ready.responseCode != BillingClient.BillingResponseCode.OK) {
          promise.resolve(mapOf("code" to ready.responseCode, "purchases" to emptyList<Any>()))
          return@withClient
        }
        val item = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product).setOfferToken(offerToken).build()
        val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(item)).build()
        purchasePromise = promise
        activity.runOnUiThread {
          val started = billing().launchBillingFlow(activity, flow)
          if (started.responseCode != BillingClient.BillingResponseCode.OK && purchasePromise === promise) {
            purchasePromise = null
            promise.resolve(mapOf("code" to started.responseCode, "purchases" to emptyList<Any>()))
          }
        }
      }
    }.runOnQueue(Queues.MAIN)

    /** Satın alımı onaylar; onaylanmayan abonelik 3 gün sonra Google tarafından iade edilir. */
    AsyncFunction("acknowledge") { token: String, promise: Promise ->
      withClient { ready ->
        if (ready.responseCode != BillingClient.BillingResponseCode.OK) {
          promise.resolve(ready.responseCode)
          return@withClient
        }
        val params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build()
        billing().acknowledgePurchase(params) { result -> promise.resolve(result.responseCode) }
      }
    }

    OnDestroy {
      client?.endConnection()
      client = null
    }
  }

  private fun productMap(p: ProductDetails): Map<String, Any?> = mapOf(
    "productId" to p.productId,
    "title" to p.name,
    "offers" to (p.subscriptionOfferDetails ?: emptyList()).map { o ->
      mapOf(
        "basePlanId" to o.basePlanId,
        "offerId" to o.offerId,
        "offerToken" to o.offerToken,
        "tags" to o.offerTags,
        "phases" to o.pricingPhases.pricingPhaseList.map { ph ->
          mapOf(
            "formattedPrice" to ph.formattedPrice,
            "priceMicros" to ph.priceAmountMicros.toDouble(),
            "currency" to ph.priceCurrencyCode,
            "period" to ph.billingPeriod,
            "cycles" to ph.billingCycleCount,
            "recurrence" to ph.recurrenceMode,
          )
        },
      )
    },
  )

  private fun purchaseMap(p: Purchase): Map<String, Any?> = mapOf(
    "products" to p.products,
    "token" to p.purchaseToken,
    "orderId" to p.orderId,
    "state" to p.purchaseState,
    "acknowledged" to p.isAcknowledged,
    "autoRenewing" to p.isAutoRenewing,
    "time" to p.purchaseTime.toDouble(),
  )
}
