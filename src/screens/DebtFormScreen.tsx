import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { z } from 'zod';
import { ApiError } from '../api/client';
import type { DebtDirection } from '../api/types';
import { AppText, Button, Segmented, TextField } from '../components/ui';
import { useCreateDebt } from '../hooks/queries';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { parseAmountToMinor } from '../utils/money';

const schema = z.object({
  name: z.string().trim().min(1, 'اكتب الاسم').max(100, 'الاسم طويل جداً'),
  direction: z.enum(['payable', 'receivable']),
  opening: z.string().refine((v) => v.trim() === '' || parseAmountToMinor(v) !== null, 'اكتب مبلغ صحيح'),
  notes: z.string().max(500, 'الملاحظات طويلة جداً'),
});
type Form = z.infer<typeof schema>;

/** A new person (or card) you owe, or who owes you. An existing balance is recorded without moving cash. */
export function DebtFormScreen() {
  const nav = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'DebtForm'>>();
  const create = useCreateDebt();
  const { control, handleSubmit, setError, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', direction: params?.direction ?? 'payable', opening: '', notes: '' },
  });
  const direction = useWatch({ control, name: 'direction' });

  const onSubmit = handleSubmit(async (v) => {
    try {
      const debt = await create.mutateAsync({
        name: v.name.trim(),
        direction: v.direction,
        opening_balance_minor: parseAmountToMinor(v.opening) ?? 0,
        notes: v.notes.trim() || null,
      });
      nav.goBack();
      nav.navigate('DebtDetail', { id: debt.id, name: debt.name });
    } catch (e) {
      const err = e as ApiError;
      setError('name', { message: err.field?.('name') ?? err.message });
    }
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Controller control={control} name="direction" render={({ field }) => (
          <Segmented<DebtDirection>
            value={field.value}
            onChange={field.onChange}
            options={[{ value: 'payable', label: 'عليّا ليه', color: colors.expense }, { value: 'receivable', label: 'ليّا عنده', color: colors.income }]}
          />
        )} />

        <Controller control={control} name="name" render={({ field }) => (
          <TextField label="الاسم" placeholder="مثلاً: أخويا، أحمد من الشغل، بطاقة البنك" value={field.value}
            onChangeText={field.onChange} error={errors.name?.message} autoFocus style={{ marginTop: spacing.xl }} />
        )} />

        <Controller control={control} name="opening" render={({ field }) => (
          <TextField
            label={direction === 'payable' ? 'عليك ليه كام دلوقتي؟ (اختياري)' : 'ليك عنده كام دلوقتي؟ (اختياري)'}
            placeholder="0" keyboardType="decimal-pad" value={field.value} onChangeText={field.onChange} error={errors.opening?.message}
          />
        )} />
        <AppText style={styles.hint}>
          المبلغ ده بيتسجّل كرصيد سابق ومش بيأثّر على الكاش. لو هتستلف أو تسلّف دلوقتي، سجّلها كحركة بعد ما تضيف الشخص.
        </AppText>

        <Controller control={control} name="notes" render={({ field }) => (
          <TextField label="ملاحظات" placeholder="اختياري" value={field.value} onChangeText={field.onChange} error={errors.notes?.message} style={{ marginTop: spacing.lg }} />
        )} />

        <Button title="إضافة" icon="checkmark" loading={create.isPending} onPress={onSubmit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  hint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 20, color: colors.muted, marginTop: -spacing.sm },
});
