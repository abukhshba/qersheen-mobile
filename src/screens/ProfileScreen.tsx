import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';
import type { AccountType, SubscriptionStatus } from '../api/types';
import { SectionTitle } from '../components/Brand';
import { AppText, Button } from '../components/ui';
import { useAccounts, useSubscription } from '../hooks/queries';
import { useOutbox } from '../hooks/useSync';
import { useAuth } from '../store/auth';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { formatMoney } from '../utils/money';
import { biometricAvailable, biometricLabel } from '../utils/biometric';
import { openUpgrade } from '../utils/upgrade';

const ACCOUNT_META: Record<AccountType, { icon: keyof typeof Ionicons.glyphMap; label: string }> = {
  cash: { icon: 'cash-outline', label: 'كاش' },
  bank: { icon: 'card-outline', label: 'حساب بنكي' },
  wallet: { icon: 'phone-portrait-outline', label: 'محفظة' },
};
const PAPER = colors.bg;
const SETTINGS: { screen: 'EditProfile' | 'ChangePassword'; icon: keyof typeof Ionicons.glyphMap; title: string; subtitle: string }[] = [
  { screen: 'EditProfile', icon: 'person-outline', title: 'بياناتي', subtitle: 'الاسم والإيميل والموبايل والنوع' },
  { screen: 'ChangePassword', icon: 'lock-closed-outline', title: 'تغيير كلمة السر', subtitle: 'هيخرّج أي جهاز تاني داخل بحسابك' },
];

function SubscriptionCard({ s }: { s: SubscriptionStatus }) {
  if (s.plan === 'trial' && s.has_pro_access) {
    const left = s.trial_days_remaining / s.trial_days_total;
    return (
      <View style={styles.hero}>
        <View style={styles.heroDots}>
          <View style={[styles.heroDot, { marginTop: 7 }]} />
          <View style={styles.heroDot} />
        </View>
        <AppText style={styles.heroLabel}>فاضل في التجربة المجانية</AppText>
        <View style={styles.daysRow}>
          <AppText style={styles.daysValue}>{s.trial_days_remaining}</AppText>
          <AppText style={styles.daysUnit}>{s.trial_days_remaining >= 3 && s.trial_days_remaining <= 10 ? 'أيام' : 'يوم'} من {s.trial_days_total}</AppText>
        </View>
        <View style={styles.heroTrack}>
          <View style={[styles.heroFill, { width: `${left * 100}%` }]} />
        </View>
        <AppText style={styles.heroNote}>كل مزايا برو والمساعد الذكي مفتوحة لحد ما التجربة تخلص.</AppText>
        <Button title="اشترك في برو" variant="brass" onPress={openUpgrade} style={{ marginTop: spacing.lg }} />
      </View>
    );
  }

  if (s.plan === 'pro' && s.has_pro_access) {
    return (
      <View style={styles.hero}>
        <AppText style={styles.heroLabel}>اشتراكك</AppText>
        <AppText style={styles.proTitle}>قرشين برو</AppText>
        <AppText style={styles.heroNote}>
          {s.ends_at ? `ساري لحد ${new Date(s.ends_at).toLocaleDateString('ar-EG')}` : 'اشتراك ساري'}
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.plainCard}>
      <AppText style={styles.plainTitle}>{s.plan === 'trial' ? 'التجربة المجانية خلصت' : 'الخطة المجانية'}</AppText>
      <AppText variant="muted" style={{ lineHeight: 22 }}>
        تسجيل المصاريف والدخل والميزانيات شغال مجاناً على طول. الملخص الأسبوعي والتصنيف التلقائي محتاجين قرشين برو.
      </AppText>
      <Button title="اشترك في برو" variant="brass" onPress={openUpgrade} style={{ marginTop: spacing.lg }} />
    </View>
  );
}

