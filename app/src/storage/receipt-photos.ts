import type { SQLiteDatabase } from 'expo-sqlite';

/** Eski sürümlerde fişle birlikte saklanan görüntü: gri tonlu JPEG, base64. */
export type ReceiptPhoto = { data: string; width: number; height: number };


/**
 * İşleme bağlı fiş görüntüsü. Veritabanında (SQLCipher ile şifreli) durur, telefonun galerisine yazılmaz.
 * Ayrı tabloda: işlem listesi yüklenirken görüntüler belleğe alınmaz; işlem silinince görüntü de silinir.
 */
export async function saveReceiptPhoto(db: SQLiteDatabase, txId: string, p: ReceiptPhoto): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO receipt_photos (tx_id, mime, width, height, data) VALUES (?, ?, ?, ?, ?)',
    txId,
    'image/jpeg',
    p.width,
    p.height,
    p.data,
  );
}

export async function getReceiptPhoto(db: SQLiteDatabase, txId: string): Promise<ReceiptPhoto | null> {
  const r = await db.getFirstAsync<{ data: string; width: number; height: number }>(
    'SELECT data, width, height FROM receipt_photos WHERE tx_id = ?',
    txId,
  );
  return r ? { data: r.data, width: r.width, height: r.height } : null;
}

export async function deleteReceiptPhoto(db: SQLiteDatabase, txId: string): Promise<void> {
  await db.runAsync('DELETE FROM receipt_photos WHERE tx_id = ?', txId);
}
