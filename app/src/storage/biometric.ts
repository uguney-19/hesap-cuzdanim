import * as LocalAuthentication from 'expo-local-authentication';

export async function biometricAvailable(): Promise<boolean> {
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch {
    return false;
  }
}

let inFlight: Promise<boolean> | null = null;

/** Yalnızca biyometri; cihaz PIN'ine düşmez, yedek Akçe PIN'i. Aynı anda iki istem açılmaz: süren istem paylaşılır. */
export function authenticateBiometric(): Promise<boolean> {
  inFlight ??= LocalAuthentication.authenticateAsync({
    promptMessage: "Akçe'yi aç",
    cancelLabel: 'PIN kullan',
    disableDeviceFallback: true,
    biometricsSecurityLevel: 'strong',
  })
    .then((r) => r.success)
    .catch(() => false)
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
