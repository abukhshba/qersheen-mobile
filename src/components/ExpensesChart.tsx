import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import type { ExpenseRange, ExpenseSeries } from '../api/types';
import { useExpenseSeries } from '../hooks/queries';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { formatMoney } from '../utils/money';
import { SectionTitle } from './Brand';
import { AppText, Segmented } from './ui';

const PLOT_H = 132;
const WEEKDAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/** Bar thickness is capped per density so the leftover of each slot stays air (>= 2pt gap). */
const RANGES: Record<ExpenseRange, { label: string; barW: number; labelEvery: number; compare: string }> = {
  '7d': { label: '7 أيام', barW: 22, labelEvery: 1, compare: 'من الـ 7 أيام اللي قبلها' },
  '30d': { label: 'شهر', barW: 6, labelEvery: 5, compare: 'من الـ 30 يوم اللي قبلها' },
  '90d': { label: '3 شهور', barW: 14, labelEvery: 3, compare: 'من الـ 3 شهور اللي قبلها' },
};

const parseDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const dayMonth = (s: string) => { const d = parseDay(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const fullDay = (s: string) => `${WEEKDAYS[parseDay(s).getDay()]} ${dayMonth(s)}`;
const shortDate = (s: string) => { const d = parseDay(s); return `${d.getDate()}/${d.getMonth() + 1}`; };
const countLabel = (n: number) => (n === 0 ? 'مفيش معاملات' : n === 1 ? 'معاملة واحدة' : n === 2 ? 'معاملتين' : n <= 10 ? `${n} معاملات` : `${n} معاملة`);

/** Dashed reference line, drawn as dashes because single-side dashed borders are unreliable on Android. */
function Dashes() {
  return (
    <View style={styles.dashes} pointerEvents="none">
      {Array.from({ length: 60 }, (_, i) => <View key={i} style={styles.dash} />)}
    </View>
  );
}

/** The plot for one range. Keyed by range, so the selection resets to the latest bar on switch. */
function Plot({ data }: { data: ExpenseSeries }) {
  const cfg = RANGES[data.range];
  const pts = data.points;
  const last = pts.length - 1;
  const [selected, setSelected] = useState(last);
  // One huge bar (e.g. the apartment installment) would flatten the rest. If the largest is more
  // than 2.5× the next, scale to the normal bars and draw the outlier cut, with its real value shown.
  const second = [...pts].map((p) => p.total_minor).sort((a, b) => b - a)[1] ?? 0;
  const broken = second > 0 && data.max_minor > second * 2.5;
  const max = Math.max(broken ? second * 1.3 : data.max_minor, 1);
  const peak = pts.findIndex((p) => p.total_minor === data.max_minor);
  const sel = pts[selected] ?? pts[last];
  const weekly = data.bucket === 'week';

  const axisLabel = (i: number) => {
    if ((last - i) % cfg.labelEvery !== 0) return null;
    if (data.range === '7d') return i === last ? 'النهارده' : WEEKDAYS[parseDay(pts[i].start).getDay()];
    return shortDate(weekly ? pts[i].start : pts[i].start);
  };

  return (
    <>
      <View style={styles.plot}>
        <View style={[styles.avgLine, { bottom: Math.min(PLOT_H, (data.average_minor / max) * PLOT_H) }]} pointerEvents="none">
          <Dashes />
        </View>
        <View style={styles.columns}>
          {pts.map((p, i) => {
            const clipped = p.total_minor > max;
            const h = p.total_minor > 0 ? Math.min(PLOT_H, Math.max(3, (p.total_minor / max) * PLOT_H)) : 0;
            const showValue = (i === selected || i === peak || clipped) && p.total_minor > 0;
            const label = weekly ? `من ${dayMonth(p.start)} لـ ${dayMonth(p.end)}` : fullDay(p.start);
            return (
              <Pressable
                key={p.start}
                onPress={() => setSelected(i)}
                hitSlop={{ top: 8, bottom: 8 }}
                style={[styles.slot, i === selected && styles.slotActive]}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${formatMoney(p.total_minor)}`}
                accessibilityState={{ selected: i === selected }}
              >
                {showValue && (
                  <AppText style={[styles.value, { bottom: h + 3 }]} numberOfLines={1}>
                    {formatMoney(p.total_minor, { currency: false })}
                  </AppText>
                )}
                <View style={[styles.bar, { width: cfg.barW, height: h, borderTopLeftRadius: Math.min(4, cfg.barW / 2), borderTopRightRadius: Math.min(4, cfg.barW / 2) }]}>
                  {clipped && <View style={[styles.cut, { backgroundColor: i === selected ? colors.primarySoft : colors.card }]} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.baseline} />
      <View style={styles.columns}>
        {pts.map((p, i) => {
          const text = axisLabel(i);
          return (
            <View key={p.start} style={styles.labelSlot}>
              {text && (
                <AppText style={[styles.axis, i === selected && styles.axisActive]} numberOfLines={1}>{text}</AppText>
              )}
            </View>
          );
        })}
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendDash} />
        <AppText style={styles.legendText}>
          {weekly ? 'متوسط الأسبوع' : 'متوسط اليوم'} {formatMoney(data.average_minor, { currency: false })}
        </AppText>
      </View>
      {broken && (
        <AppText style={styles.cutNote}>العمود المقطوع أكبر بكتير من الباقي، فاترسم مقطوع عشان الباقي يبان. رقمه الحقيقي مكتوب فوقه.</AppText>
      )}
      <View style={styles.caption}>
        <AppText style={styles.captionDay} numberOfLines={1}>
          {weekly ? `من ${dayMonth(sel.start)} لـ ${dayMonth(sel.end)}` : fullDay(sel.start)}
        </AppText>
        <AppText variant="small">{countLabel(sel.count)}</AppText>
        <AppText style={styles.captionAmount}>{formatMoney(sel.total_minor)}</AppText>
      </View>
    </>
  );
}

/**
 * Living expenses over 7 days, a month (30 days) or 3 months (13 weeks): one series in one color,
 * columns from a shared baseline, a dashed average line, values only on the highest and the
 * tapped bar. "الأرقام" switches to a plain list of every value.
 */
export function ExpensesChart() {
  const [range, setRange] = useState<ExpenseRange>('7d');
  const [asTable, setAsTable] = useState(false);
  const { data, isPlaceholderData, isFetching } = useExpenseSeries(range);
  const change = data?.change_percent ?? null;
  const weekly = data?.bucket === 'week';

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <SectionTitle title="مصروفاتك" />
        <Pressable onPress={() => setAsTable((v) => !v)} hitSlop={8} accessibilityRole="button">
          <AppText style={styles.toggle}>{asTable ? 'الرسم' : 'الأرقام'}</AppText>
        </Pressable>
      </View>

      <View style={styles.panel}>
        <Segmented<ExpenseRange>
          value={range}
          onChange={setRange}
          options={(Object.keys(RANGES) as ExpenseRange[]).map((r) => ({ value: r, label: RANGES[r].label }))}
        />

        {!data ? (
          <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>
        ) : (
          <View style={{ opacity: isPlaceholderData ? 0.5 : 1 }}>
            <View style={styles.stats}>
              <View style={{ flex: 1 }}>
                <AppText variant="small">الإجمالي</AppText>
                <AppText style={styles.total}>{formatMoney(data.total_minor)}</AppText>
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="small">متوسط اليوم</AppText>
                <AppText style={styles.avg}>{formatMoney(data.daily_average_minor)}</AppText>
              </View>
              {isFetching && <ActivityIndicator size="small" color={colors.muted} />}
            </View>
            {change !== null && (
              <View style={[styles.change, { backgroundColor: change > 0 ? colors.expenseSoft : colors.incomeSoft }]}>
                <Ionicons name={change > 0 ? 'trending-up' : 'trending-down'} size={14} color={change > 0 ? colors.expense : colors.income} />
                <AppText style={styles.changeText}>
                  {change === 0 ? 'زي الفترة اللي قبلها بالظبط' : `${change > 0 ? 'أكتر' : 'أقل'} بـ ${Math.abs(Math.round(change))}% ${RANGES[data.range].compare}`}
                </AppText>
              </View>
            )}

            {data.total_minor === 0 ? (
              <AppText style={styles.empty}>مفيش مصروفات في الفترة دي</AppText>
            ) : asTable ? (
              <View style={{ marginTop: spacing.md }}>
                {[...data.points].reverse().map((p, i) => (
                  <View key={p.start} style={[styles.tableRow, i > 0 && styles.divider]}>
                    <AppText style={styles.tableDay} numberOfLines={1}>
                      {weekly ? `${dayMonth(p.start)} – ${dayMonth(p.end)}` : fullDay(p.start)}
                    </AppText>
                    <AppText variant="small">{countLabel(p.count)}</AppText>
                    <AppText style={styles.tableAmount}>{formatMoney(p.total_minor)}</AppText>
                  </View>
                ))}
              </View>
            ) : (
              <Plot key={data.range} data={data} />
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.xl },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggle: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary, marginBottom: 8 },
  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg },
  loading: { height: PLOT_H + 120, alignItems: 'center', justifyContent: 'center' },

  stats: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.lg },
  total: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
  avg: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginTop: 3 },
  change: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, marginTop: spacing.sm },
  changeText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: spacing.xl },

  plot: { height: PLOT_H + 22, marginTop: spacing.lg, justifyContent: 'flex-end' },
  columns: { flexDirection: 'row' },
  slot: { flex: 1, height: PLOT_H + 22, alignItems: 'center', justifyContent: 'flex-end', borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  slotActive: { backgroundColor: colors.primarySoft },
  bar: { backgroundColor: colors.primary },
  // The break on a cut bar: a surface-colored band across it, tilted like a torn edge.
  cut: { position: 'absolute', top: 14, left: -3, right: -3, height: 5, transform: [{ rotate: '-12deg' }] },
  cutNote: { fontSize: 11, lineHeight: 18, color: colors.muted, marginTop: 4 },
  // Absolutely positioned, so a value or date wider than a narrow slot is centred over it, never clipped.
  value: { position: 'absolute', width: 64, textAlign: 'center', fontFamily: fonts.bold, fontSize: 11, color: colors.text },
  avgLine: { position: 'absolute', left: 0, right: 0, height: 2, zIndex: 1 },
  dashes: { flexDirection: 'row', gap: 4, overflow: 'hidden' },
  dash: { width: 6, height: 1.5, backgroundColor: colors.muted },
  baseline: { height: 1, backgroundColor: colors.border },
  labelSlot: { flex: 1, height: 22, alignItems: 'center' },
  axis: { position: 'absolute', top: 5, width: 60, textAlign: 'center', fontSize: 11, color: colors.muted },
  axisActive: { fontFamily: fonts.bold, color: colors.text },

  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  legendDash: { width: 14, height: 0, borderTopWidth: 1.5, borderColor: colors.muted, borderStyle: 'dashed' },
  legendText: { fontSize: 11, color: colors.muted },
  caption: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm,
    paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border,
  },
  captionDay: { fontFamily: fonts.bold, fontSize: 13, color: colors.text, flexShrink: 1 },
  captionAmount: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.text, marginStart: 'auto' },

  tableRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  tableDay: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, flexShrink: 1 },
  tableAmount: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, marginStart: 'auto' },
});
