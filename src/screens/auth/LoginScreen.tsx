import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation } from '@react-navigation/native';
import { useMutation } from '@tanstack/react-query';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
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

const schema = z.object({
  login: z.string().trim().min(1, 'اكتب البريد الإلكتروني أو رقم الموبايل'),
  password: z.string().min(1, 'اكتب كلمة المرور'),
});
type Form = z.infer<typeof schema>;

export function LoginScreen() {
  const nav = useNavigation();
  const { signIn } = useAuth();
  const passwordRef = useRef<InputRef>(null);
  const { control, handleSubmit, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { login: '', password: '' },
  });

  const login = useMutation({
    mutationFn: (v: Form) => authApi.login({ login: normalizeDigits(v.login), password: v.password }),
    onSuccess: signIn,
  });
  const apiError = login.error instanceof ApiError ? login.error : null;
  const submit = () => handleSubmit((v) => login.mutate(v))();

  return (
    <AuthLayout
      title="أهلاً بيك تاني"
      subtitle="ادخل بياناتك وكمّل متابعة مصروفك."
      footer={<AuthSwitch question="معندكش حساب؟" action="اعمل حساب جديد" onPress={() => nav.navigate('Register')} />}
    >
      {apiError && !apiError.errors && (
        <View style={styles.alert}>
          <AppText style={styles.alertText}>{apiError.message}</AppText>
        </View>
      )}

      <Controller control={control} name="login" render={({ field }) => (
        <TextField
          label="البريد الإلكتروني أو رقم الموبايل"
          icon="person-outline"
          placeholder="name@mail.com أو 01xxxxxxxxx"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          submitBehavior="submit"
          value={field.value}
          onChangeText={field.onChange}
          error={errors.login?.message ?? apiError?.field('login')}
        />
      )} />

      <Controller control={control} name="password" render={({ field }) => (
        <TextField
          ref={passwordRef}
          label="كلمة المرور"
          icon="lock-closed-outline"
          password
          placeholder="••••••••"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          value={field.value}
          onChangeText={field.onChange}
          error={errors.password?.message}
        />
      )} />

      <Button title="دخول" loading={login.isPending} onPress={submit} style={styles.cta} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  alert: { backgroundColor: colors.expenseSoft, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.lg },
  alertText: { color: colors.expense, fontFamily: fonts.semibold, textAlign: 'center' },
  cta: { marginTop: spacing.sm, height: 56, borderRadius: radius.md },
});
