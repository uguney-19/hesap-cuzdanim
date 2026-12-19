/**
 * Şifreli yedek dosyası. Saf fonksiyonlar; dosya ve paylaşım işleri `src/backup/` altında.
 *
 * Biçim (metin, JSON):
 *   { format: 'akce-yedek', v: 1, kdf: { name: 'scrypt', N, r, p, salt }, cipher: 'aes-256-gcm', nonce, data }
 * Anahtar kullanıcının yedek parolasından scrypt ile türetilir (PIN değil: 4 hane dışarı çıkan bir dosya için zayıf).
 * Başlık (format, sürüm, kdf, cipher) şifrelemeye ek veri (AAD) olarak bağlanır; değiştirilirse çözme başarısız olur.
 * Parola hiçbir yerde saklanmaz; unutulursa yedek açılamaz.
 */
import { gcm } from '@noble/ciphers/aes.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';

export const BACKUP_FORMAT = 'akce-yedek' as const;
export const BACKUP_EXT = 'akce';
export const BACKUP_MIME = 'application/octet-stream';
/** scrypt maliyeti: 64 MiB bellek. Dosyada yazılı; ileride artırılırsa eski yedekler yine açılır. */
export const KDF_PARAMS = { N: 2 ** 16, r: 8, p: 1 } as const;
export const MIN_PASSWORD = 8;

/** Yedeklenen tablolar, geri yüklemede yazılış sırası (yabancı anahtarlar: önce hesaplar). */
export const BACKUP_TABLES = ['accounts', 'categories', 'transactions', 'receipt_photos', 'recurring', 'budgets', 'goals', 'goal_moves', 'settings'] as const;
/** Sonradan eklenen tablolar: eski yedekte yoksa boş sayılır. */
const OPTIONAL_TABLES: readonly BackupTable[] = ['categories', 'receipt_photos', 'goals', 'goal_moves'];
export type BackupTable = (typeof BACKUP_TABLES)[number];
export type Row = Record<string, string | number | null>;

export type BackupPayload = {
  app: 'akce';
  /** Veritabanı şema sürümü (`PRAGMA user_version`). */
  schema: number;
  createdAt: string;
  tables: Record<BackupTable, Row[]>;
};

type Envelope = {
  format: typeof BACKUP_FORMAT;
  v: 1;
  kdf: { name: 'scrypt'; N: number; r: number; p: number; salt: string };
  cipher: 'aes-256-gcm';
  nonce: string;
  data: string;
};

export class BackupError extends Error {
  readonly code: 'bozuk' | 'parola' | 'yeni-surum';
  constructor(code: 'bozuk' | 'parola' | 'yeni-surum', message: string) {
    super(message);
    this.code = code;
  }
}

export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD) return `En az ${MIN_PASSWORD} karakter olmalı.`;
  if (/^(.)\1*$/.test(pw)) return 'Hep aynı karakter olmasın.';
  if (/^\d+$/.test(pw) && pw.length < 12) return 'Yalnız rakamsa en az 12 hane olmalı.';
  return null;
}

export function backupFileName(date: string): string {
  return `Akce-yedek-${date}.${BACKUP_EXT}`;
}

export async function encryptBackup(
  payload: BackupPayload,
  password: string,
  randomBytes: (n: number) => Uint8Array,
  onProgress?: (p: number) => void,
): Promise<string> {
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const head = {
    format: BACKUP_FORMAT as typeof BACKUP_FORMAT,
    v: 1 as const,
    kdf: { name: 'scrypt' as const, ...KDF_PARAMS, salt: toBase64(salt) },
    cipher: 'aes-256-gcm' as const,
  };
  const key = await deriveKey(password, salt, head.kdf, onProgress);
  const data = gcm(key, nonce, aad(head)).encrypt(utf8Encode(JSON.stringify(payload)));
  key.fill(0);
  const env: Envelope = { ...head, nonce: toBase64(nonce), data: toBase64(data) };
  return JSON.stringify(env);
}

/** Dosya metnini okur; Akçe yedeği değilse `bozuk`. Parola sormadan önce çağrılır. */
export function readEnvelope(text: string): Envelope {
  let e: Envelope;
  try {
    e = JSON.parse(text);
  } catch {
    throw new BackupError('bozuk', 'Bu dosya bir Akçe yedeği değil.');
  }
  const k = e?.kdf;
  const ok =
    e?.format === BACKUP_FORMAT &&
    e.cipher === 'aes-256-gcm' &&
    k?.name === 'scrypt' &&
    [k.N, k.r, k.p].every(Number.isInteger) &&
    k.N >= 2 ** 14 &&
    k.N <= 2 ** 20 &&
    (k.N & (k.N - 1)) === 0 &&
    k.r >= 1 &&
    k.r <= 16 &&
    k.p >= 1 &&
    k.p <= 4 &&
    [k.salt, e.nonce, e.data].every((s) => typeof s === 'string');
  if (!ok) throw new BackupError('bozuk', 'Bu dosya bir Akçe yedeği değil.');
  if (e.v !== 1) throw new BackupError('yeni-surum', "Bu yedek Akçe'nin daha yeni bir sürümüyle alınmış. Önce uygulamayı güncelle.");
  return e;
}

