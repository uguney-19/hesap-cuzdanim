import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/tx-row';
import { AppText } from '@/components/ui';
import { Colors } from '@/constants/theme';

/** Taksit takvimi, ödeme takvimi ve bütçe sonraki dilimlerde buraya gelecek. */
export default function Planla() {
  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="heading" accessibilityRole="header">Planla</AppText>
        <EmptyState
          image={require('@/assets/images/illustrations/06-takvim.png')}
          title="Yaklaşan ödeme yok"
          text="Kart son ödeme günleri, taksitler ve düzenli ödemeler eklendiğinde burada görünecek."
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 16 },
});
