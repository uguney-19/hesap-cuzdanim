import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Reminder } from '@/lib/reminders';

/** Yerel bildirimler (sunucu yok, hiçbir veri cihazdan çıkmaz). Web'de karşılığı notify.web.ts. */

const CHANNEL = 'hatirlatmalar';
export type Permission = 'granted' | 'denied' | 'undetermined';

let ready = false;

/** Uygulama açıkken gelen bildirim de gösterilsin; Android kanalı. Bir kez çalışır. */
export async function initNotifications(): Promise<void> {
  if (ready) return;
  ready = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Hatırlatmalar',
      description: 'Kart ödemeleri, hesap kesimi, bütçe ve günlük kayıt',
      importance: AndroidImportance.DEFAULT,
      lightColor: '#D6B676',
    });
  }
}

export async function permission(): Promise<{ status: Permission; canAskAgain: boolean }> {
  const p = await Notifications.getPermissionsAsync();
  return { status: p.status as Permission, canAskAgain: p.canAskAgain };
}

export async function requestPermission(): Promise<Permission> {
  await initNotifications();
  const p = await Notifications.requestPermissionsAsync();
  return p.status as Permission;
}

/** Planı baştan kurar: eskilerin hepsi silinir (hepsi bizim), yenileri tarihine kurulur. */
export async function syncReminders(list: Reminder[]): Promise<void> {
  await initNotifications();
  if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of list) {
    const [y, m, d] = r.date.split('-').map(Number);
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(y, m - 1, d, r.hour, r.minute), channelId: CHANNEL },
    });
  }
}

/** Hemen göster (bütçe uyarısı). */
export async function notifyNow(title: string, body: string): Promise<void> {
  await initNotifications();
  if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
  await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null });
}

/** Tüm veriler silinince bekleyen hatırlatmalar da gitsin. */
export async function cancelAll(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
