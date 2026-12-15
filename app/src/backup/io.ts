import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { BACKUP_MIME } from '@/lib/backup';

/** Yedek dosyasından büyük bir şey seçilirse belleğe alınmaz. */
const MAX_BYTES = 50 * 1024 * 1024;

/**
 * Şifreli yedeği önbelleğe yazar ve paylaşım sayfasını açar (Drive, Dosyalar, e-posta…).
 * Dosya önbellekte kalır (şifreli); bir sonraki yedekte üzerine yazılır.
 */
export async function shareBackup(name: string, text: string): Promise<void> {
  await shareTextFile(name, text, BACKUP_MIME, 'Yedeği kaydet');
}

/** Metin dosyasını önbelleğe yazıp paylaşım sayfasını açar (yedek, CSV). */
export async function shareTextFile(name: string, text: string, mimeType: string, dialogTitle: string): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Bu cihazda paylaşım açılamıyor.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}

/** Dosya seçtirir; vazgeçilirse null. */
export async function pickBackup(): Promise<{ name: string; text: string } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  if ((a.size ?? 0) > MAX_BYTES) throw new Error('Dosya çok büyük; bu bir Akçe yedeği değil.');
  const file = new File(a.uri);
  const text = await file.text();
  return { name: a.name, text };
}
