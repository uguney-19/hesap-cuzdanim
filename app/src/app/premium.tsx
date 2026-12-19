import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Glow } from '@/components/charts';
import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { buyLabel, perMonthText, perText, planTerms, savingPercent, type Plan } from '@/lib/premium';
import { usePremium } from '@/state/premium';

const CHECK = 'M5 12.5l4.5 4.5L19 7.5';

const FEATURES = [
  { title: 'Son 12 ay raporu', sub: 'Net durumunun bir yıllık seyri, ay ay gelir ve gider, birikim oranın.' },
  { title: 'Ana ekran aracı', sub: 'Bu ayın harcaması, bütçende kalan ve sıradaki ödeme; uygulamayı açmadan.' },
  { title: 'Altın, döviz ve fonda kâr/zarar', sub: 'Alış maliyetin, ortalama maliyet ve bugünkü fiyatla kâr/zararın; satışlardan elde ettiğin.' },
  { title: 'Paranın gerçek değeri', sub: 'Birikimin enflasyonu yendi mi; aynı para altında ya da dolarda olsaydı ne olurdu; gelirin fiyatlara yetişiyor mu.' },
  { title: 'Sınırsız birikim hedefi', sub: 'Ücretsiz sürümde aynı anda 2 hedef; Premium ile istediğin kadar, maaş gününde otomatik dağıtım.' },
  { title: 'Gelecek her Premium özelliği', sub: 'Aşağıdakiler geldikçe aboneliğine eklenir, fiyat değişmez.' },
  { title: 'Akçe’nin gelişmesine destek', sub: 'Reklam yok, verilerin satılmaz. Uygulama abonelerle ayakta durur.' },
];

const COMING = ['Google Drive’a otomatik şifreli yedek'];

export default function PremiumScreen() {
  return (
    <RequireUnlocked>
      <Premium />
    </RequireUnlocked>
  );
}

