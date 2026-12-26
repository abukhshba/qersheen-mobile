import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '../../api/client';
import { AppText, Button, TextField } from '../../components/ui';
import { useAuth } from '../../store/auth';
import { colors, radius, spacing } from '../../theme';
import { fonts } from '../../theme/fonts';
import { biometricLabel } from '../../utils/biometric';

/**
 * Covers the app while it's locked. Opens the fingerprint prompt by itself once visible;
 * the password is the fallback (checked with the server, so unsynced entries are kept).
 */
export function LockScreen({ active }: { active: boolean }) {
  const { user, unlock, unlockWithPassword, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [label, setLabel] = useState('البصمة');
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const prompted = useRef(false);

  useEffect(() => { void biometricLabel().then(setLabel); }, []);
  useEffect(() => {
    if (active && !prompted.current) {
      prompted.current = true;
      void unlock();
    }
  }, [active, unlock]);

  const submitPassword = async () => {
    if (!password) return setError('اكتب كلمة السر');
    setBusy(true);
    setError(undefined);
    try {
      await unlockWithPassword(password);
    } catch (e) {
      const err = e as ApiError;
      setError(err.status === 401 ? 'كلمة السر مش صحيحة' : err.message);
    } finally {
      setBusy(false);
    }
  };

  const onSwitchAccount = () =>
    Alert.alert('تسجيل الخروج', 'هتخرج من الحساب ده وتدخل من الأول. أي معاملة لسه متزامنتش هتتمسح.', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'خروج', style: 'destructive', onPress: () => void signOut() },
    ]);

  return (
    <KeyboardAvoidingView
      style={[StyleSheet.absoluteFill, styles.root, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.lg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.top}>
        <Image source={require('../../../assets/brand/mark.png')} style={styles.mark} />
        <AppText style={styles.hello}>أهلاً يا {user?.name?.split(' ')[0]}</AppText>
        <AppText variant="muted">قرشين مقفول. افتحه بـ{label}.</AppText>
      </View>

      {usePassword ? (
        <View style={styles.form}>
          <TextField label="كلمة السر" icon="lock-closed-outline" password value={password} onChangeText={setPassword}
            error={error} autoFocus onSubmitEditing={submitPassword} />
          <Button title="افتح" icon="lock-open-outline" loading={busy} onPress={submitPassword} />
          <Pressable onPress={() => { setUsePassword(false); void unlock(); }} hitSlop={8} style={styles.link}>
            <AppText style={styles.linkText}>ارجع لـ{label}</AppText>
          </Pressable>
        </View>
      ) : (
        <View style={styles.form}>
          <Pressable onPress={() => void unlock()} style={({ pressed }) => [styles.finger, pressed && { opacity: 0.8 }]}
            accessibilityRole="button" accessibilityLabel={`افتح بـ${label}`}>
            <Ionicons name={label === 'البصمة' ? 'finger-print' : 'scan-outline'} size={56} color={colors.primary} />
          </Pressable>
          <AppText style={styles.fingerText}>اضغط وحط صباعك</AppText>
          <Pressable onPress={() => setUsePassword(true)} hitSlop={8} style={styles.link}>
            <AppText style={styles.linkText}>ادخل بكلمة السر</AppText>
          </Pressable>
        </View>
      )}

      <Pressable onPress={onSwitchAccount} hitSlop={8} style={styles.link}>
        <AppText variant="small">مش {user?.name?.split(' ')[0]}؟ سجّل خروج</AppText>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.bg, paddingHorizontal: spacing.xl, justifyContent: 'space-between', zIndex: 10 },
  top: { alignItems: 'center', gap: spacing.sm },
  mark: { width: 72, height: 72, marginBottom: spacing.md },
  hello: { fontFamily: fonts.extrabold, fontSize: 22 },
  form: { alignItems: 'stretch', gap: spacing.md },
  finger: {
    alignSelf: 'center', width: 112, height: 112, borderRadius: radius.xl, backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  fingerText: { textAlign: 'center', color: colors.muted },
  link: { alignSelf: 'center', paddingVertical: spacing.sm },
  linkText: { fontFamily: fonts.bold, color: colors.primary },
});
