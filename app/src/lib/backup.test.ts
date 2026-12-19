import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';

import * as B from './backup.ts';

const rand = (n: number) => new Uint8Array(randomBytes(n));
const payload: B.BackupPayload = {
  app: 'akce',
  schema: 9,
  createdAt: '2026-12-14T18:30:00.000Z',
  tables: {
    accounts: [{ id: 'a1', type: 'kart', name: 'Bonus Kartım', amount_kurus: 50_000_00, statement_day: 28, due_day: 7 }],
    transactions: [
      {
        id: 't1',
        account_id: 'a1',
        to_account_id: null,
        kind: 'gider',
        amount_kurus: 12_000_00,
        category: 'market',
        note: 'Çiğköfte & şarküteri 🧾',
        date: '2026-06-10',
        created_at: '2026-06-10T10:00:00Z',
        installments: 12,
        paid_installments: 6,
      },
    ],
    categories: [{ id: 'k-1', kind: 'gider', label: 'Kedi', icon: 'M0 0', archived: 0, created_at: '2026-12-01T00:00:00Z' }],
    receipt_photos: [{ tx_id: 't1', mime: 'image/jpeg', width: 600, height: 1600, data: '/9j/4AAQSkZJRg==', created_at: '2026-06-10T10:00:01Z' }],
    recurring: [],
    budgets: [{ category: 'market', limit_kurus: 8_000_00 }],
    goals: [{ id: 'g1', name: 'Tatil', icon: 'tatil', target_kurus: 60_000_00, due_date: '2027-06-18', account_id: null, done_at: null, created_at: '2026-12-01T00:00:00Z' }],
    goal_moves: [{ id: 'm1', goal_id: 'g1', amount_kurus: 5_000_00, date: '2026-12-15', created_at: '2026-12-15T09:00:00Z' }],
    settings: [{ key: 'hideAmounts', value: '1' }],
  },
};

test('utf8 and base64 match the platform encoders', () => {
  for (const s of ['', 'a', 'ab', 'abc', 'İğüşöç ĞÜŞÖÇ ı', '₺ 🧾 €', 'x'.repeat(10_000)]) {
    const bytes = B.utf8Encode(s);
    assert.deepEqual(Buffer.from(bytes), Buffer.from(s, 'utf8'));
    assert.equal(B.utf8Decode(bytes), s);
    assert.equal(B.toBase64(bytes), Buffer.from(s, 'utf8').toString('base64'));
    assert.deepEqual(Buffer.from(B.fromBase64(B.toBase64(bytes))), Buffer.from(bytes));
  }
});

test('round trip with the right password; summary counts rows', async () => {
  const file = await B.encryptBackup(payload, 'kırmızı-elma-42', rand);
  assert.ok(!file.includes('Bonus') && !file.includes('market'), 'plaintext must not leak');
  const env = B.readEnvelope(file);
  assert.equal(env.kdf.N, 2 ** 16);
  const back = await B.decryptBackup(env, 'kırmızı-elma-42', 9);
  assert.deepEqual(back, payload);
  assert.deepEqual(B.backupSummary(back), { createdAt: payload.createdAt, accounts: 1, transactions: 1, budgets: 1, recurring: 0 });
  // Aynı veri, aynı parola: tuz ve nonce her seferinde yeni.
  assert.notEqual(await B.encryptBackup(payload, 'kırmızı-elma-42', rand), file);
});

test('wrong password, tampered header or data fail; foreign files are rejected', async () => {
  const file = await B.encryptBackup(payload, 'dogru-parola', rand);
  const env = B.readEnvelope(file);
  await assert.rejects(B.decryptBackup(env, 'yanlis-parola', 9), { code: 'parola' });
  // Başlıktaki maliyeti düşürmek: anahtar değişir, çözülmez.
  await assert.rejects(B.decryptBackup({ ...env, kdf: { ...env.kdf, N: 2 ** 15 } }, 'dogru-parola', 9), { code: 'parola' });
  const d = B.fromBase64(env.data);
  d[5] ^= 1;
  await assert.rejects(B.decryptBackup({ ...env, data: B.toBase64(d) }, 'dogru-parola', 9), { code: 'parola' });
  // Daha yeni şema: geri yüklenmez.
  await assert.rejects(B.decryptBackup(env, 'dogru-parola', 8), { code: 'yeni-surum' });

  assert.throws(() => B.readEnvelope('merhaba'), { code: 'bozuk' });
  assert.throws(() => B.readEnvelope('{"format":"baska"}'), { code: 'bozuk' });
  assert.throws(() => B.readEnvelope(JSON.stringify({ ...env, kdf: { ...env.kdf, N: 2 ** 30 } })), { code: 'bozuk' });
  assert.throws(() => B.readEnvelope(JSON.stringify({ ...env, v: 2 })), { code: 'yeni-surum' });
});

test('payload validation and password rules', () => {
  // v9 yedeğinde kategoriler tablosu yok: boş sayılır.
  const { categories: _c, ...old } = payload.tables;
  assert.deepEqual(B.validatePayload({ ...payload, schema: 9, tables: old } as never, 10).tables.categories, []);
  // v12 öncesi yedekte fiş görüntüleri yok: boş sayılır.
  const { receipt_photos: _p, ...noPhotos } = payload.tables;
  assert.deepEqual(B.validatePayload({ ...payload, schema: 11, tables: noPhotos } as never, 12).tables.receipt_photos, []);
  // v14 öncesi yedekte hedefler yok: boş sayılır.
  const { goals: _g, goal_moves: _m, ...noGoals } = payload.tables;
  const v13 = B.validatePayload({ ...payload, schema: 13, tables: noGoals } as never, 14);
  assert.deepEqual([v13.tables.goals, v13.tables.goal_moves], [[], []]);
  assert.throws(() => B.validatePayload({ ...payload, tables: { ...payload.tables, accounts: 'x' } } as never, 9), { code: 'bozuk' });
  assert.throws(() => B.validatePayload({ ...payload, app: 'baska' } as never, 9), { code: 'bozuk' });
  assert.equal(B.passwordProblem('kisa'), 'En az 8 karakter olmalı.');
  assert.equal(B.passwordProblem('aaaaaaaaaa'), 'Hep aynı karakter olmasın.');
  assert.equal(B.passwordProblem('12345678'), 'Yalnız rakamsa en az 12 hane olmalı.');
  assert.equal(B.passwordProblem('deniz feneri'), null);
  assert.equal(B.backupFileName('2026-12-14'), 'Akce-yedek-2026-12-14.akce');
});
