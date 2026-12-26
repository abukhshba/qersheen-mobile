import { Ionicons } from '@expo/vector-icons';
import { useIsRestoring, onlineManager } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useOutbox } from '../hooks/useSync';
import { colors, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { AppText } from './ui';

export function SyncBanner() {
  const pending = useOutbox().length;
  const [online, setOnline] = useState(onlineManager.isOnline());
  const restoring = useIsRestoring();
  useEffect(() => onlineManager.subscribe(setOnline), []);

  if (restoring || (online && pending === 0)) return null;

  return (
    <View style={[styles.bar, online ? styles.syncing : styles.offline]}>
      <Ionicons name={online ? 'sync' : 'cloud-offline-outline'} size={15} color={online ? colors.gold : colors.muted} />
      <AppText style={[styles.text, { color: online ? colors.gold : colors.muted }]}>
        {online ? `بنزامن ${pending} معاملة...` : pending ? `أنت أوفلاين، و${pending} معاملة هتتزامن أول ما النت يرجع` : 'أنت أوفلاين، وبتشوف آخر بيانات محفوظة'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: 7 },
  syncing: { backgroundColor: colors.brassSoft },
  offline: { backgroundColor: '#ECE4D4' },
  text: { fontFamily: fonts.semibold, fontSize: 12 },
});
