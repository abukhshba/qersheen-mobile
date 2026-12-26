import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { Lockup, TwoDots } from './Brand';
import { AppText } from './ui';

interface Props {
  title: string;
  subtitle?: string;
  /** Small pill under the subtitle, e.g. the free-trial note. */
  note?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, note, footer, children }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Lockup />

        <View style={styles.intro}>
          <View style={{ marginBottom: spacing.md }}><TwoDots /></View>
          <AppText style={styles.title}>{title}</AppText>
          {subtitle ? <AppText style={styles.subtitle}>{subtitle}</AppText> : null}
          {note ? (
            <View style={styles.note}>
              <AppText style={styles.noteText}>{note}</AppText>
            </View>
          ) : null}
        </View>

        <View>{children}</View>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** "Question? <Link>" line under the forms. */
export function AuthSwitch({ question, action, onPress }: { question: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.switchRow}>
      <AppText variant="muted">{question}</AppText>
      <Pressable onPress={onPress} hitSlop={8}>
        <AppText style={styles.switchAction}>{action}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl },
  intro: { marginTop: spacing.xxl + spacing.md, marginBottom: spacing.xl },
  title: { fontFamily: fonts.black, fontSize: 32, lineHeight: 48, color: colors.text },
  subtitle: { fontSize: 15, lineHeight: 24, color: colors.muted, marginTop: spacing.xs },
  note: {
    alignSelf: 'flex-start', marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 5,
    backgroundColor: colors.brassSoft, borderRadius: radius.sm,
  },
  noteText: { fontFamily: fonts.bold, fontSize: 13, color: colors.gold },
  footer: { marginTop: 'auto', paddingTop: spacing.xxl },
  switchRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  switchAction: { fontFamily: fonts.bold, color: colors.primary, textDecorationLine: 'underline' },
});
