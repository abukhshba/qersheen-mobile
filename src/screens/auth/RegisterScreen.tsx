import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation } from '@react-navigation/native';
import { useMutation } from '@tanstack/react-query';
import { useRef } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { ApiError } from '../../api/client';
import { authApi } from '../../api/endpoints';
import { AuthLayout, AuthSwitch } from '../../components/AuthLayout';
import { AppText, Button, TextField, type InputRef } from '../../components/ui';
import { useAuth } from '../../store/auth';
import { colors, radius, spacing } from '../../theme';
import { fonts } from '../../theme/fonts';
import { normalizeDigits } from '../../utils/money';

const schema = z
  .object({
    name: z.string().trim().min(2, 'الاسم قصير جداً').max(100, 'الاسم طويل جداً'),
    email: z.email('البريد الإلكتروني غير صحيح'),
    phone: z
      .string()
      .transform((v) => normalizeDigits(v).replace(/\D/g, ''))
      .refine((v) => v === '' || /^01[0125]\d{8}$/.test(v), 'رقم موبايل مصري غير صحيح (مثال: 01012345678)'),
    password: z.string().min(8, 'كلمة المرور لازم تكون 8 حروف على الأقل'),
    password_confirmation: z.string().min(1, 'أكّد كلمة المرور'),
  })
  .refine((v) => v.password === v.password_confirmation, { path: ['password_confirmation'], message: 'كلمتين المرور مش متطابقين' });

type FormIn = z.input<typeof schema>;
type FormOut = z.output<typeof schema>;

const STRENGTH = [
  { label: 'ضعيفة', color: colors.expense },
  { label: 'ضعيفة', color: colors.expense },
  { label: 'متوسطة', color: colors.warning },
  { label: 'كويسة', color: '#65A30D' },
  { label: 'قوية', color: colors.income },
];

function passwordScore(p: string): number {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Za-z]/.test(p) && /\d/.test(p)) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s++;
  return s;
}

function StrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const score = passwordScore(password);
  const { label, color } = STRENGTH[score];
  return (
    <View style={styles.meter}>
      <View style={styles.bars}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.bar, { backgroundColor: i < score ? color : colors.border }]} />
        ))}
      </View>
      <AppText style={[styles.meterLabel, { color }]}>{label}</AppText>
    </View>
  );
}

export function RegisterScreen() {
  const nav = useNavigation();
  const { signIn } = useAuth();
  const refs = {
    email: useRef<InputRef>(null),
    phone: useRef<InputRef>(null),
    password: useRef<InputRef>(null),
    confirm: useRef<InputRef>(null),
  };

  const { control, handleSubmit, formState: { errors } } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', phone: '', password: '', password_confirmation: '' },
  });
  const password = useWatch({ control, name: 'password' });

  const register = useMutation({
    mutationFn: (v: FormOut) => authApi.register({ ...v, email: v.email.toLowerCase(), phone: v.phone || undefined }),
    onSuccess: signIn,
  });
  const apiError = register.error instanceof ApiError ? register.error : null;
  const submit = () => handleSubmit((v) => register.mutate(v))();
  const err = (name: keyof FormIn) => errors[name]?.message ?? apiError?.field(name);

  return (
    <AuthLayout
      title="حساب جديد في دقيقة"
      subtitle="سجّل مصاريفك ودخلك، وحط ميزانية لكل بند."
      note="أول 30 يوم بكل المزايا مجاناً — من غير كارت"
      footer={<AuthSwitch question="عندك حساب؟" action="سجّل دخول" onPress={() => nav.goBack()} />}
    >
      {apiError && !apiError.errors && (
        <View style={styles.alert}>
          <AppText style={styles.alertText}>{apiError.message}</AppText>
        </View>
      )}

      <Controller control={control} name="name" render={({ field }) => (
        <TextField
          label="الاسم"
          icon="person-outline"
          placeholder="اسمك بالكامل"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => refs.email.current?.focus()}
          value={field.value}
          onChangeText={field.onChange}
          error={err('name')}
        />
      )} />

      <Controller control={control} name="email" render={({ field }) => (
        <TextField
          ref={refs.email}
          label="البريد الإلكتروني"
          icon="mail-outline"
          placeholder="name@mail.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => refs.phone.current?.focus()}
          value={field.value}
          onChangeText={field.onChange}
          error={err('email')}
        />
      )} />

      <Controller control={control} name="phone" render={({ field }) => (
        <TextField
          ref={refs.phone}
          label="رقم الموبايل (اختياري)"
          icon="call-outline"
          placeholder="01xxxxxxxxx"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={14}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => refs.password.current?.focus()}
          value={field.value}
          onChangeText={field.onChange}
          error={err('phone')}
        />
      )} />

      <Controller control={control} name="password" render={({ field }) => (
        <View style={{ marginBottom: spacing.md }}>
          <TextField
            ref={refs.password}
            label="كلمة المرور"
            icon="lock-closed-outline"
            password
            placeholder="8 حروف على الأقل"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => refs.confirm.current?.focus()}
            value={field.value}
            onChangeText={field.onChange}
            error={err('password')}
            style={{ marginBottom: 0 }}
          />
          <StrengthMeter password={password} />
        </View>
      )} />

      <Controller control={control} name="password_confirmation" render={({ field }) => (
        <TextField
          ref={refs.confirm}
          label="تأكيد كلمة المرور"
          icon="shield-checkmark-outline"
          password
          placeholder="اكتبها تاني"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
          value={field.value}
          onChangeText={field.onChange}
          error={err('password_confirmation')}
        />
      )} />

      <Button title="إنشاء الحساب" loading={register.isPending} onPress={submit} style={styles.cta} />
      <AppText variant="small" style={styles.terms}>بإنشاء الحساب أنت موافق على شروط الاستخدام وسياسة الخصوصية</AppText>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  alert: { backgroundColor: colors.expenseSoft, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.lg },
  alertText: { color: colors.expense, fontFamily: fonts.semibold, textAlign: 'center' },
  meter: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  meterLabel: { fontFamily: fonts.bold, fontSize: 12, minWidth: 44 },
  cta: { marginTop: spacing.sm, height: 56, borderRadius: radius.md },
  terms: { textAlign: 'center', marginTop: spacing.md, lineHeight: 20 },
});
