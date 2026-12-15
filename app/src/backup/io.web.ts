import * as DocumentPicker from 'expo-document-picker';

const MAX_BYTES = 50 * 1024 * 1024;

/** Web ön izlemesi: dosyayı indirir. */
export async function shareBackup(name: string, text: string): Promise<void> {
  await shareTextFile(name, text, 'application/octet-stream', '');
}

export async function shareTextFile(name: string, text: string, mimeType: string, _dialogTitle: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function pickBackup(): Promise<{ name: string; text: string } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', base64: false });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  if ((a.size ?? 0) > MAX_BYTES) throw new Error('Dosya çok büyük; bu bir Akçe yedeği değil.');
  const text = a.file ? await a.file.text() : await (await fetch(a.uri)).text();
  return { name: a.name, text };
}
