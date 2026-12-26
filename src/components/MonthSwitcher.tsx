import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { currentMonth, monthLabel, shiftMonth } from '../utils/date';
import { AppText } from './ui';

/** RTL: previous month sits on the right (">"), next on the left ("<"). */
export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const isCurrent = month >= currentMonth();
  return (
    <View style={styles.row}>
      <Pressable hitSlop={8} onPress={() => onChange(shiftMonth(month, -1))} accessibilityLabel="الشهر السابق" style={styles.btn}>
        <Ionicons name="chevron-forward" size={18} color={colors.text} />
      </Pressable>
      <View style={styles.label}>
        <AppText style={styles.month}>{monthLabel(month)}</AppText>
        {isCurrent && <AppText style={styles.now}>الشهر الحالي</AppText>}
      </View>
      <Pressable hitSlop={8} disabled={isCurrent} onPress={() => onChange(shiftMonth(month, 1))} accessibilityLabel="الشهر التالي" style={[styles.btn, isCurrent && { opacity: 0.35 }]}>
        <Ionicons name="chevron-back" size={18} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md },
  btn: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  label: { alignItems: 'center' },
  month: { fontFamily: fonts.extrabold, fontSize: 16, textAlign: 'center' },
  now: { fontFamily: fonts.semibold, fontSize: 11, color: colors.gold, textAlign: 'center', marginTop: -2 },
});
