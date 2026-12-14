/**
 * Web yalnızca geliştirme ön izlemesi içindir (web sürümü Aşama 4'te).
 * Tarayıcıda güvenli kasa yok: burada localStorage kullanılır ve hiçbir şey şifrelenmez.
 */
export const secureGet = async (key: string) => globalThis.localStorage?.getItem(key) ?? null;
export const secureSet = async (key: string, value: string) => globalThis.localStorage?.setItem(key, value);
export const secureDelete = async (key: string) => globalThis.localStorage?.removeItem(key);
