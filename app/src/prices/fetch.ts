/**
 * Güncel fiyatları çeker. İsteklerde kullanıcıya ait hiçbir bilgi yok: yalnızca herkese açık
 * kur bülteni ve ons fiyatı okunur. Yalnızca altın/döviz hesabı varken, gerektiği kadar çağrılır.
 */
import { neededSources, parseSpot, parseTcmb, type RawPrices } from '@/lib/assets';

const TCMB_URL = 'https://www.tcmb.gov.tr/kurlar/today.xml';
const SPOT_URL = (symbol: 'XAU' | 'XAG') => `https://api.gold-api.com/price/${symbol}`;
const TIMEOUT_MS = 12_000;

async function get(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'Cache-Control': 'no-cache' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(t);
  }
}

async function spot(symbol: 'XAU' | 'XAG'): Promise<number | null> {
  try {
    return parseSpot(await (await get(SPOT_URL(symbol))).json());
  } catch {
    return null;
  }
}

/**
 * Tutulan varlıklar için fiyatları getirir. Kaynaklardan biri yanıt vermezse o kısım boş döner
 * (önbellekteki eski değer kullanılır); hiçbiri yanıt vermezse hata fırlatır.
 */
export async function fetchPrices(assetCodes: (string | null | undefined)[]): Promise<RawPrices | null> {
  const need = neededSources(assetCodes);
  if (!need.fx) return null;
  const [fxResult, xau, xag] = await Promise.all([
    get(TCMB_URL)
      .then((r) => r.text())
      .then(parseTcmb)
      .catch(() => null),
    need.gold ? spot('XAU') : Promise.resolve(null),
    need.silver ? spot('XAG') : Promise.resolve(null),
  ]);
  const gotFx = !!fxResult && Object.keys(fxResult.fx).length > 0;
  if (!gotFx && xau == null && xag == null) throw new Error('Fiyatlar alınamadı. İnternet bağlantısını kontrol edin.');
  return {
    at: new Date().toISOString(),
    fxDate: gotFx ? fxResult.date : null,
    fx: gotFx ? fxResult.fx : {},
    xauUsd: xau,
    xagUsd: xag,
  };
}
