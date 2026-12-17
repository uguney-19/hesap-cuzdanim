import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';

import { localDate } from '@/lib/ledger';
import { parseInvoiceQr, sellerMemory, type QrParse } from '@/lib/qr-invoice';
import { groupRows, noteMerchant, parseReceipt } from '@/lib/receipt';
import { compressImage, readImage, type ReceiptPhoto } from '@/ocr/ocr';
import { useAppState } from '@/state/app-state';

export type ScanSource = 'kamera' | 'galeri';

/** Fişten ya da karekoddan okunanlar; form bunlarla doldurulur, kullanıcı kontrol edip kaydeder. */
export type ScanGuess = {
  from: 'karekod' | 'fis';
  amountKurus: number;
  date: string | null;
  note: string | null;
  category: string | null;
  /** Yalnızca fişte: tutardan emin değiliz. */
  unsure: boolean;
  sellerId: string | null;
  docId: string | null;
  docLabel: string | null;
  refund: boolean;
};
/**
 * raw: fotoğraftan okunan yazı (satır satır); kullanıcı yanlış okumayı bildirmek için paylaşabilir.
 * photo: fişin küçültülmüş görüntüsü; işlem kaydedilince onunla birlikte veritabanına yazılır.
 */
export type ScanResult =
  | { ok: true; guess: ScanGuess; raw?: string; photo?: ReceiptPhoto | null }
  | { ok: false; message: string; raw?: string; photo?: ReceiptPhoto | null }
  | null;

export function qrProblemText(r: Extract<QrParse, { ok: false }>): string {
  switch (r.problem) {
    case 'baglanti':
      return 'Bu karekodda yalnızca bir bağlantı var, tutar yok. Fişin fotoğrafını çekerek okutabilirsin.';
    case 'doviz':
      return `Bu fatura ${r.currency} cinsinden. Tutarı TL olarak elle gir.`;
    case 'tutar-yok':
      return 'Karekodda tutar bulunamadı.';
    default:
      return 'Bu bir fatura karekodu değil. e-Arşiv, e-Fatura ya da e-Adisyon karekodunu okut.';
  }
}

/** Fiş fotoğrafı ve fatura karekodu: cihazda okunur, hiçbir yere gönderilmez. */
export function useReceiptScan() {
  const { allowLeave, transactions } = useAppState();
  const [busy, setBusy] = useState(false);
  const expenses = transactions.filter((t) => t.kind === 'gider');

  /** Karekod metninden form verisi. extra: aynı fotoğraftaki yazıdan çıkan açıklama (işyeri - ürün) ve kategori. */
  const qrToGuess = (
    raw: string,
    extra?: { note: string | null; category: string | null },
  ): { guess: ScanGuess } | { problem: Extract<QrParse, { ok: false }> } => {
    const r = parseInvoiceQr(raw, localDate());
    if (!r.ok) return { problem: r };
    const q = r.qr;
    const known = sellerMemory(q.sellerId, transactions);
    return {
      guess: {
        from: 'karekod',
        amountKurus: q.amountKurus,
        date: q.date,
        // Fotoğraftaki açıklama (ürünlerle) önce; yoksa aynı vergi numarasının bilinen işyeri adı.
        note: extra?.note ?? noteMerchant(known?.note ?? null),
        category: q.refund ? 'iade' : (known?.category ?? extra?.category ?? null),
        unsure: false,
        sellerId: q.sellerId,
        docId: q.docId,
        docLabel: q.docLabel,
        refund: q.refund,
      },
    };
  };

  /** Canlı taramada okunan karekod. */
  const fromQr = (raw: string): ScanResult => {
    const r = qrToGuess(raw);
    return 'guess' in r ? { ok: true, guess: r.guess } : { ok: false, message: qrProblemText(r.problem) };
  };

  const scanPhoto = async (source: ScanSource): Promise<ScanResult> => {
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
      // Yazı okunurken saklanacak küçük kopya da hazırlanır.
      const [{ lines, codes }, photo] = await Promise.all([readImage(uri), compressImage(uri)]);
      const raw = groupRows(lines).join('\n');
      const history = expenses.map((t) => ({ note: t.note, category: t.category }));
      const guess = parseReceipt(lines, localDate(), history);
      // Fatura karekodu varsa tutar ve tarih ondan (kesin); işyeri adı yazıdan.
      let qrProblem: Extract<QrParse, { ok: false }> | null = null;
      for (const code of codes) {
        const r = qrToGuess(code, { note: guess.note, category: guess.category });
        if ('guess' in r) return { ok: true, guess: r.guess, raw, photo };
        // Fiş üstünde başka karekod (bağlantı, ödeme) olabilir: yalnızca faturaya ait sorunları söyle.
        if (r.problem.problem === 'doviz' || r.problem.problem === 'tutar-yok') qrProblem ??= r.problem;
      }
      if (qrProblem) return { ok: false, message: qrProblemText(qrProblem), raw, photo };
      if (guess.amountKurus === null) {
        return {
          ok: false,
          raw,
          photo: lines.length === 0 ? null : photo,
          message:
            lines.length === 0
              ? 'Fotoğrafta yazı bulunamadı. Fişi düz, aydınlık ve yakından çekmeyi dene.'
              : 'Fişte toplam tutar bulunamadı. Daha yakından çekmeyi dene ya da tutarı elle gir.',
        };
      }
      return {
        ok: true,
        raw,
        photo,
        guess: {
          from: 'fis',
          amountKurus: guess.amountKurus,
          date: guess.date,
          note: guess.note,
          category: guess.category,
          unsure: guess.confidence === 'dusuk',
          sellerId: null,
          docId: null,
          docLabel: null,
          refund: false,
        },
      };
    } catch {
      return { ok: false, message: 'Fiş okunamadı. Tekrar dene ya da tutarı elle gir.' };
    } finally {
      setBusy(false);
    }
  };

  return { scanPhoto, fromQr, busy };
}
