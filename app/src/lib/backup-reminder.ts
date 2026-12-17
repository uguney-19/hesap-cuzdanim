/**
 * Yedek hatırlatması (saf). Ana sayfada kart olarak çıkar; bildirim değil.
 * - En az MIN_TX işlem varsa (boş uygulamada yedek istemek anlamsız),
 * - hiç yedek yoksa ya da son yedek DAYS günden eskiyse,
 * - kullanıcı "Sonra" dediyse SNOOZE_DAYS gün susar.
 */
export const BACKUP_MIN_TX = 20;
export const BACKUP_DAYS = 30;
export const BACKUP_SNOOZE_DAYS = 14;

export type BackupReminder = { kind: 'hic' } | { kind: 'eski'; days: number } | null;

const dayNo = (isoOrDate: string) => Math.floor(Date.UTC(+isoOrDate.slice(0, 4), +isoOrDate.slice(5, 7) - 1, +isoOrDate.slice(8, 10)) / 86_400_000);

/** today: yerel tarih (YYYY-AA-GG). lastBackupAt: ISO zaman. snoozeUntil: YYYY-AA-GG. */
export function backupReminder(today: string, txCount: number, lastBackupAt: string | null, snoozeUntil: string | null): BackupReminder {
  if (txCount < BACKUP_MIN_TX) return null;
  if (snoozeUntil && snoozeUntil > today) return null;
  if (!lastBackupAt) return { kind: 'hic' };
  const days = dayNo(today) - dayNo(lastBackupAt);
  return days >= BACKUP_DAYS ? { kind: 'eski', days } : null;
}

export function snoozeDate(today: string): string {
  const d = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10) + BACKUP_SNOOZE_DAYS));
  return d.toISOString().slice(0, 10);
}

export function backupReminderText(r: Exclude<BackupReminder, null>): string {
  return r.kind === 'hic'
    ? 'Henüz yedek almadın. Telefon kaybolur ya da bozulursa verilerin de gider.'
    : `Son yedeğin ${r.days} gün önce. Sonra eklediğin işlemler yedekte yok.`;
}
