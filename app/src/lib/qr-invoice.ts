/**
 * GİB e-Belge karekodu (e-Fatura, e-Arşiv Fatura, e-Adisyon, e-SMM…): JSON.
 * Kaynak: GİB "Karekod Standardı Kılavuzu" (Şubat 2023). Örnek:
 * {"vkntckn":"1111111111","avkntckn":"…","senaryo":"EARSIVFATURA","tip":"SATIS","tarih":"2022-08-17",
 *  "no":"GIB2022000000011","ettn":"04e26a62-…","parabirimi":"TRY","malhizmettoplam":"1000.00",
 *  "kdvmatrah(8)":"1000.00","hesaplanankdv(8)":"80.00","vergidahil":"1080.00","odenecek":"1080.00"}
 * e-Adisyonda tutar anahtarı "ödenecek(TRY)". Satıcının adı karekodda yok; vergi numarası var.
 * Saf modül: test edilir, cihaz API'si kullanmaz.
 */

export type InvoiceQr = {
  amountKurus: number;
  /** Fatura tarihi (YYYY-AA-GG); geleceğe ya da geçersizse null. */
  date: string | null;
  /** Satıcının VKN/TCKN'si: aynı işyerinden önceki işlemin notunu ve kategorisini bulmak için. */
  sellerId: string | null;
  /** Belgenin tekil numarası (ETTN, küçük harf; yoksa belge no): aynı faturanın iki kez eklenmesini önler. */
  docId: string | null;
  docNo: string | null;
  /** 'fatura' | 'adisyon' | … ekranda gösterilecek tür. */
  docLabel: string;
  /** İade faturası. */
  refund: boolean;
};

export type QrProblem = 'baglanti' | 'tanimsiz' | 'tutar-yok' | 'doviz';
export type QrParse = { ok: true; qr: InvoiceQr } | { ok: false; problem: QrProblem; currency?: string };

/** Anahtarları karşılaştırmak için: küçük harf, Türkçe harfsiz, boşluksuz. */
function normKey(k: string): string {
  return k
    .toLocaleLowerCase('tr')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/\s+/g, '');
}

/** "1080.00", "1080", "1.080,00", "1,080.00" → kuruş. */
export function qrAmount(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? Math.round(v * 100) : null;
  if (typeof v !== 'string') return null;
  let s = v.replace(/[\s₺]|TL|TRY/gi, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  const decPos = Math.max(lastDot, lastComma);
  // Ayraçtan sonra 1-2 hane varsa ondalık, 3 hane ise binlik.
  if (decPos >= 0 && s.length - decPos - 1 <= 2) {
    const intPart = s.slice(0, decPos).replace(/[.,]/g, '');
    const frac = s.slice(decPos + 1).padEnd(2, '0');
    s = `${intPart}.${frac}`;
  } else {
    s = s.replace(/[.,]/g, '');
  }
  const n = Math.round(Number(s) * 100);
  return Number.isFinite(n) && n > 0 && n <= 100_000_000_00 ? n : null;
}

function validDay(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** "2022-08-17", "17.08.2022", "17-08-2022", "2022-08-17T10:00:00" → YYYY-AA-GG. Bugünden sonrası null. */
export function qrDate(v: unknown, today: string): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  let y: number, m: number, d: number;
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (r) [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if ((r = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/.exec(s))) [d, m, y] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else return null;
  if (!validDay(y, m, d)) return null;
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return iso <= today ? iso : null;
}

function readJson(raw: string): Record<string, unknown> | null {
  const s = raw.replace(/^\uFEFF/, '').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  const body = s.slice(start, end + 1);
  for (const text of [body, body.replace(/,\s*}/g, '}').replace(/'/g, '"')]) {
    try {
      const v: unknown = JSON.parse(text);
      if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
    } catch {
      // bir sonraki deneme
    }
  }
  return null;
}

const DOC_LABEL: Record<string, string> = {
  ADISYON: 'adisyon',
  SERBESTMESLEKMAKBUZU: 'serbest meslek makbuzu',
  MUSTAHSILMAKBUZU: 'müstahsil makbuzu',
};

export function parseInvoiceQr(raw: string, today: string): QrParse {
  const text = raw.trim();
  const obj = readJson(text);
  if (!obj) return { ok: false, problem: /^https?:\/\//i.test(text) ? 'baglanti' : 'tanimsiz' };

  const fields = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) fields.set(normKey(k), v);
  const str = (k: string) => {
    const v = fields.get(k);
    return typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null;
  };
  // GİB karekodu olduğunu gösteren en az bir alan olmalı.
  if (!['vkntckn', 'ettn', 'senaryo', 'tarih', 'no'].some((k) => fields.has(k))) return { ok: false, problem: 'tanimsiz' };

  // Tutar: ödenecek > vergi dahil > (e-Adisyon) ödenecek(PARA). Anahtarı "odenecek(XXX)" olanın para birimi parantezde.
  let currency = (str('parabirimi') ?? '').toUpperCase() || null;
  let amount: number | null = null;
  for (const key of ['odenecek', 'vergidahil', 'odenecektutar']) {
    amount = qrAmount(fields.get(key));
    if (amount !== null) break;
  }
  if (amount === null) {
    for (const [k, v] of fields) {
      const m = /^odenecek\(([a-z]{3})\)$/.exec(k);
      if (m) {
        amount = qrAmount(v);
        currency = currency ?? m[1].toUpperCase();
        if (amount !== null) break;
      }
    }
  }
  if (currency && currency !== 'TRY' && currency !== 'TL') return { ok: false, problem: 'doviz', currency };
  if (amount === null) return { ok: false, problem: 'tutar-yok' };

  const tip = (str('tip') ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  const ettn = str('ettn');
  const docNo = str('no');
  const sellerRaw = (str('vkntckn') ?? '').replace(/\D/g, '');
  return {
    ok: true,
    qr: {
      amountKurus: amount,
      date: qrDate(fields.get('tarih'), today),
      sellerId: sellerRaw.length === 10 || sellerRaw.length === 11 ? sellerRaw : null,
      docId: ettn ? ettn.toLowerCase() : docNo ? `no:${docNo.toUpperCase()}` : null,
      docNo,
      docLabel: DOC_LABEL[tip] ?? 'fatura',
      refund: tip === 'IADE',
    },
  };
}

/** Aynı satıcıdan en son eklenen işlemin notu ve kategorisi (satıcı adı karekodda olmadığı için). */
export function sellerMemory<T extends { sellerId?: string | null; note: string | null; category: string; date: string }>(
  sellerId: string | null,
  txs: T[],
): { note: string | null; category: string } | null {
  if (!sellerId) return null;
  let best: T | null = null;
  for (const t of txs) if (t.sellerId === sellerId && (!best || t.date > best.date)) best = t;
  return best ? { note: best.note, category: best.category } : null;
}
