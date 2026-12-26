import { Alert } from 'react-native';

/**
 * Upgrade entry point. Wire this to your billing flow (Google Play Billing / App Store IAP,
 * or Paymob / Fawry / wallet checkout for web-based subscriptions) — the backend already
 * models plans via the `subscriptions` table (plan=pro, ends_at, provider, provider_ref).
 */
export function openUpgrade() {
  Alert.alert(
    'قرشين برو',
    'الاشتراك الشهري بسعر رمزي. الدفع عن طريق فودافون كاش وفوري والكروت هيكون متاح قريباً جداً.',
    [{ text: 'تمام' }],
  );
}
