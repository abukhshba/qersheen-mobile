import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { Budget } from '../api/types';
import { SectionTitle } from '../components/Brand';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { AppText, CategoryIcon, EmptyState, ErrorState, Loading } from '../components/ui';
import { useBudgets } from '../hooks/queries';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { currentMonth } from '../utils/date';
import { formatMoney } from '../utils/money';

/** Green while comfortable, brass when close (80%+), burnt orange once over. */
const barColor = (p: number) => (p >= 1 ? colors.expense : p >= 0.8 ? colors.brass : colors.primary);
const PAPER = colors.bg;

function OverallCard({ b, onPress }: { b: Budget; onPress: () => void }) {
  const pct = Math.round(b.progress * 100);
  return (
    <Pressable onPress={onPress} style={styles.hero}>
      <View style={styles.heroTop}>
        <AppText style={styles.heroLabel}>الميزانية العامة للشهر</AppText>
        <AppText style={[styles.heroPct, b.is_over && { color: '#F3B89A' }]}>{pct}%</AppText>
      </View>
      <AppText style={styles.heroValue} adjustsFontSizeToFit numberOfLines={1}>{formatMoney(b.spent_minor)}</AppText>
      <AppText style={styles.heroSub}>من {formatMoney(b.limit_minor)}</AppText>
      <View style={styles.heroTrack}>
        <View style={[styles.heroFill, { width: `${Math.min(100, pct)}%`, backgroundColor: b.is_over ? '#F3B89A' : colors.brass }]} />
      </View>
      <AppText style={styles.heroFoot}>
        {b.is_over ? `عدّيت الميزانية بـ ${formatMoney(-b.remaining_minor)}` : `فاضل ${formatMoney(b.remaining_minor)} تقدر تصرفهم`}
      </AppText>
    </Pressable>
  );
}

function BudgetRow({ b, first, onPress }: { b: Budget; first: boolean; onPress: () => void }) {
  const pct = Math.round(b.progress * 100);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, !first && styles.rowDivider, pressed && { opacity: 0.7 }]}>
      <CategoryIcon icon={b.category?.icon} color={b.category?.color} size={40} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={styles.between}>
          <AppText style={styles.name}>{b.category?.name_ar}</AppText>
          <AppText style={[styles.pct, { color: barColor(b.progress) }]}>{pct}%</AppText>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(100, pct)}%`, backgroundColor: barColor(b.progress) }]} />
        </View>
        <View style={styles.between}>
          <AppText variant="small">{formatMoney(b.spent_minor)} من {formatMoney(b.limit_minor)}</AppText>
          <AppText variant="small" style={b.is_over ? { color: colors.expense, fontFamily: fonts.semibold } : undefined}>
            {b.is_over ? `زيادة ${formatMoney(-b.remaining_minor)}` : `فاضل ${formatMoney(b.remaining_minor)}`}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

export function BudgetsScreen() {
  const nav = useNavigation();
  const [month, setMonth] = useState(currentMonth());
  const { data = [], isLoading, isError, error, refetch, isRefetching } = useBudgets(month);
  const overall = data.find((b) => b.category_id === null);
  const byCategory = data.filter((b) => b.category_id !== null);
  const add = () => nav.navigate('BudgetForm', { month });

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <MonthSwitcher month={month} onChange={setMonth} />
      </View>
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorState message={(error as Error).message} onRetry={refetch} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
        >
          {data.length === 0 ? (
            <EmptyState
              icon="pie-chart-outline"
              title="مفيش ميزانيات للشهر ده"
              subtitle="حط سقف للشهر كله أو لكل بند، وإحنا نقولك أول ما تقرّب منه."
              action={
                <Pressable onPress={add} style={styles.addBtn}>
                  <Ionicons name="add" size={18} color={colors.bg} />
                  <AppText style={styles.addBtnText}>أضف ميزانية</AppText>
                </Pressable>
              }
            />
          ) : (
            <>
              {overall ? (
                <OverallCard b={overall} onPress={() => nav.navigate('BudgetForm', { month, budget: overall })} />
              ) : (
                <Pressable onPress={add} style={styles.ghostCard}>
                  <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
                  <AppText style={styles.ghostText}>حط ميزانية عامة للشهر كله</AppText>
                </Pressable>
              )}

              <View style={{ marginTop: spacing.xl }}>
                <SectionTitle title="ميزانيات البنود" action="+ إضافة" onAction={add} />
                {byCategory.length > 0 ? (
                  <View style={styles.panel}>
                    {byCategory.map((b, i) => (
                      <BudgetRow key={b.id} b={b} first={i === 0} onPress={() => nav.navigate('BudgetForm', { month, budget: b })} />
                    ))}
                  </View>
                ) : (
                  <AppText variant="muted" style={{ marginTop: spacing.xs }}>مفيش ميزانيات لبنود معيّنة لسه.</AppText>
                )}
              </View>
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderColor: colors.border },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },

  hero: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.xl },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { fontSize: 14, color: PAPER, opacity: 0.8 },
  heroPct: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.brass },
  heroValue: { fontFamily: fonts.black, fontSize: 34, lineHeight: 52, color: PAPER, marginTop: spacing.xs },
  heroSub: { fontSize: 13, color: PAPER, opacity: 0.75, marginTop: -4 },
  heroTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(246,241,231,0.18)', marginTop: spacing.lg, overflow: 'hidden' },
  heroFill: { height: '100%', borderRadius: 3 },
  heroFoot: { fontFamily: fonts.semibold, fontSize: 13, color: PAPER, marginTop: spacing.sm },

  ghostCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl,
    borderRadius: radius.xl, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary,
  },
  ghostText: { fontFamily: fonts.bold, color: colors.primary },

  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontFamily: fonts.bold, fontSize: 15 },
  pct: { fontFamily: fonts.extrabold, fontSize: 13 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },

  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: 12 },
  addBtnText: { fontFamily: fonts.bold, color: colors.bg },
});
