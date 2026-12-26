import { Pressable, StyleSheet, View } from 'react-native';
import type { Transaction } from '../api/types';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { timeLabel } from '../utils/date';
import { formatMoney } from '../utils/money';
import { AppText, CategoryIcon } from './ui';

/** Rows that move cash but are not living income/expense. */
const KIND_META = {
  debt: { label: 'سلف وديون', icon: 'swap-horizontal', color: colors.gold },
  adjustment: { label: 'تسوية رصيد', icon: 'scale', color: colors.muted },
} as const;

/** Expenses are set in ink, income in green: only money coming in gets color. */
export function TransactionRow({ tx, onPress }: { tx: Transaction; onPress?: () => void }) {
  const isIncome = tx.type === 'income';
  const special = tx.kind && tx.kind !== 'regular' ? KIND_META[tx.kind] : null;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.bg }]}>
      <CategoryIcon icon={special?.icon ?? tx.category?.icon} color={special?.color ?? tx.category?.color} size={40} />
      <View style={styles.body}>
        <AppText style={styles.title} numberOfLines={1}>{special?.label ?? tx.category?.name_ar ?? 'بدون فئة'}</AppText>
        <AppText variant="small" numberOfLines={1}>
          {[tx.notes, tx.account?.name, timeLabel(tx.occurred_at)].filter(Boolean).join(' · ')}
        </AppText>
      </View>
      <View style={styles.end}>
        <AppText style={[styles.amount, isIncome && { color: colors.income }]}>
          {formatMoney(isIncome ? tx.amount_minor : -tx.amount_minor, { sign: true })}
        </AppText>
        {tx.pending && (
          <View style={styles.pending}>
            <View style={styles.pendingDot} />
            <AppText style={styles.pendingText}>لسه متزامنتش</AppText>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  body: { flex: 1, gap: 1 },
  title: { fontFamily: fonts.bold, fontSize: 15 },
  end: { alignItems: 'flex-end' },
  amount: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.text },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, backgroundColor: colors.brassSoft, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 1 },
  pendingDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.brass },
  pendingText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.gold },
});
