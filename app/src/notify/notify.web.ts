import type { Reminder } from '@/lib/reminders';

/** Web ön izlemesinde bildirim yok; telefondaki davranış notify.ts'te. */
export type Permission = 'granted' | 'denied' | 'undetermined';
export const initNotifications = async () => {};
export const permission = async (): Promise<{ status: Permission; canAskAgain: boolean }> => ({ status: 'denied', canAskAgain: false });
export const requestPermission = async (): Promise<Permission> => 'denied';
export const syncReminders = async (_list: Reminder[]) => {};
export const notifyNow = async (_title: string, _body: string) => {};
export const cancelAll = async () => {};
