import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DashboardSummary } from '../api/types';
import { Lockup, SectionTitle } from '../components/Brand';
import { ExpensesChart } from '../components/ExpensesChart';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { SyncBanner } from '../components/SyncBanner';
import { TransactionRow } from '../components/TransactionRow';
import { AppText, CategoryIcon, EmptyState, ErrorState, Fab, Loading } from '../components/ui';
import { useAccounts, useDashboard, useDebts, useSubscription } from '../hooks/queries';
import { useAuth } from '../store/auth';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { currentMonth, daysLabel } from '../utils/date';
import { formatMoney } from '../utils/money';
import { openUpgrade } from '../utils/upgrade';

const greeting = () => (new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير');

/** The month at a glance: net on banknote green, income / expense underneath, savings as a brass rule. */
function Hero({ data }: { data: DashboardSummary }) {
  const rate = Math.max(0, Math.min(100, data.savings_rate));
  return (
    <View style={styles.hero}>
      <View style={styles.heroDots}>
        <View style={[styles.heroDot, { marginTop: 7 }]} />
        <View style={styles.heroDot} />
      </View>

      <AppText style={styles.heroLabel}>{data.is_surplus ? 'فاضل معاك الشهر ده' : 'صرفت أكتر من دخلك بـ'}</AppText>
      <AppText style={[styles.heroValue, !data.is_surplus && { color: colors.brass }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatMoney(Math.abs(data.net_minor))}
      </AppText>

      <View style={styles.rateRow}>
        <AppText style={styles.rateLabel}>نسبة الادخار</AppText>
        <AppText style={styles.rateValue}>{data.savings_rate}%</AppText>
      </View>
      <View style={styles.rateTrack}>
        <View style={[styles.rateFill, { width: `${rate}%` }]} />
      </View>

      <View style={styles.flowRow}>
        <View style={styles.flow}>
          <View style={styles.flowHead}>
            <Ionicons name="arrow-down" size={14} color="#9FD5B4" />
            <AppText style={styles.flowLabel}>الدخل</AppText>
          </View>
          <AppText style={styles.flowValue}>{formatMoney(data.total_income_minor)}</AppText>
        </View>
        <View style={styles.flowDivider} />
        <View style={styles.flow}>
          <View style={styles.flowHead}>
            <Ionicons name="arrow-up" size={14} color="#F3B89A" />
            <AppText style={styles.flowLabel}>المصروفات</AppText>
          </View>
          <AppText style={styles.flowValue}>{formatMoney(data.total_expense_minor)}</AppText>
        </View>
      </View>
    </View>
  );
}

export function DashboardScreen() {
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const { data, isLoading, isError, error, refetch, isRefetching } = useDashboard(month);
  const { data: sub } = useSubscription();
  const { data: accounts } = useAccounts();
  const { data: debts } = useDebts();
  const qc = useQueryClient();
  const firstName = user?.name?.split(' ')[0];

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Lockup size={30} />
        <Pressable onPress={() => nav.navigate('Tabs', { screen: 'Profile' })} style={styles.avatar} accessibilityLabel="حسابي">
          <AppText style={styles.avatarText}>{user?.name?.[0] ?? '؟'}</AppText>
        </Pressable>
      </View>
      <SyncBanner />

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); void qc.invalidateQueries({ queryKey: ['dashboard', 'expenses'] }); }} tintColor={colors.primary} />}
      >
        <AppText style={styles.greeting}>{greeting()}{firstName ? `، ${firstName}` : ''}</AppText>

        {sub && sub.plan === 'trial' && sub.has_pro_access && sub.trial_days_remaining <= 7 && (
          <Pressable onPress={openUpgrade} style={styles.trialNote}>
            <AppText style={styles.trialText}>
              فاضل {daysLabel(sub.trial_days_remaining)} في التجربة المجانية
            </AppText>
            <AppText style={styles.trialAction}>اشترك</AppText>
          </Pressable>
        )}

        <MonthSwitcher month={month} onChange={setMonth} />

        {isLoading ? (
          <View style={{ height: 320 }}><Loading /></View>
        ) : isError || !data ? (
          <ErrorState message={(error as Error)?.message} onRetry={refetch} />
        ) : (
          <>
            <Hero data={data} />

            <Pressable style={styles.balance} onPress={() => nav.navigate('Tabs', { screen: 'Profile' })}>
              <View style={styles.balanceIcon}>
                <Ionicons name="wallet-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="small">إجمالي أرصدتك{accounts ? ` · ${accounts.length} حسابات` : ''}</AppText>
                <AppText style={styles.balanceValue}>{formatMoney(data.total_balance_minor)}</AppText>
              </View>
              <Ionicons name="chevron-back" size={18} color={colors.muted} />
            </Pressable>

            {debts && debts.items.length > 0 && (
              <Pressable style={styles.debts} onPress={() => nav.navigate('Debts')} accessibilityLabel="الديون والسلف">
                <View style={styles.between}>
                  <AppText style={styles.debtsTitle}>الديون والسلف</AppText>
                  <Ionicons name="chevron-back" size={18} color={colors.muted} />
                </View>
                <View style={styles.debtsRow}>
                  <View style={styles.debtsCell}>
                    <AppText variant="small">عليك</AppText>
                    <AppText style={[styles.debtsValue, { color: colors.expense }]}>{formatMoney(debts.totals.liabilities_minor)}</AppText>
                  </View>
                  <View style={styles.debtsDivider} />
                  <View style={styles.debtsCell}>
                    <AppText variant="small">ليك</AppText>
                    <AppText style={[styles.debtsValue, { color: colors.income }]}>{formatMoney(debts.totals.receivables_minor)}</AppText>
                  </View>
                  <View style={styles.debtsDivider} />
                  <View style={styles.debtsCell}>
                    <AppText variant="small">صافي وضعك</AppText>
                    <AppText style={[styles.debtsValue, { color: debts.totals.net_position_minor < 0 ? colors.expense : colors.text }]}>
                      {debts.totals.net_position_minor < 0 ? '−' : ''}{formatMoney(Math.abs(debts.totals.net_position_minor))}
                    </AppText>
                  </View>
                </View>
              </Pressable>
            )}

            <ExpensesChart />

            {data.top_categories.length > 0 && (
              <View style={styles.section}>
                <SectionTitle title="فلوسك راحت فين" />
                <View style={styles.panel}>
                  {data.top_categories.map((c, i) => (
                    <View key={String(c.category_id)} style={[styles.catRow, i > 0 && styles.rowDivider]}>
                      <CategoryIcon icon={c.icon} color={c.color} size={38} />
                      <View style={{ flex: 1, gap: 6 }}>
                        <View style={styles.between}>
                          <AppText style={styles.catName}>{c.name_ar}</AppText>
                          <AppText style={styles.catAmount}>{formatMoney(c.total_minor)}</AppText>
                        </View>
                        <View style={styles.catTrack}>
                          <View style={[styles.catFill, { width: `${Math.max(2, c.percent)}%`, backgroundColor: c.color }]} />
                        </View>
                      </View>
                      <AppText style={styles.catPct}>{Math.round(c.percent)}%</AppText>
                    </View>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.section}>
              <SectionTitle title="آخر المعاملات" action="عرض الكل" onAction={() => nav.navigate('Tabs', { screen: 'Transactions' })} />
              <View style={[styles.panel, { paddingHorizontal: 0, paddingVertical: spacing.xs }]}>
                {data.recent_transactions.length === 0 ? (
                  <EmptyState icon="wallet-outline" title="لسه مفيش معاملات" subtitle="دوس على + وسجّل أول مصروف في ثانية" />
                ) : (
                  data.recent_transactions.map((tx, i) => (
                    <View key={tx.client_uuid} style={i > 0 ? styles.rowDividerInset : undefined}>
                      <TransactionRow tx={tx} onPress={() => nav.navigate('TransactionForm', { transaction: tx })} />
                    </View>
                  ))
                )}
              </View>
            </View>
          </>
        )}
      </ScrollView>
      <Fab onPress={() => nav.navigate('TransactionForm')} />
    </View>
  );
}

const PAPER = colors.bg;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.extrabold, color: colors.primary, textAlign: 'center' },
  container: { paddingHorizontal: spacing.lg, paddingBottom: 110 },
  greeting: { fontFamily: fonts.bold, fontSize: 20, color: colors.text, marginTop: spacing.xs },

  trialNote: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md,
    backgroundColor: colors.brassSoft, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  trialText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
  trialAction: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.gold, textDecorationLine: 'underline' },

  hero: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.xl, marginTop: spacing.xs, overflow: 'hidden' },
  heroDots: { position: 'absolute', top: spacing.xl, end: spacing.xl, flexDirection: 'row', gap: 5 },
  heroDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brass },
  heroLabel: { fontSize: 14, color: PAPER, opacity: 0.8 },
  heroValue: { fontFamily: fonts.black, fontSize: 38, lineHeight: 58, color: PAPER },
  rateRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
  rateLabel: { fontSize: 12, color: PAPER, opacity: 0.75 },
  rateValue: { fontFamily: fonts.bold, fontSize: 12, color: colors.brass },
  rateTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(246,241,231,0.18)', marginTop: 6, overflow: 'hidden' },
  rateFill: { height: '100%', backgroundColor: colors.brass, borderRadius: 2 },
  flowRow: { flexDirection: 'row', marginTop: spacing.xl, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: 'rgba(246,241,231,0.14)' },
  flow: { flex: 1, gap: 2 },
  flowHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flowLabel: { fontSize: 12, color: PAPER, opacity: 0.75 },
  flowValue: { fontFamily: fonts.extrabold, fontSize: 17, color: PAPER },
  flowDivider: { width: 1, backgroundColor: 'rgba(246,241,231,0.14)', marginHorizontal: spacing.lg },

  balance: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md, padding: spacing.lg,
    backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
  },
  balanceIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  balanceValue: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.text },

  debts: {
    marginTop: spacing.md, padding: spacing.lg, gap: spacing.md,
    backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
  },
  debtsTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  debtsRow: { flexDirection: 'row' },
  debtsCell: { flex: 1, gap: 2 },
  debtsValue: { fontFamily: fonts.extrabold, fontSize: 15 },
  debtsDivider: { width: 1, backgroundColor: colors.border, marginHorizontal: spacing.md },

  section: { marginTop: spacing.xl },
  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  rowDividerInset: { borderTopWidth: 1, borderTopColor: colors.border, marginHorizontal: spacing.lg },
  catName: { fontFamily: fonts.semibold, fontSize: 14 },
  catAmount: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  catTrack: { height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  catFill: { height: '100%', borderRadius: 2 },
  catPct: { fontFamily: fonts.semibold, fontSize: 12, color: colors.muted, minWidth: 34, textAlign: 'right' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