export function ProfileScreen() {
  const nav = useNavigation();
  const { user, signOut, biometricOn, setBiometric } = useAuth();
  const [bio, setBio] = useState<{ available: boolean; label: string }>({ available: false, label: 'البصمة' });
  useEffect(() => {
    void Promise.all([biometricAvailable(), biometricLabel()]).then(([available, label]) => setBio({ available, label }));
  }, []);
  const sub = useSubscription();
  const accounts = useAccounts();
  const pending = useOutbox().length;

  const onLogout = () =>
    Alert.alert('تسجيل الخروج', pending ? `فيه ${pending} معاملة لسه متزامنتش وهتتمسح. تكمّل؟` : 'متأكد إنك عايز تخرج؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'خروج', style: 'destructive', onPress: () => signOut() },
    ]);

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={sub.isRefetching} onRefresh={() => { void sub.refetch(); void accounts.refetch(); }} tintColor={colors.primary} />
      }
    >
      <View style={styles.user}>
        <View style={styles.avatar}><AppText style={styles.avatarText}>{user?.name?.[0] ?? '؟'}</AppText></View>
        <View style={{ flex: 1 }}>
          <AppText style={styles.userName}>{user?.name}</AppText>
          <AppText variant="muted">{user?.email}</AppText>
          {user?.phone ? <AppText variant="muted">{user.phone}</AppText> : null}
        </View>
      </View>

      <View style={styles.panel}>
        {SETTINGS.map((row, i) => (
          <Pressable
            key={row.screen}
            onPress={() => nav.navigate(row.screen)}
            style={({ pressed }) => [styles.accountRow, i > 0 && styles.rowDivider, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <View style={styles.accountIcon}><Ionicons name={row.icon} size={20} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <AppText style={styles.accountName}>{row.title}</AppText>
              <AppText variant="small">{row.subtitle}</AppText>
            </View>
            <Ionicons name="chevron-back" size={18} color={colors.muted} />
          </Pressable>
        ))}
        <View style={[styles.accountRow, styles.rowDivider]}>
          <View style={styles.accountIcon}><Ionicons name="finger-print" size={20} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <AppText style={styles.accountName}>الدخول بـ{bio.label}</AppText>
            <AppText variant="small">{bio.available ? 'افتح قرشين من غير كلمة السر' : 'سجّل بصمة في إعدادات الموبايل الأول'}</AppText>
          </View>
          <Switch
            value={biometricOn}
            onValueChange={(on) => void setBiometric(on)}
            disabled={!bio.available && !biometricOn}
            trackColor={{ true: colors.primary, false: colors.border }}
            thumbColor={colors.card}
            accessibilityLabel={`الدخول بـ${bio.label}`}
          />
        </View>
      </View>

      {sub.data && <SubscriptionCard s={sub.data} />}

      <View>
        <SectionTitle title="حساباتي" action="+ حساب جديد" onAction={() => nav.navigate('AccountForm')} />
        <View style={styles.panel}>
          {(accounts.data ?? []).map((a, i) => (
            <Pressable
              key={a.id}
              onPress={() => nav.navigate('AccountForm', { account: a })}
              style={({ pressed }) => [styles.accountRow, i > 0 && styles.rowDivider, pressed && { opacity: 0.7 }]}
            >
              <View style={styles.accountIcon}>
                <Ionicons name={ACCOUNT_META[a.type].icon} size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText style={styles.accountName}>{a.name}</AppText>
                <AppText variant="small">{ACCOUNT_META[a.type].label}</AppText>
              </View>
              <AppText style={[styles.accountBalance, a.balance_minor < 0 && { color: colors.expense }]}>{formatMoney(a.balance_minor)}</AppText>
            </Pressable>
          ))}
        </View>
      </View>

      <Button title="تسجيل الخروج" variant="danger" icon="log-out-outline" onPress={onLogout} />

      <View style={styles.footer}>
        <Image source={require('../../assets/brand/mark.png')} style={{ width: 22, height: 22, opacity: 0.8 }} />
        <AppText variant="small">قرشين · الإصدار 1.0.0</AppText>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },

  user: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 60, height: 60, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.black, fontSize: 24, color: colors.primary, textAlign: 'center' },
  userName: { fontFamily: fonts.extrabold, fontSize: 19 },

  hero: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.xl },
  heroDots: { position: 'absolute', top: spacing.xl, end: spacing.xl, flexDirection: 'row', gap: 5 },
  heroDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brass },
  heroLabel: { fontSize: 14, color: PAPER, opacity: 0.8 },
  daysRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  daysValue: { fontFamily: fonts.black, fontSize: 44, lineHeight: 64, color: PAPER },
  daysUnit: { fontFamily: fonts.semibold, fontSize: 14, color: PAPER, opacity: 0.85 },
  heroTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(246,241,231,0.18)', overflow: 'hidden' },
  heroFill: { height: '100%', borderRadius: 3, backgroundColor: colors.brass },
  heroNote: { fontSize: 13, color: PAPER, opacity: 0.8, marginTop: spacing.sm, lineHeight: 21 },
  proTitle: { fontFamily: fonts.black, fontSize: 30, lineHeight: 46, color: PAPER },

  plainCard: { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: spacing.xl, gap: spacing.xs },
  plainTitle: { fontFamily: fonts.extrabold, fontSize: 18 },

  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.lg },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  accountIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  accountName: { fontFamily: fonts.bold, fontSize: 15 },
  accountBalance: { fontFamily: fonts.extrabold, fontSize: 15 },

  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
