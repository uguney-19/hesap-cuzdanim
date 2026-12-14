import * as Crypto from 'expo-crypto';

import { secureDelete, secureGet, secureSet } from './secure';

const KEY = 'akce.lock';
const FREE_ATTEMPTS = 5;
const BASE_LOCK_MS = 30_000;
const MAX_LOCK_MS = 15 * 60_000;

type LockRecord = {
  salt: string;
  hash: string;
  biometric: boolean;
  failed: number;
  lockedUntil: number;
};

export type VerifyResult =
  | { ok: true }
  | { ok: false; attemptsLeft: number; lockedUntil: number };

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * PIN düz metin saklanmaz; tuzlanmış SHA-256 özeti güvenli kasada durur.
 * 4 haneli bir PIN'in özeti tek başına deneme-yanılmaya dayanmaz: asıl koruma kasanın
 * kendisi (Keystore) ve aşağıdaki artan bekleme süresi.
 */
const hashPin = (salt: string, pin: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `akce:${salt}:${pin}`);

async function read(): Promise<LockRecord | null> {
  const raw = await secureGet(KEY);
  return raw ? (JSON.parse(raw) as LockRecord) : null;
}
const write = (r: LockRecord) => secureSet(KEY, JSON.stringify(r));

export async function hasPin(): Promise<boolean> {
  return (await read()) !== null;
}

export async function savePin(pin: string, biometric: boolean): Promise<void> {
  const salt = toHex(await Crypto.getRandomBytesAsync(16));
  await write({ salt, hash: await hashPin(salt, pin), biometric, failed: 0, lockedUntil: 0 });
}

export async function getBiometricPref(): Promise<boolean> {
  return (await read())?.biometric ?? false;
}

export async function setBiometricPref(v: boolean): Promise<void> {
  const r = await read();
  if (r) await write({ ...r, biometric: v });
}

/** Şu an bekleme süresindeyse bitiş zamanı (ms), değilse 0. */
export async function lockedUntil(): Promise<number> {
  const r = await read();
  return r && r.lockedUntil > Date.now() ? r.lockedUntil : 0;
}

export async function verifyPin(pin: string, now = Date.now()): Promise<VerifyResult> {
  const r = await read();
  if (!r) return { ok: false, attemptsLeft: 0, lockedUntil: 0 };
  if (r.lockedUntil > now) return { ok: false, attemptsLeft: 0, lockedUntil: r.lockedUntil };

  if ((await hashPin(r.salt, pin)) === r.hash) {
    await write({ ...r, failed: 0, lockedUntil: 0 });
    return { ok: true };
  }

  const failed = r.failed + 1;
  const over = failed - FREE_ATTEMPTS;
  const until = over >= 0 ? now + Math.min(BASE_LOCK_MS * 2 ** over, MAX_LOCK_MS) : 0;
  await write({ ...r, failed, lockedUntil: until });
  return { ok: false, attemptsLeft: Math.max(FREE_ATTEMPTS - failed, 0), lockedUntil: until };
}

/** Başarılı biyometrik girişte yanlış PIN sayacını sıfırla. */
export async function resetFailures(): Promise<void> {
  const r = await read();
  if (r && (r.failed || r.lockedUntil)) await write({ ...r, failed: 0, lockedUntil: 0 });
}

export const clearPin = () => secureDelete(KEY);
