import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';

import { localDate } from '@/lib/ledger';
import { parseReceipt, type ReceiptGuess } from '@/lib/receipt';
import { recognizeText } from '@/ocr/ocr';
import { useAppState } from '@/state/app-state';

export type ScanSource = 'kamera' | 'galeri';
export type ScanResult = { ok: true; guess: ReceiptGuess } | { ok: false; message: string } | null;

/** Fişi fotoğraftan okur: fotoğraf seç/çek → cihazda yazıya çevir → tutar, tarih, işyeri, kategori tahmini. */
export function useReceiptScan() {
  const { allowLeave, transactions } = useAppState();
  const [busy, setBusy] = useState(false);

  const scan = async (source: ScanSource): Promise<ScanResult> => {
    // Kamera/galeri uygulamadan çıkmak sayılır: dönüşte kilit ekranı açılmasın.
    allowLeave();
    let uri: string;
    try {
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
      if (source === 'kamera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          return {
            ok: false,
            message: perm.canAskAgain
              ? 'Kamera izni verilmedi.'
              : 'Kamera izni kapalı. Telefon ayarlarından açabilir ya da galeriden seçebilirsin.',
          };
        }
      }
      const res = source === 'kamera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (res.canceled || !res.assets[0]) return null;
      uri = res.assets[0].uri;
    } catch {
      return {
        ok: false,
        message: source === 'kamera' ? 'Kamera açılamadı. Fişin fotoğrafını çekip galeriden seçebilirsin.' : 'Fotoğraf açılamadı.',
      };
    }

    setBusy(true);
    try {
      const lines = await recognizeText(uri);
      const history = transactions.filter((t) => t.kind === 'gider').map((t) => ({ note: t.note, category: t.category }));
      const guess = parseReceipt(lines, localDate(), history);
      if (guess.amountKurus === null) {
        return {
          ok: false,
          message:
            lines.length === 0
              ? 'Fotoğrafta yazı bulunamadı. Fişi düz, aydınlık ve yakından çekmeyi dene.'
              : 'Fişte toplam tutar bulunamadı. Daha yakından çekmeyi dene ya da tutarı elle gir.',
        };
      }
      return { ok: true, guess };
    } catch {
      return { ok: false, message: 'Fiş okunamadı. Tekrar dene ya da tutarı elle gir.' };
    } finally {
      setBusy(false);
    }
  };

  return { scan, busy };
}
