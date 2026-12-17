import assert from 'node:assert/strict';
import { test } from 'node:test';

import { backupReminder, backupReminderText, snoozeDate } from './backup-reminder.ts';

test('yedek hatırlatması: az işlemde yok, hiç yedek yoksa ya da 30 gün geçtiyse var, ertelemede yok', () => {
  assert.equal(backupReminder('2026-12-17', 5, null, null), null);
  assert.deepEqual(backupReminder('2026-12-17', 20, null, null), { kind: 'hic' });
  assert.equal(backupReminder('2026-12-17', 50, '2026-12-01T10:00:00Z', null), null);
  assert.deepEqual(backupReminder('2026-12-17', 50, '2026-11-17T23:00:00Z', null), { kind: 'eski', days: 30 });
  assert.equal(backupReminder('2026-12-17', 50, null, '2026-12-20'), null);
  assert.deepEqual(backupReminder('2026-12-20', 50, null, '2026-12-20'), { kind: 'hic' });
  assert.equal(snoozeDate('2026-12-25'), '2027-01-08');
  assert.match(backupReminderText({ kind: 'eski', days: 45 }), /45 gün önce/);
});
