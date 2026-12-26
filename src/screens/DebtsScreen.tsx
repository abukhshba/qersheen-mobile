import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useLayoutEffect } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { Debt, DebtDirection, DebtsOverview } from '../api/types';
import { SectionTitle } from '../components/Brand';
import { AppText, Button, EmptyState, ErrorState, Loading } from '../components/ui';
import { useDebts } from '../hooks/queries';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { dayLabel } from '../utils/date';
import { DIRECTION_META, debtIcon } from '../utils/debts';
import { formatMoney } from '../utils/money';

const PAPER = colors.bg;

/** Where you stand overall: cash + what you're owed − what you owe. */
function PositionHero({ totals }: { totals: DebtsOverview['totals'] }) {
  const negative = totals.net_position_minor < 0;
  return (
    <View style={styles.hero}>
      <View style={styles.heroDots}>
        <View style={[styles.heroDot, { marginTop: 7 }]} />
        <View style={styles.heroDot} />
      </View>
      <AppText style={styles.heroLabel}>{negative ? 'ديونك أكتر من فلوسك بـ' : 'صافي وضعك المالي'}</AppText>
      <AppText style={[styles.heroValue, negative && { color: colors.brass }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatMoney(Math.abs(totals.net_position_minor))}
      </AppText>

      <View style={styles.equation}>
        <Term label="الكاش" value={totals.cash_minor} />
        <AppText style={styles.op}>+</AppText>
        <Term label="ليك" value={totals.receivables_minor} />
        <AppText style={styles.op}>−</AppText>
        <Term label="عليك" value={totals.liabilities_minor} />
      </View>
    </View>
  );
}

function Term({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.term}>
      <AppText style={styles.termLabel}>{label}</AppText>
      <AppText style={styles.termValue} adjustsFontSizeToFit numberOfLines={1}>{formatMoney(value, { currency: false })}</AppText>
    </View>
  );
}

function DebtRow({ debt, first, onPress }: { debt: Debt; first: boolean; onPress: () => void }) {
  const meta = DIRECTION_META[debt.direction];
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, !first && styles.rowDivider, pressed && { backgroundColor: colors.bg }]}>
      <View style={[styles.rowIcon, { backgroundColor: meta.soft }]}>
        <Ionicons name={debtIcon(debt)} size={20} color={meta.color} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText style={styles.rowName} numberOfLines={1}>{debt.name}</AppText>
        <AppText variant="small" numberOfLines={1}>
          {debt.last_activity_at ? `آخر حركة ${dayLabel(debt.last_activity_at)}` : 'مفيش حركات'}
          {debt.entries_count ? ` · ${debt.entries_count} حركات` : ''}
        </AppText>
      </View>
      {debt.balance_known && debt.balance_minor !== null ? (
        <AppText style={[styles.rowAmount, { color: debt.balance_minor === 0 ? colors.muted : meta.color }]}>
          {debt.balance_minor === 0 ? 'خالص' : formatMoney(debt.balance_minor)}
        </AppText>
      ) : (
        <AppText style={styles.unknown}>الرصيد مش متسجّل</AppText>
      )}
      <Ionicons name="chevron-back" size={16} color={colors.muted} />
    </Pressable>
  );
}

function Group({ direction, items, total }: { direction: DebtDirection; items: Debt[]; total: number }) {
  const nav = useNavigation();
  if (items.length === 0) return null;
  const meta = DIRECTION_META[direction];
  return (
    <View style={styles.section}>
      <View style={styles.groupHead}>
        <SectionTitle title={meta.title} />
        <AppText style={[styles.groupTotal, { color: meta.color }]}>{formatMoney(total)}</AppText>
      </View>
      <View style={styles.panel}>
        {items.map((d, i) => (
          <DebtRow key={d.id} debt={d} first={i === 0} onPress={() => nav.navigate('DebtDetail', { id: d.id, name: d.name })} />
        ))}
      </View>
    </View>
  );
}

