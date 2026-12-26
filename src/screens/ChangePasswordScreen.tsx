import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation } from '@react-navigation/native';
import { Controller, useForm } from 'react-hook-form';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { z } from 'zod';
import { ApiError } from '../api/client';
import { authApi } from '../api/endpoints';
import { AppText, Button, TextField } from '../components/ui';
import { colors, spacing } from '../theme';
import { fonts } from '../theme/fonts';

const schema = z
  .object({
    current: z.string().min(1, 'اكتب كلمة السر الحالية'),
    next: z.string().min(8, 'كلمة السر لازم تكون 8 حروف على الأقل'),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ['confirm'], message: 'كلمتين السر مش زي بعض' })
  .refine((v) => v.next !== v.current, { path: ['next'], message: 'اختار كلمة سر مختلفة عن الحالية' });
type Form = z.infer<typeof schema>;

/** Needs the current password. The server signs out every other device; this one stays logged in. */
export function ChangePasswordScreen() {
  const nav = useNavigation();
  const { control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { current: '', next: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async (v) => {
    try {
      await authApi.changePassword({ current_password: v.current, password: v.next, password_confirmation: v.confirm });
      Alert.alert('تمام', 'اتغيّرت كلمة السر. لو كنت داخل من جهاز تاني، هيطلب منك تدخل تاني.');
      nav.goBack();
    } catch (e) {
      const err = e as ApiError;
      if (err.field?.('current_password')) setError('current', { message: err.field('current_password') });
      else if (err.field?.('password')) setError('next', { message: err.field('password') });
      else Alert.alert('متغيّرتش', err.message);
    }
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Controller control={control} name="current" render={({ field }) => (
          <TextField label="كلمة السر الحالية" icon="lock-closed-outline" password value={field.value}
            onChangeText={field.onChange} error={errors.current?.message} autoFocus />
        )} />
        <Controller control={control} name="next" render={({ field }) => (
          <TextField label="كلمة السر الجديدة" icon="key-outline" password value={field.value}
            onChangeText={field.onChange} error={errors.next?.message} />
        )} />
        <Controller control={control} name="confirm" render={({ field }) => (
          <TextField label="اكتبها تاني" icon="key-outline" password value={field.value}
            onChangeText={field.onChange} error={errors.confirm?.message} />
        )} />
        <AppText style={styles.hint}>8 حروف على الأقل. بعد التغيير، أي جهاز تاني داخل بحسابك هيخرج.</AppText>

        <Button title="تغيير كلمة السر" icon="checkmark" loading={isSubmitting} onPress={onSubmit} style={{ marginTop: spacing.xl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  hint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 20, color: colors.muted, marginTop: -spacing.sm },
});