export async function decryptBackup(
  env: Envelope,
  password: string,
  maxSchema: number,
  onProgress?: (p: number) => void,
): Promise<BackupPayload> {
  const { format, v, kdf, cipher } = env;
  const key = await deriveKey(password, fromBase64(kdf.salt), kdf, onProgress);
  let plain: Uint8Array;
  try {
    plain = gcm(key, fromBase64(env.nonce), aad({ format, v, kdf, cipher })).decrypt(fromBase64(env.data));
  } catch {
    throw new BackupError('parola', 'Parola yanlış ya da dosya bozulmuş.');
  } finally {
    key.fill(0);
  }
  let p: BackupPayload;
  try {
    p = JSON.parse(utf8Decode(plain));
  } catch {
    throw new BackupError('bozuk', 'Yedeğin içi okunamadı.');
  }
  return validatePayload(p, maxSchema);
}

export function validatePayload(p: BackupPayload, maxSchema: number): BackupPayload {
  if (p?.tables && typeof p.tables === 'object') for (const t of OPTIONAL_TABLES) p.tables[t] ??= [];
  const ok =
    p?.app === 'akce' &&
    Number.isInteger(p.schema) &&
    typeof p.createdAt === 'string' &&
    !!p.tables &&
    BACKUP_TABLES.every(
      (t) => Array.isArray(p.tables[t]) && p.tables[t].every((r) => r !== null && typeof r === 'object' && !Array.isArray(r)),
    );
  if (!ok) throw new BackupError('bozuk', 'Yedeğin içi okunamadı.');
  if (p.schema > maxSchema)
    throw new BackupError('yeni-surum', "Bu yedek Akçe'nin daha yeni bir sürümüyle alınmış. Önce uygulamayı güncelle.");
  return p;
}

export type BackupSummary = { createdAt: string; accounts: number; transactions: number; budgets: number; recurring: number };

export function backupSummary(p: BackupPayload): BackupSummary {
  return {
    createdAt: p.createdAt,
    accounts: p.tables.accounts.length,
    transactions: p.tables.transactions.length,
    budgets: p.tables.budgets.length,
    recurring: p.tables.recurring.length,
  };
}

async function deriveKey(password: string, salt: Uint8Array, k: { N: number; r: number; p: number }, onProgress?: (p: number) => void) {
  return scryptAsync(utf8Encode(password.normalize('NFC')), salt, { N: k.N, r: k.r, p: k.p, dkLen: 32, asyncTick: 20, onProgress });
}

/** Başlığın sabit sıralı metni: şifrelemeye bağlanan ek veri. */
function aad(h: {
  format: string;
  v: number;
  kdf: { name: string; N: number; r: number; p: number; salt: string };
  cipher: string;
}): Uint8Array {
  return utf8Encode(JSON.stringify([h.format, h.v, h.kdf.name, h.kdf.N, h.kdf.r, h.kdf.p, h.kdf.salt, h.cipher]));
}

// --- UTF-8 ve base64: Hermes'te TextDecoder/atob her sürümde yok, bağımlılıksız yazıldı. ---

export function utf8Encode(s: string): Uint8Array {
  const out: number[] = [];
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

export function utf8Decode(b: Uint8Array): string {
  const parts: string[] = [];
  let chunk: number[] = [];
  for (let i = 0; i < b.length; ) {
    const x = b[i];
    let c: number;
    if (x < 0x80) {
      c = x;
      i += 1;
    } else if (x >> 5 === 6) {
      c = ((x & 31) << 6) | (b[i + 1] & 63);
      i += 2;
    } else if (x >> 4 === 14) {
      c = ((x & 15) << 12) | ((b[i + 1] & 63) << 6) | (b[i + 2] & 63);
      i += 3;
    } else {
      c = ((x & 7) << 18) | ((b[i + 1] & 63) << 12) | ((b[i + 2] & 63) << 6) | (b[i + 3] & 63);
      i += 4;
    }
    chunk.push(c);
    if (chunk.length >= 8192) {
      parts.push(String.fromCodePoint(...chunk));
      chunk = [];
    }
  }
  parts.push(String.fromCodePoint(...chunk));
  return parts.join('');
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX = new Map([...B64].map((c, i) => [c, i]));

export function toBase64(b: Uint8Array): string {
  const out: string[] = [];
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    out.push(B64[(n >> 18) & 63], B64[(n >> 12) & 63], i + 1 < b.length ? B64[(n >> 6) & 63] : '=', i + 2 < b.length ? B64[n & 63] : '=');
  }
  return out.join('');
}

export function fromBase64(s: string): Uint8Array {
  const clean = s.replace(/[\s=]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const v = [0, 1, 2, 3].map((j) => {
      const ch = clean[i + j];
      if (ch === undefined) return 0;
      const x = B64_INDEX.get(ch);
      if (x === undefined) throw new BackupError('bozuk', 'Bu dosya bir Akçe yedeği değil.');
      return x;
    });
    const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3];
    out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}
