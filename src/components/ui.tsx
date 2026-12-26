import { Ionicons } from '@expo/vector-icons';
import { useState, type ComponentProps, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { colors, font, radius, spacing } from '../theme';
import { fontFor, fonts } from '../theme/fonts';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export type InputRef = ComponentRef<typeof TextInput>;

type Variant = 'title' | 'h2' | 'body' | 'muted' | 'small';

/**
 * All app text goes through here: Cairo font (weight mapped to the right family, since
 * Android ignores fontWeight for custom fonts) + start-aligned RTL defaults.
 */
export function AppText({ style, variant = 'body', ...props }: TextProps & { variant?: Variant }) {
  const flat: TextStyle = StyleSheet.flatten([styles.text, textVariants[variant], style]) ?? {};
  const { fontWeight, ...rest } = flat;
  return <Text {...props} style={[rest, { fontFamily: rest.fontFamily ?? fontFor(fontWeight) }]} />;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  title, onPress, loading, disabled, variant = 'primary', icon, iconEnd, style,
}: {
  title: string; onPress?: () => void; loading?: boolean; disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'brass'; icon?: IconName; iconEnd?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const v = buttonVariants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.button, { backgroundColor: v.bg, borderColor: v.border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.row}>
          {icon && <Ionicons name={icon} size={18} color={v.fg} />}
          <AppText style={[styles.buttonText, { color: v.fg }]}>{title}</AppText>
          {iconEnd && <Ionicons name={iconEnd} size={18} color={v.fg} />}
        </View>
      )}
    </Pressable>
  );
}

type TextFieldProps = Omit<TextInputProps, 'ref'> & {
  ref?: Ref<InputRef>;
  label?: string;
  error?: string;
  /** Ionicon shown at the start (right side in RTL). */
  icon?: IconName;
  /** Adds a show/hide toggle and hides the text by default. */
  password?: boolean;
  trailing?: ReactNode;
  inputStyle?: StyleProp<TextStyle>;
};

export function TextField({ ref, label, error, icon, password, trailing, style, inputStyle, onFocus, onBlur, ...props }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const tint = error ? colors.expense : focused ? colors.primary : colors.muted;

  return (
    <View style={[{ marginBottom: spacing.md }, style]}>
      {label && <AppText style={styles.label}>{label}</AppText>}
      <View style={[styles.inputWrap, focused && styles.inputFocused, error ? styles.inputError : null]}>
        {icon && <Ionicons name={icon} size={20} color={tint} />}
        <TextInput
          ref={ref}
          placeholderTextColor="#A3A89C"
          secureTextEntry={password ? hidden : props.secureTextEntry}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          {...props}
          style={[styles.input, inputStyle]}
        />
        {password && (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} accessibilityLabel={hidden ? 'إظهار كلمة المرور' : 'إخفاء كلمة المرور'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.muted} />
          </Pressable>
        )}
        {trailing}
      </View>
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={14} color={colors.expense} />
          <AppText style={styles.error}>{error}</AppText>
        </View>
      ) : null}
    </View>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: {
  value: T; options: Array<{ value: T; label: string; color?: string }>; onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && styles.segmentActive]}
            accessibilityState={{ selected: active }}
          >
            <AppText style={[styles.segmentText, active && { color: o.color ?? colors.primary }]}>{o.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, active, onPress, icon, color }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName; color?: string }) {
  const c = color ?? colors.primary;
  return (
    <Pressable onPress={onPress} style={[styles.chip, active ? { backgroundColor: c, borderColor: c } : null]}>
      {icon && <Ionicons name={icon} size={15} color={active ? colors.white : c} />}
      <AppText style={[styles.chipText, active && { color: colors.white }]}>{label}</AppText>
    </Pressable>
  );
}

export function ProgressBar({ progress, color = colors.primary }: { progress: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, progress));
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

export function CategoryIcon({ icon, color, size = 40 }: { icon?: string | null; color?: string | null; size?: number }) {
  const c = color ?? colors.muted;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: `${c}1A`, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={(icon ?? 'pricetag') as IconName} size={size * 0.48} color={c} />
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function EmptyState({ icon = 'file-tray-outline', title, subtitle, action }: { icon?: IconName; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <View style={[styles.center, { padding: spacing.xl }]}>
      <View style={styles.emptyIcon}><Ionicons name={icon} size={28} color={colors.primary} /></View>
      <AppText variant="h2" style={{ marginTop: spacing.md, textAlign: 'center' }}>{title}</AppText>
      {subtitle && <AppText variant="muted" style={{ textAlign: 'center', marginTop: spacing.xs }}>{subtitle}</AppText>}
      {action && <View style={{ marginTop: spacing.lg }}>{action}</View>}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon="cloud-offline-outline"
      title="تعذّر تحميل البيانات"
      subtitle={message}
      action={onRetry ? <Button title="حاول تاني" variant="secondary" onPress={onRetry} /> : undefined}
    />
  );
}

export function Fab({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityLabel="إضافة معاملة" onPress={onPress} style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.95 }] }]}>
      <Ionicons name="add" size={30} color={colors.bg} />
    </Pressable>
  );
}

const textVariants = StyleSheet.create({
  title: { fontSize: font.xl, fontWeight: '800' },
  h2: { fontSize: font.lg, fontWeight: '700' },
  body: { fontSize: font.md },
  muted: { fontSize: font.sm, color: colors.muted },
  small: { fontSize: font.xs, color: colors.muted },
});

const buttonVariants = {
  primary: { bg: colors.primary, fg: colors.white, border: colors.primary },
  secondary: { bg: 'transparent', fg: colors.primary, border: colors.primary },
  brass: { bg: colors.brass, fg: colors.text, border: colors.brass },
  danger: { bg: colors.expenseSoft, fg: colors.expense, border: colors.expenseSoft },
  ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
};

const styles = StyleSheet.create({
  text: { color: colors.text, textAlign: 'left', writingDirection: 'rtl' }, // 'left' = start edge, flipped to right under RTL
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  button: { height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, borderWidth: 1 },
  buttonText: { fontSize: font.md, fontWeight: '700' },
  label: { fontSize: font.sm, fontWeight: '600', marginBottom: spacing.xs, color: colors.text },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.white,
    borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md,
  },
  inputFocused: { borderColor: colors.primary },
  inputError: { borderColor: colors.expense, backgroundColor: '#FFFAF6' },
  // No textAlign: inputs follow the layout direction, so text starts on the right under RTL.
  input: { flex: 1, minHeight: 52, fontSize: font.md, fontFamily: fonts.regular, color: colors.text, paddingVertical: 0 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  error: { color: colors.expense, fontSize: font.xs },
  segmented: { flexDirection: 'row', backgroundColor: '#ECE4D4', borderRadius: radius.md, padding: 4 },
  segment: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, alignItems: 'center' },
  segmentActive: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  segmentText: { fontWeight: '700', color: colors.muted, fontSize: font.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipText: { fontSize: font.sm, color: colors.text, fontWeight: '600' },
  track: { height: 6, backgroundColor: colors.border, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  fab: {
    position: 'absolute', bottom: spacing.xl, end: spacing.xl, width: 58, height: 58, borderRadius: 20,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', elevation: 3,
    shadowColor: colors.primaryDark, shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
  },
});
