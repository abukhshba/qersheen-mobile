import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet } from 'react-native';
import { z } from 'zod';
import { ApiError } from '../api/client';
import type { AccountType } from '../api/types';
import { AppText, Button, Segmented, TextField } from '../components/ui';
import { useSaveAccount } from '../hooks/queries';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing } from '../theme';
import { minorToInput, normalizeDigits, parseAmountToMinor } from '../utils/money';

const schema = z.object({
  name: z.string().trim().min(1, 'اكتب اسم الحساب').max(100),
  type: z.enum(['cash', 'bank', 'wallet']),
  balance: z.string().refine((v) => {
    const s = normalizeDigits(v);
    return s === '' || parseAmountToMinor(s.replace(/^-/, '')) !== null;
  }, 'رصيد غير صحيح'),
});
type Form = z.infer<typeof schema>;

export function AccountFormScreen() {
  const nav = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'AccountForm'>>();
  const account = params?.account;
  const save = useSaveAccount();
  const { control, handleSubmit, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: account?.name ?? '',
      type: account?.type ?? 'wallet',
      balance: account ? `${account.balance_minor < 0 ? '-' : ''}${minorToInput(account.balance_minor)}` : '',
    },
  });
  const apiError = save.error instanceof ApiError ? save.error : null;

  const onSubmit = handleSubmit(async (v) => {
    const s = normalizeDigits(v.balance);
    const minor = s ? (parseAmountToMinor(s.replace(/^-/, '')) ?? 0) * (s.startsWith('-') ? -1 : 1) : 0;
    await save.mutateAsync({ id: account?.id, name: v.name, type: v.type, balance_minor: minor });
    nav.goBack();
  });

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Controller control={control} name="type" render={({ field }) => (
        <Segmented<AccountType> value={field.value} onChange={field.onChange}
          options={[{ value: 'cash', label: 'كاش' }, { value: 'bank', label: 'بنك' }, { value: 'wallet', label: 'محفظة' }]} />
      )} />
      <Controller control={control} name="name" render={({ field }) => (
        <TextField label="اسم الحساب" placeholder="مثلاً: فودافون كاش، بنك مصر، إنستاباي" value={field.value} onChangeText={field.onChange}
          error={errors.name?.message ?? apiError?.field('name')} style={{ marginTop: spacing.lg }} />
      )} />
      <Controller control={control} name="balance" render={({ field }) => (
        <TextField label={account ? 'الرصيد الحالي (ج.م)' : 'الرصيد الافتتاحي (ج.م)'} placeholder="0" keyboardType="numbers-and-punctuation"
          value={field.value} onChangeText={field.onChange} error={errors.balance?.message ?? apiError?.field('balance_minor')} />
      )} />
      {account && <AppText variant="small" style={{ marginBottom: spacing.md }}>تعديل الرصيد بيظبط الرصيد الافتتاحي من غير ما يغيّر معاملاتك.</AppText>}
      {apiError && !apiError.errors && <AppText style={{ color: colors.expense, marginBottom: spacing.md }}>{apiError.message}</AppText>}
      <Button title="حفظ" loading={save.isPending} onPress={onSubmit} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.bg, flexGrow: 1 },
});
