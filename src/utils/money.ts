/** All money in the app is integer minor units (piasters). 100 piasters = 1 ج.م. */

const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g;

/** Accepts Western, Arabic-Indic (٠-٩) and Persian digits, and both "." and "٫" decimals. */
export function normalizeDigits(input: string): string {
  return input
    .replace(ARABIC_DIGITS, (d) => String((d.charCodeAt(0) & 0xf) % 10))
    .replace(/[٫،,]/g, (c) => (c === '٫' ? '.' : ''))
    .trim();
}

/** "1,250.5" | "١٢٥٠٫٥" → 125050. Returns null when not a valid positive amount. */
export function parseAmountToMinor(input: string): number | null {
  const s = normalizeDigits(input);
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  const minor = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return Number.isSafeInteger(minor) ? minor : null;
}

export function minorToInput(minor: number): string {
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return frac ? `${whole}.${String(frac).padStart(2, '0').replace(/0$/, '')}` : String(whole);
}

function group(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * 125050 → "1,250.50 ج.م". Uses Western digits on purpose — easier to scan for amounts
 * and consistent with Egyptian bank / wallet apps. Piasters are hidden when zero.
 */
export function formatMoney(minor: number, opts: { sign?: boolean; currency?: boolean } = {}): string {
  const { sign = false, currency = true } = opts;
  const abs = Math.abs(Math.trunc(minor));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const body = frac ? `${group(whole)}.${String(frac).padStart(2, '0')}` : group(whole);
  const prefix = minor < 0 ? '-' : sign && minor > 0 ? '+' : '';
  // \u200F (RLM) keeps the sign attached to the number inside RTL text.
  return `\u200F${prefix}${body}${currency ? ' ج.م' : ''}`;
}
