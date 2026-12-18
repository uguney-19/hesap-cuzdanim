/**
 * Güncel fiyatları çeker. İsteklerde kullanıcıya ait miktar, tutar ya da kimlik yok: herkese açık
 * kur bülteni, ons fiyatı ve (fon tutuluyorsa) fon kodu ile TEFAS fiyatı okunur.
 * Yalnızca varlık hesabı varken, gerektiği kadar çağrılır.
 */
import { neededSources, parseSpot, parseTcmb, parseTefas, type FundQuote, type RawPrices } from '@/lib/assets';

const TCMB_URL = 'https://www.tcmb.gov.tr/kurlar/today.xml';
const SPOT_URL = (symbol: 'XAU' | 'XAG') => `https://api.gold-api.com/price/${symbol}`;
const TEFAS_URL = 'https://www.tefas.gov.tr/api/funds/fonFiyatBilgiGetir';
const TIMEOUT_MS = 12_000;

async function get(url: string, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, headers: { 'Cache-Control': 'no-cache', ...(init?.headers ?? {}) } });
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
 * Bir fonun son TEFAS fiyatı (son bir ayın fiyatları istenir, son ikisi kullanılır).
 * Fon bulunamazsa null; ağ hatasında hata fırlatır.
 */
export async function fetchFund(fund: string): Promise<FundQuote | null> {
  const res = await get(TEFAS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ fonKodu: fund, dil: 'TR', periyod: 1 }),
  });
  return parseTefas(await res.json(), fund);
}

/**
 * Tutulan varlıklar için fiyatları getirir. Kaynaklardan biri yanıt vermezse o kısım boş döner
 * (önbellekteki eski değer kullanılır); hiçbiri yanıt vermezse hata fırlatır.
 */
export async function fetchPrices(assetCodes: (string | null | undefined)[]): Promise<RawPrices | null> {
  const need = neededSources(assetCodes);
  if (!need.fx && need.funds.length === 0) return null;
  const [fxResult, xau, xag, fundList] = await Promise.all([
    need.fx
      ? get(TCMB_URL)
          .then((r) => r.text())
          .then(parseTcmb)
          .catch(() => null)
      : Promise.resolve(null),
    need.gold ? spot('XAU') : Promise.resolve(null),
    need.silver ? spot('XAG') : Promise.resolve(null),
    Promise.all(need.funds.map((f) => fetchFund(f).then((q) => [f, q] as const, () => [f, null] as const))),
  ]);
  const gotFx = !!fxResult && Object.keys(fxResult.fx).length > 0;
  const funds: Record<string, FundQuote> = {};
  for (const [f, q] of fundList) if (q) funds[f] = q;
  const gotFunds = Object.keys(funds).length > 0;
  if (!gotFx && xau == null && xag == null && !gotFunds) throw new Error('Fiyatlar alınamadı. İnternet bağlantısını kontrol edin.');
  return {
    at: new Date().toISOString(),
    fxDate: gotFx ? fxResult.date : null,
    fx: gotFx ? fxResult.fx : {},
    xauUsd: xau,
    xagUsd: xag,
    funds,
  };
}
