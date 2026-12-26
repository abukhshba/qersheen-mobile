import * as LocalAuthentication from 'expo-local-authentication';

/** True when the phone has a fingerprint/face sensor AND the user has enrolled one. */
export async function biometricAvailable(): Promise<boolean> {
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch {
    return false;
  }
}

/** Fingerprint/face label for the UI, by what the phone supports. */
export async function biometricLabel(): Promise<string> {
  const types: LocalAuthentication.AuthenticationType[] = await LocalAuthentication.supportedAuthenticationTypesAsync().catch(() => []);
  const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
  const finger = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
  return face && !finger ? 'بصمة الوش' : 'البصمة';
}

/** Shows the system prompt. The fingerprint is checked by the OS; the app only learns yes/no. */
export async function confirmBiometric(promptMessage: string): Promise<boolean> {
  try {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'إلغاء',
      fallbackLabel: 'استخدم كلمة السر', // iOS
      disableDeviceFallback: true,       // the app's own password is the fallback, not the phone PIN
    });
    return res.success;
  } catch {
    return false;
  }
}
