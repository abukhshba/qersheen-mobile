import { Image, Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { fonts } from '../theme/fonts';
import { AppText } from './ui';

const mark = require('../../assets/brand/mark.png');

/** Logo lockup: the ق mark + the wordmark set in Cairo Black. */
export function Lockup({ size = 34 }: { size?: number }) {
  return (
    <View style={styles.lockup} accessibilityRole="header" accessibilityLabel="قرشين">
      <Image source={mark} style={{ width: size, height: size }} />
      <AppText style={[styles.wordmark, { fontSize: size * 0.72, lineHeight: size * 1.15 }]}>قرشين</AppText>
    </View>
  );
}

/** The brand's two-dot motif (the dots of ق / the two piasters) used as a small kicker. */
export function TwoDots({ size = 9 }: { size?: number }) {
  return (
    <View style={styles.dots}>
      <View style={[styles.dot, { width: size, height: size, borderRadius: size, marginTop: size * 0.45 }]} />
      <View style={[styles.dot, { width: size, height: size, borderRadius: size }]} />
    </View>
  );
}

/** Section title with the two-dot kicker, optional action link at the end. */
export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHead}>
      <View style={styles.sectionTitleRow}>
        <TwoDots size={6} />
        <AppText style={styles.sectionTitle}>{title}</AppText>
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <AppText style={styles.sectionAction}>{action}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.text },
  sectionAction: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
  lockup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmark: { fontFamily: fonts.black, color: colors.primary },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { backgroundColor: colors.brass },
});
