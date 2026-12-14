import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as R from './report.ts';

const tx = (id: string, kind: 'gider' | 'gelir' | 'transfer', amountKurus: number, category: string, date: string, installments = 1) => ({
  id,
  accountId: 'k',
  toAccountId: kind === 'transfer' ? 'b' : null,
  kind,
  amountKurus,
  category,
  date,
  createdAt: date + 'T10:00:00Z',
  installments,
});

const txs = [
  tx('1', 'gider', 5_840_00, 'market', '2026-12-03'),
  tx('2', 'gider', 980_00, 'abonelik', '2026-12-05'),
  tx('3', 'gider', 2_150_00, 'restoran', '2026-12-09'),
  tx('4', 'gelir', 30_000_00, 'maas', '2026-12-01'),
  tx('5', 'transfer', 10_000_00, 'transfer', '2026-12-02'),
  // 12 taksitli telefon: her ay 3.100 ₺
  tx('6', 'gider', 37_200_00, 'teknoloji', '2026-11-15', 12),
  tx('7', 'gider', 6_000_00, 'market', '2026-11-10'),
  tx('8', 'gider', 5_000_00, 'market', '2026-10-10'),
  tx('9', 'gider', 1_200_00, 'restoran', '2026-10-20'),
];

test('spendTrend: installments by share, oldest first, transfers and income excluded', () => {
  const t = R.spendTrend(txs, '2026-12', 3);
  assert.deepEqual(t, [
    { month: '2026-10', kurus: 6_200_00 },
    { month: '2026-11', kurus: 9_100_00 },
    { month: '2026-12', kurus: 12_070_00 },
  ]);
  // Ocak'ta yalnızca taksit payı var.
  assert.equal(R.spendTrend(txs, '2027-01', 1)[0].kurus, 3_100_00);
});

test('trendAverage: only finished months with spending', () => {
  const t = R.spendTrend(txs, '2026-12', 6);
  assert.equal(R.trendAverage(t, '2026-12'), 7_650_00); // (6.200 + 9.100) / 2
  assert.equal(R.trendAverage(R.spendTrend(txs, '2026-12', 1), '2026-12'), null);
});

test('trendInsight wording', () => {
  assert.equal(R.trendInsight({ month: '2026-11', kurus: 9_100_00 }, 7_650_00, '2026-12'), "Kasım'da ortalamanın 1.450 ₺ üstünde harcadın.");
  assert.equal(R.trendInsight({ month: '2026-10', kurus: 6_200_00 }, 7_650_00, '2026-12'), "Ekim'de ortalamanın 1.450 ₺ altında kaldın.");
  assert.equal(R.trendInsight({ month: '2026-10', kurus: 7_700_00 }, 7_650_00, '2026-12'), "Ekim'de ortalamaya yakın harcadın.");
  assert.equal(R.trendInsight({ month: '2026-12', kurus: 6_120_00 }, 7_650_00, '2026-12'), "Aralık henüz bitmedi; bugüne kadar ortalamanın %80'i harcandı.");
  assert.equal(R.trendInsight({ month: '2026-12', kurus: 12_070_00 }, 7_650_00, '2026-12'), 'Aralık henüz bitmedi ama ortalamayı 4.420 ₺ geçti.');
  assert.equal(R.trendInsight({ month: '2026-12', kurus: 1 }, null, '2026-12'), 'Ortalama için en az bir ayın tamamlanması gerekiyor.');
  assert.equal(R.trendInsight({ month: '2026-05', kurus: 0 }, 7_650_00, '2026-12'), "Mayıs'ta gider kaydı yok.");
});

test('categoryBreakdown: sorted, rest folded into Diğer', () => {
  const b = R.categoryBreakdown(txs, '2026-12');
  assert.deepEqual(
    b.map((x) => [x.category, x.kurus]),
    [['market', 5_840_00], ['teknoloji', 3_100_00], ['restoran', 2_150_00], ['abonelik', 980_00]],
  );
  assert.ok(Math.abs(b.reduce((s, x) => s + x.share, 0) - 1) < 1e-9);

  const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'diger-gider'].map((c, i) => tx(c, 'gider', (10 - i) * 100_00, c, '2026-12-01'));
  const folded = R.categoryBreakdown(many, '2026-12', 6);
  assert.deepEqual(
    folded.map((x) => [x.category, x.kurus]),
    [['a', 1000_00], ['b', 900_00], ['c', 800_00], ['d', 700_00], ['e', 600_00], ['diger-gider', 500_00 + 400_00 + 300_00]],
  );
  assert.deepEqual(R.categoryBreakdown(txs, '2028-01'), []);
});

test('biggestIncrease and categoryInsight', () => {
  const label = (c: string) => ({ market: 'Market', restoran: 'Restoran & Kafe', teknoloji: 'Teknoloji', abonelik: 'Abonelikler' })[c] ?? c;
  // Aralık vs Kasım: restoran +2.150, abonelik +980, market −160, teknoloji 0.
  assert.deepEqual(R.biggestIncrease(txs, '2026-12'), { category: 'restoran', deltaKurus: 2_150_00 });
  assert.equal(R.categoryInsight([], R.biggestIncrease(txs, '2026-12'), label), "Restoran & Kafe'de geçen aydan 2.150 ₺ fazla harcadın.");
  // İlk ayda karşılaştırma yok; en büyük pay söylenir.
  assert.equal(R.biggestIncrease(txs, '2026-10'), null);
  const shares = R.categoryBreakdown(txs, '2026-10');
  assert.equal(R.categoryInsight(shares, null, label), "En büyük pay Market: giderin %81'i.");
});

test('monthBalance and balanceInsight', () => {
  const b = R.monthBalance(txs, '2026-12');
  assert.deepEqual(b, { gelirKurus: 30_000_00, giderKurus: 12_070_00, netKurus: 17_930_00 });
  assert.equal(R.balanceInsight(b), "Gelirinin %40'ı harcandı; 17.930 ₺ arttı.");
  assert.equal(R.balanceInsight(R.monthBalance(txs, '2026-11')), 'Bu ay gelir kaydı yok. Maaşını eklersen ne kadarının kaldığını gösterebiliriz.');
  assert.equal(R.balanceInsight({ gelirKurus: 10_000_00, giderKurus: 12_500_00, netKurus: -2_500_00 }), "Gider gelirden 2.500 ₺ fazla. Yaklaşan taksitlere Planla'dan bakabilirsin.");
  assert.equal(R.balanceInsight({ gelirKurus: 0, giderKurus: 0, netKurus: 0 }), 'Bu ay için kayıt yok.');
});

test('withLocative: vowel harmony and hard consonants', () => {
  const cases: [string, string][] = [
    ['Market', "Market'te"],
    ['Restoran & Kafe', "Restoran & Kafe'de"],
    ['Ulaşım', "Ulaşım'da"],
    ['Akaryakıt', "Akaryakıt'ta"],
    ['Faturalar', "Faturalar'da"],
    ['Kira', "Kira'da"],
    ['Sağlık', "Sağlık'ta"],
    ['Eğitim', "Eğitim'de"],
    ['Giyim', "Giyim'de"],
    ['Teknoloji', "Teknoloji'de"],
    ['Eğlence', "Eğlence'de"],
    ['Abonelikler', "Abonelikler'de"],
    ['Seyahat', "Seyahat'te"],
    ['Hediye', "Hediye'de"],
    ['Diğer', "Diğer'de"],
  ];
  for (const [w, want] of cases) assert.equal(R.withLocative(w), want);
});
