import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation } from '@react-navigation/native';
import { Controller, useForm } from 'react-hook-form';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { z } from 'zod';
import { ApiError } from '../api/client';
import { authApi } from '../api/endpoints';
import type { Gender } from '../api/types';
import { AppText, Button, Segmented, TextField } from '../components/ui';
import { useAuth } from '../store/auth';
import { colors, spacing } from '../theme';
import { fonts } from '../theme/fonts';

type GenderChoice = Gender | 'none';

const schema = z.object({
  name: z.string().trim().min(1, 'اكتب اسمك').max(100, 'الاسم طويل جداً'),
  email: z.string().trim().min(1, 'اكتب الإيميل').email('الإيميل مش صحيح'),
  phone: z.string().trim().max(20, 'رقم الموبايل مش صحيح'), // format (incl. Arabic digits, +20) is checked by the server
  gender: z.enum(['male', 'female', 'none']),
});
type Form = z.infer<typeof schema>;

/** Name, email, phone and gender. Email/phone are normalised and checked for duplicates by the server. */
export function EditProfileScreen() {
  const nav = useNavigation();
  const { user, updateUser } = useAuth();
  const { control, handleSubmit, setError, formState: { errors, isSubmitting, isDirty } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', gender: user?.gender ?? 'none' },
  });

  const onSubmit = handleSubmit(async (v) => {
    try {
      const { user: fresh } = await authApi.updateProfile({
        name: v.name.trim(),
        email: v.email.trim(),
        phone: v.phone.trim() || null,
        gender: v.gender === 'none' ? null : v.gender,
      });
      await updateUser(fresh);
      nav.goBack();
    } catch (e) {
      const err = e as ApiError;
      const fields = (['name', 'email', 'phone', 'gender'] as const).filter((f) => err.field?.(f));
      if (fields.length) fields.forEach((f) => setError(f, { message: err.field!(f) }));
      else Alert.alert('محفظتش', err.message);
    }
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Controller control={control} name="name" render={({ field }) => (
          <TextField label="الاسم" icon="person-outline" value={field.value} onChangeText={field.onChange} error={errors.name?.message} />
        )} />
        <Controller control={control} name="email" render={({ field }) => (
          <TextField label="الإيميل" icon="mail-outline" value={field.value} onChangeText={field.onChange} error={errors.email?.message}
            keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
        )} />
        <Controller control={control} name="phone" render={({ field }) => (
          <TextField label="رقم الموبايل (اختياري)" icon="call-outline" placeholder="01012345678" value={field.value}
            onChangeText={field.onChange} error={errors.phone?.message} keyboardType="phone-pad" />
        )} />
        <AppText style={styles.hint}>تقدر تدخل بالإيميل أو برقم الموبايل.</AppText>

        <AppText style={styles.label}>النوع</AppText>
        <Controller control={control} name="gender" render={({ field }) => (
          <Segmented<GenderChoice>
            value={field.value}
            onChange={field.onChange}
            options={[{ value: 'male', label: 'ذكر' }, { value: 'female', label: 'أنثى' }, { value: 'none', label: 'مش محدد' }]}
          />
        )} />

        <Button title="حفظ" icon="checkmark" loading={isSubmitting} disabled={!isDirty} onPress={onSubmit} style={{ marginTop: spacing.xl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  hint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 20, color: colors.muted, marginTop: -spacing.sm },
  label: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, marginTop: spacing.lg, marginBottom: spacing.sm },
});
