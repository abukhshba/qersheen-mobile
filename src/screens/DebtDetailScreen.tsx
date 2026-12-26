import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { DebtEntry } from '../api/types';
import { AppText, Button, EmptyState, ErrorState, Loading } from '../components/ui';
import { SectionTitle } from '../components/Brand';
import { useDebt, useDeleteDebtEntry } from '../hooks/queries';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { dayLabel } from '../utils/date';
import { ACTIONS, DIRECTION_META, debtIcon, entryColor, entryLabel } from '../utils/debts';
import { formatMoney } from '../utils/money';

type Props = NativeStackScreenProps<RootStackParamList, 'DebtDetail'>;

/** One person (or card): the balance today and every movement that got it there, newest first. */
export function DebtDetailScreen({ route, navigation }: Props) {
  const { data: debt, isLoading, isError, error, refetch, isRefetching } = useDebt(route.params.id);
  const remove = useDeleteDebtEntry(route.params.id);

  const confirmDelete = (e: DebtEntry) => {
    if (!debt) return;
    Alert.alert(
      'حذف الحركة',
      `هتتحذف «${entryLabel(debt.direction, e)} ${formatMoney(Math.abs(e.amount_minor))}»${e.moved_cash ? ' ومعاملة الكاش بتاعتها، والرصيد هيرجع زي ما كان' : ''}. متأكد؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف', style: 'destructive',
          onPress: () => remove.mutate(e.id, { onError: (err) => Alert.alert('محصلش', (err as Error).message) }),
        },
      ],
    );
  };

  if (isLoading) return <Loading />;
  if (isError || !debt) return <ErrorState message={(error as Error)?.message} onRetry={refetch} />;

  const meta = DIRECTION_META[debt.direction];
  const entries = debt.entries ?? [];

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
    >
      <View style={styles.head}>
        <View style={[styles.headIcon, { backgroundColor: meta.soft }]}>
          <Ionicons name={debtIcon(debt)} size={26} color={meta.color} />
        </View>
        <AppText style={[styles.kicker, { color: meta.color }]}>{debt.direction === 'payable' ? 'عليك ليه' : 'ليك عنده'}</AppText>
        {debt.balance_known && debt.balance_minor !== null ? (
          <AppText style={styles.balance} adjustsFontSizeToFit numberOfLines={1}>
            {debt.balance_minor === 0 ? 'خالص' : formatMoney(debt.balance_minor)}
          </AppText>
        ) : (
          <AppText style={styles.balanceUnknown}>الرصيد الكلي مش متسجّل</AppText>
        )}
        {debt.notes ? <AppText style={styles.notes}>{debt.notes}</AppText> : null}
      </View>

      <View style={styles.actions}>
        {ACTIONS[debt.direction].map((a, i) => (
          <Button
            key={a.type}
            title={a.label}
            icon={a.icon}
            variant={i === 0 ? 'primary' : 'secondary'}
            style={styles.action}
            onPress={() => navigation.navigate('DebtEntryForm', {
              debtId: debt.id, name: debt.name, direction: debt.direction, entryType: a.type,
              balanceMinor: debt.balance_known ? debt.balance_minor : null,
            })}
          />
        ))}
      </View>

      <View style={styles.section}>
        <SectionTitle title="الحركات" />
        <View style={styles.panel}>
          {entries.length === 0 ? (
            <EmptyState icon="time-outline" title="مفيش حركات" />
          ) : (
            entries.map((e, i) => {
              const color = entryColor(debt.direction, e);
              return (
                <Pressable key={e.id} onLongPress={() => confirmDelete(e)} delayLongPress={350}
                  style={({ pressed }) => [styles.entry, i > 0 && styles.divider, pressed && { opacity: 0.6 }]}>
                  <View style={[styles.dot, { backgroundColor: color }]} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.between}>
                      <AppText style={styles.entryTitle}>{entryLabel(debt.direction, e)}</AppText>
                      <AppText style={[styles.entryAmount, { color }]}>
                        {e.amount_minor < 0 ? '−' : '+'}{formatMoney(Math.abs(e.amount_minor), { currency: false })}
                      </AppText>
                    </View>
                    <View style={styles.metaRow}>
                      <AppText variant="small">{dayLabel(e.occurred_at)}</AppText>
                      {!e.moved_cash && (
                        <View style={styles.pill}>
                          <AppText style={styles.pillText}>من غير كاش</AppText>
                        </View>
                      )}
                    </View>
                    {e.notes ? <AppText style={styles.entryNotes}>{e.notes}</AppText> : null}
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
        <AppText style={styles.legend}>+ يزوّد المبلغ · − يقلّله · اضغط مطوّل على حركة غلط عشان تحذفها</AppText>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  head: {
    alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1,
    borderColor: colors.border, padding: spacing.xl, gap: spacing.xs,
  },
  headIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  kicker: { fontFamily: fonts.bold, fontSize: 13, textAlign: 'center' },
  balance: { fontFamily: fonts.black, fontSize: 34, lineHeight: 52, color: colors.text, textAlign: 'center' },
  balanceUnknown: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted, textAlign: 'center' },
  notes: { fontSize: 12, color: colors.muted, textAlign: 'center', lineHeight: 20 },

  section: { marginTop: spacing.xl },
  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.lg },
  entry: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 9 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  entryTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  entryAmount: { fontFamily: fonts.extrabold, fontSize: 15 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pill: { backgroundColor: colors.brassSoft, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 1 },
  pillText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.gold },
  entryNotes: { fontSize: 12, color: colors.muted, lineHeight: 19 },
  legend: { fontSize: 11, color: colors.muted, marginTop: spacing.sm, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  action: { flexGrow: 1, flexBasis: '30%', height: 48 },
});
