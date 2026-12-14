import assert from 'node:assert/strict';
import { test } from 'node:test';
import { budgetInsight, formatKurus } from './budget.ts';
import { formatPlain, formatTL, MASK } from './money.ts';
import { balanceInsight, categoryInsight, trendInsight } from './report.ts';

// "Tutarları gizle": ekranlar useMoney()'den maskeli biçimlendirici alır; içgörüler onu kullanmalı.
const masked = () => MASK;

test('hide amounts: insights use the injected formatter, never leak amounts', () => {
  assert.equal(balanceInsight({ gelirKurus: 30_000_00, giderKurus: 12_070_00, netKurus: 17_930_00 }, masked), "Gelirinin %40'ı harcandı; ••• ₺ arttı.");
  assert.equal(trendInsight({ month: '2026-11', kurus: 9_100_00 }, 7_650_00, '2026-12', masked), "Kasım'da ortalamanın ••• ₺ üstünde harcadın.");
  assert.equal(categoryInsight([], { category: 'market', deltaKurus: 500_00 }, () => 'Market', masked), "Market'te geçen aydan ••• ₺ fazla harcadın.");
  const s = { rows: [{ category: 'market', limitKurus: 100_00, spentKurus: 150_00, ratio: 1.5, state: 'asti' as const }], limitKurus: 100_00, spentKurus: 150_00, unbudgetedKurus: 0, state: 'asti' as const, daysLeft: 10, perDayKurus: 0 };
  assert.ok(!/\d{2}/.test(budgetInsight(s, () => 'Market', masked)));
});

test('formatters stay pure; input format is never masked', () => {
  assert.equal(formatTL(12_450.75), '12.450,75 ₺');
  assert.equal(formatKurus(1_245_075), '12.450,75 ₺');
  assert.equal(formatPlain(186_350.5), '186.350,50');
});
