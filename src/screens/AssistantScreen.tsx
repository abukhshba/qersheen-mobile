import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { ApiError } from '../api/client';
import { aiApi } from '../api/endpoints';
import { SectionTitle, TwoDots } from '../components/Brand';
import { AppText, Button, ErrorState, Loading } from '../components/ui';
import { keys, useSubscription, useWeeklySummary } from '../hooks/queries';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { dayLabel, daysLabel } from '../utils/date';
import { formatMoney } from '../utils/money';
import { openUpgrade } from '../utils/upgrade';

const PAPER = colors.bg;

const FEATURES: Array<{ icon: keyof typeof Ionicons.glyphMap; title: string; text: string }> = [
  { icon: 'reader-outline', title: 'ملخص كل أسبوع', text: 'صرفت كام، على إيه، ومقارنة بالأسبوع اللي فات.' },
  { icon: 'pricetags-outline', title: 'تصنيف تلقائي', text: 'اكتب «بنزين» أو «طلبات البيت» وإحنا نختار الفئة.' },
  { icon: 'receipt-outline', title: 'قراءة الفواتير', text: 'صوّر الإيصال ويتسجل لوحده. (قريباً)' },
];

function Paywall() {
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container}>
      <View style={styles.paywallHead}>
        <Image source={require('../../assets/brand/mark.png')} style={{ width: 56, height: 56 }} />
        <AppText style={styles.paywallTitle}>المساعد الذكي في قرشين برو</AppText>
        <AppText variant="muted" style={styles.paywallSub}>
          التجربة المجانية خلصت. تسجيل مصاريفك شغال زي ما هو، وبرو بيضيف لك اللي تحت ده.
        </AppText>
      </View>

      <View style={styles.panel}>
        {FEATURES.map((f, i) => (
          <View key={f.title} style={[styles.feature, i > 0 && styles.rowDivider]}>
            <View style={styles.featureIcon}><Ionicons name={f.icon} size={20} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <AppText style={styles.featureTitle}>{f.title}</AppText>
              <AppText variant="muted" style={{ lineHeight: 21 }}>{f.text}</AppText>
            </View>
          </View>
        ))}
      </View>

      <Button title="اشترك في برو" variant="brass" onPress={openUpgrade} />
    </ScrollView>
  );
}

export function AssistantScreen() {
  const qc = useQueryClient();
  const sub = useSubscription();
  const allowed = !!sub.data?.has_pro_access;
  const summary = useWeeklySummary(allowed);
  const [refreshing, setRefreshing] = useState(false);

  const locked = !allowed || (summary.error instanceof ApiError && summary.error.code === 'subscription_required');
  if (sub.isLoading) return <Loading />;
  if (locked) return <Paywall />;

  const regenerate = async () => {
    setRefreshing(true);
    try {
      qc.setQueryData(keys.weekly, await aiApi.weeklySummary(true));
    } catch {
      // rate-limited or offline: keep showing the cached summary
    } finally {
      setRefreshing(false);
    }
  };

  const d = summary.data;
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={regenerate} tintColor={colors.primary} />}
    >
      {summary.isLoading ? (
        <View style={{ height: 300 }}><Loading /></View>
      ) : summary.isError || !d ? (
        <ErrorState message={(summary.error as Error)?.message} onRetry={summary.refetch} />
      ) : (
        <>
          <View style={styles.hero}>
            <AppText style={styles.heroLabel}>من {dayLabel(d.week_start)} لـ {dayLabel(d.week_end)}</AppText>
            <AppText style={styles.heroTitle}>{d.headline}</AppText>
            <View style={styles.flowRow}>
              <View style={styles.flow}>
                <AppText style={styles.flowLabel}>دخل</AppText>
                <AppText style={styles.flowValue}>{formatMoney(d.stats.income_minor)}</AppText>
              </View>
              <View style={styles.flowDivider} />
              <View style={styles.flow}>
                <AppText style={styles.flowLabel}>صرف</AppText>
                <AppText style={styles.flowValue}>{formatMoney(d.stats.expense_minor)}</AppText>
              </View>
            </View>
          </View>

          <View>
            <SectionTitle title="ملاحظات الأسبوع" />
            <View style={styles.panel}>
              {d.insights.map((line, i) => (
                <View key={i} style={[styles.insight, i > 0 && styles.rowDivider]}>
                  <View style={styles.bullet} />
                  <AppText style={styles.insightText}>{line}</AppText>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.tip}>
            <View style={styles.tipHead}>
              <TwoDots size={7} />
              <AppText style={styles.tipTitle}>نصيحة الأسبوع</AppText>
            </View>
            <AppText style={styles.tipText}>{d.tip}</AppText>
          </View>

          <Button title="حدّث الملخص" icon="refresh" variant="secondary" loading={refreshing} onPress={regenerate} />
          {sub.data?.plan === 'trial' && (
            <AppText variant="small" style={{ textAlign: 'center' }}>
              متاح في التجربة المجانية — فاضل {daysLabel(sub.data.trial_days_remaining)}
            </AppText>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl, flexGrow: 1 },

  paywallHead: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  paywallTitle: { fontFamily: fonts.black, fontSize: 24, lineHeight: 38, textAlign: 'center', marginTop: spacing.sm },
  paywallSub: { textAlign: 'center', lineHeight: 22, paddingHorizontal: spacing.md },

  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.lg },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  feature: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: spacing.lg },
  featureIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontFamily: fonts.bold, fontSize: 15 },

  hero: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.xl },
  heroLabel: { fontSize: 13, color: PAPER, opacity: 0.75 },
  heroTitle: { fontFamily: fonts.black, fontSize: 24, lineHeight: 38, color: PAPER, marginTop: spacing.xs },
  flowRow: { flexDirection: 'row', marginTop: spacing.lg, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: 'rgba(246,241,231,0.14)' },
  flow: { flex: 1 },
  flowLabel: { fontSize: 12, color: PAPER, opacity: 0.75 },
  flowValue: { fontFamily: fonts.extrabold, fontSize: 17, color: PAPER },
  flowDivider: { width: 1, backgroundColor: 'rgba(246,241,231,0.14)', marginHorizontal: spacing.lg },

  insight: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: spacing.md },
  bullet: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.brass, marginTop: 10 },
  insightText: { flex: 1, lineHeight: 25 },

  tip: { backgroundColor: colors.brassSoft, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  tipHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tipTitle: { fontFamily: fonts.extrabold, color: colors.gold },
  tipText: { lineHeight: 25, color: colors.text },
});