/** Akçe Premium: planlar, ücretsiz deneme ve abonelik durumu. Fiyatlar Google Play'den gelir. */
function Premium() {
  const p = usePremium();
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const plan = p.plans.find((x) => x.basePlanId === selected) ?? p.plans[0];
  const saving = savingPercent(p.plans);

  const buy = async () => {
    if (!plan) return;
    setError(null);
    setInfo(null);
    setError(await p.buy(plan));
  };
  const restore = async () => {
    setError(null);
    setInfo(null);
    const r = await p.restore();
    if (r.error) setError(r.error);
    else setInfo(r.status === 'var' ? 'Premium aboneliğin bulundu.' : r.status === 'beklemede' ? 'Ödemen onay bekliyor.' : 'Bu Google hesabında etkin Premium abonelik yok.');
  };
  const retry = async () => {
    setError(null);
    setError(await p.loadPlans());
  };

  return (
    <SafeAreaView style={styles.root}>
      <Glow x="90%" y="0%" r="80%" opacity={0.22} />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
        </Pressable>
        <View style={{ gap: 6 }}>
          <AppText variant="label" style={{ color: Colors.accent }}>
            AKÇE PREMIUM
          </AppText>
          <AppText variant="heading" accessibilityRole="header">
            {p.isPremium ? 'Premium üyesin' : 'Paranı daha az uğraşla takip et'}
          </AppText>
          <AppText variant="secondary">
            {p.isPremium
              ? 'Teşekkürler. Premium özellikleri bu Google hesabıyla giriş yaptığın her telefonda açık.'
              : 'Temel özellikler her zaman ücretsiz. Premium daha fazlasını açar.'}
          </AppText>
        </View>

        {p.status === 'beklemede' && (
          <View style={[styles.card, styles.notice]} accessibilityLiveRegion="polite">
            <AppText style={styles.title}>Ödemen onay bekliyor</AppText>
            <AppText style={styles.sub}>Google Play ödemeyi onaylayınca Premium kendiliğinden açılır.</AppText>
          </View>
        )}

        <View style={styles.card}>
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.feature}>
              <View style={styles.check}>
                <LineIcon d={CHECK} size={16} color={Colors.onAccent} strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText style={styles.title}>{f.title}</AppText>
                <AppText style={styles.sub}>{f.sub}</AppText>
              </View>
            </View>
          ))}
          <View style={styles.coming}>
            <AppText variant="label">YAKINDA PREMIUM’A EKLENECEK</AppText>
            {COMING.map((c) => (
              <AppText key={c} style={styles.sub}>
                • {c}
              </AppText>
            ))}
            <AppText style={styles.sub}>Eklendikçe aboneliğine ek ücret olmadan gelir.</AppText>
          </View>
        </View>

        {p.isPremium ? (
          <Button kind="outline" title="Aboneliği yönet" onPress={p.manage} />
        ) : !p.available ? (
          <AppText variant="secondary" style={styles.center}>
            Premium, Google Play’den yüklenen Android uygulamasında satın alınabilir.
          </AppText>
        ) : !p.plansLoaded ? (
          <AppText variant="secondary" style={styles.center}>
            Fiyatlar Google Play’den alınıyor…
          </AppText>
        ) : p.plans.length === 0 ? (
          <View style={{ gap: 10 }}>
            <AppText variant="secondary" style={styles.center}>
              Premium şu an Google Play’den alınamıyor. İnternet bağlantını kontrol edip tekrar dene.
            </AppText>
            <Button kind="outline" title="Tekrar dene" onPress={retry} disabled={p.busy} />
          </View>
        ) : (
          <View style={{ gap: 10 }} accessibilityRole="radiogroup">
            {p.plans.map((x) => (
              <PlanCard key={x.basePlanId} plan={x} on={x === plan} saving={x.kind === 'yillik' ? saving : null} onPress={() => setSelected(x.basePlanId)} />
            ))}
            {plan && (
              <>
                <Button title={p.busy ? 'Google Play açılıyor…' : buyLabel(plan)} onPress={buy} disabled={p.busy} style={{ marginTop: 6 }} />
                <AppText style={[styles.sub, styles.center]}>{planTerms(plan)} Ödeme Google Play hesabından alınır.</AppText>
              </>
            )}
          </View>
        )}

        {error && (
          <AppText style={[styles.error, styles.center]} accessibilityLiveRegion="polite">
            {error}
          </AppText>
        )}
        {info && (
          <AppText style={[styles.sub, styles.center]} accessibilityLiveRegion="polite">
            {info}
          </AppText>
        )}
        {p.available && (
          <Pressable accessibilityRole="button" onPress={restore} disabled={p.busy} style={styles.link}>
            <AppText style={styles.linkText}>Satın alımları geri yükle</AppText>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function PlanCard({ plan, on, saving, onPress }: { plan: Plan; on: boolean; saving: number | null; onPress: () => void }) {
  const monthly = perMonthText(plan);
  const name = plan.kind === 'yillik' ? 'Yıllık' : plan.kind === 'aylik' ? 'Aylık' : 'Abonelik';
  const badges = [plan.trial ? 'Ücretsiz deneme' : null, saving ? `%${saving} tasarruf` : null].filter((b): b is string => !!b);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${name}, ${plan.price} / ${perText(plan.period)}${monthly ? `, aylık ${monthly}` : ''}${badges.length ? `, ${badges.join(', ')}` : ''}`}
      onPress={onPress}
      style={[styles.plan, on && styles.planOn]}>
      <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.planHead}>
          <AppText style={styles.title}>{name}</AppText>
          {badges.map((b) => (
            <View key={b} style={styles.badge}>
              <AppText style={styles.badgeText}>{b}</AppText>
            </View>
          ))}
        </View>
        {monthly && <AppText style={styles.sub}>Aylık {monthly}</AppText>}
      </View>
      <AppText style={styles.price}>
        {plan.price}
        <AppText style={styles.sub}> / {perText(plan.period)}</AppText>
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 18, paddingBottom: 40 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: Radius.card, backgroundColor: Colors.surface1, padding: 16, gap: 14 },
  notice: { borderWidth: 1, borderColor: Colors.warning, gap: 4 },
  feature: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  check: { width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  coming: { gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.surface2 },
  title: { fontFamily: Fonts.semibold, fontSize: 15 },
  sub: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  center: { textAlign: 'center' },
  error: { fontSize: 14, color: Colors.expense },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 72,
    padding: 14,
    borderRadius: Radius.card,
    backgroundColor: Colors.surface1,
    borderWidth: 1.5,
    borderColor: Colors.surface2,
  },
  planOn: { borderColor: Colors.accent },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.line, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: Colors.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.accent },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.chip, backgroundColor: Colors.surface2 },
  badgeText: { fontSize: 11, fontFamily: Fonts.bold, color: Colors.accent },
  price: { fontFamily: Fonts.bold, fontSize: 16 },
  link: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 12 },
  linkText: { fontSize: 13, color: Colors.accent, textDecorationLine: 'underline' },
});
