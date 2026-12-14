import * as LocalAuthentication from 'expo-local-authentication';

export async function biometricAvailable(): Promise<boolean> {
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch {
    return false;
  }
}

/** Yalnızca biyometri; cihaz PIN'ine düşmez, yedek Akçe PIN'i. */
export async function authenticateBiometric(): Promise<boolean> {
  const r = await LocalAuthentication.authenticateAsync({
    promptMessage: "Akçe'yi aç",
    cancelLabel: 'PIN kullan',
    disableDeviceFallback: true,
    biometricsSecurityLevel: 'strong',
  });
  return r.success;
}