export function DebtsScreen() {
  const nav = useNavigation();
  const { data, isLoading, isError, error, refetch, isRefetching } = useDebts();

  useLayoutEffect(() => {
    nav.setOptions({
      headerRight: () => (
        <Pressable onPress={() => nav.navigate('DebtForm')} hitSlop={10} accessibilityLabel="شخص جديد" style={styles.headerBtn}>
          <Ionicons name="person-add-outline" size={20} color={colors.primary} />
        </Pressable>
      ),
    });
  }, [nav]);

  if (isLoading) return <Loading />;
  if (isError || !data) return <ErrorState message={(error as Error)?.message} onRetry={refetch} />;

  const payables = data.items.filter((d) => d.direction === 'payable');
  const receivables = data.items.filter((d) => d.direction === 'receivable');

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
    >
      {data.items.length === 0 ? (
        <EmptyState
          icon="people-outline" title="مفيش ديون ولا سلف" subtitle="لما يكون عليك أو ليك فلوس عند حد سجّلها هنا"
          action={<Button title="شخص جديد" icon="person-add-outline" onPress={() => nav.navigate('DebtForm')} />}
        />
      ) : (
        <>
          <PositionHero totals={data.totals} />

          <View style={styles.tiles}>
            <View style={styles.tile}>
              <AppText variant="small">صافي ديونك الشخصية</AppText>
              <AppText style={[styles.tileValue, { color: colors.expense }]}>{formatMoney(data.totals.net_debt_minor)}</AppText>
              <AppText style={styles.tileHint}>عليك − ليك</AppText>
            </View>
          </View>

          <Group direction="payable" items={payables} total={data.totals.liabilities_minor} />
          <Group direction="receivable" items={receivables} total={data.totals.receivables_minor} />

          <Button title="شخص جديد" variant="secondary" icon="person-add-outline" onPress={() => nav.navigate('DebtForm')} style={{ marginTop: spacing.xl }} />

          {data.totals.unknown_balances > 0 && (
            <View style={styles.note}>
              <Ionicons name="information-circle-outline" size={16} color={colors.gold} />
              <AppText style={styles.noteText}>
                رصيد بطاقة الائتمان الكلي مش متسجّل، فمش محسوب في الإجمالي. المسجّل هو مدفوعات السداد بس.
              </AppText>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  headerBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },

  hero: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.xl, overflow: 'hidden' },
  heroDots: { position: 'absolute', top: spacing.xl, end: spacing.xl, flexDirection: 'row', gap: 5 },
  heroDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brass },
  heroLabel: { fontSize: 14, color: PAPER, opacity: 0.8 },
  heroValue: { fontFamily: fonts.black, fontSize: 36, lineHeight: 56, color: PAPER },
  equation: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.lg, paddingTop: spacing.lg,
    borderTopWidth: 1, borderTopColor: 'rgba(246,241,231,0.14)',
  },
  term: { flex: 1, gap: 2 },
  termLabel: { fontSize: 12, color: PAPER, opacity: 0.75 },
  termValue: { fontFamily: fonts.extrabold, fontSize: 16, color: PAPER },
  op: { fontFamily: fonts.bold, fontSize: 18, color: colors.brass, marginHorizontal: spacing.sm },

  tiles: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  tile: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg },
  tileValue: { fontFamily: fonts.extrabold, fontSize: 20, marginTop: 2 },
  tileHint: { fontSize: 12, color: colors.muted },

  section: { marginTop: spacing.xl },
  groupHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  groupTotal: { fontFamily: fonts.extrabold, fontSize: 15, marginBottom: 8 },
  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  rowIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rowName: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  rowAmount: { fontFamily: fonts.extrabold, fontSize: 16 },
  unknown: { fontFamily: fonts.semibold, fontSize: 12, color: colors.muted },

  note: {
    flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', marginTop: spacing.lg,
    backgroundColor: colors.brassSoft, borderRadius: radius.md, padding: spacing.md,
  },
  noteText: { flex: 1, fontSize: 12, lineHeight: 20, color: colors.gold },
});
