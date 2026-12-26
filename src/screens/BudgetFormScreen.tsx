import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { ApiError } from '../api/client';
import { AppText, Button, Chip, TextField } from '../components/ui';
import { useBudgets, useCategoriesByType, useDeleteBudget, useSaveBudget } from '../hooks/queries';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing } from '../theme';
import { monthLabel } from '../utils/date';
import { minorToInput, parseAmountToMinor } from '../utils/money';

const schema = z.object({
  category_id: z.number().nullable(),
  limit: z.string().refine((v) => (parseAmountToMinor(v) ?? 0) > 0, 'اكتب حد صحيح للميزانية'),
});
type Form = z.infer<typeof schema>;

export function BudgetFormScreen() {
  const nav = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'BudgetForm'>>();
  const { month, budget } = params;
  const categories = useCategoriesByType('expense');
  const { data: existing = [] } = useBudgets(month);
  const save = useSaveBudget(month);
  const remove = useDeleteBudget(month);

  const { control, handleSubmit, setValue, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { category_id: budget?.category_id ?? null, limit: budget ? minorToInput(budget.limit_minor) : '' },
  });
  const categoryId = useWatch({ control, name: 'category_id' });
  const taken = new Set(existing.filter((b) => b.id !== budget?.id).map((b) => b.category_id ?? 0));
  const apiError = save.error instanceof ApiError ? save.error : null;

  const onSubmit = handleSubmit(async (v) => {
    await save.mutateAsync({ id: budget?.id, category_id: v.category_id, limit_minor: parseAmountToMinor(v.limit)! });
    nav.goBack();
  });

  const onDelete = () =>
    Alert.alert('حذف الميزانية', 'متأكد؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => { await remove.mutateAsync(budget!.id); nav.goBack(); } },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <AppText variant="muted">ميزانية شهر {monthLabel(month)}</AppText>

      <AppText style={styles.label}>البند</AppText>
      <View style={styles.wrap}>
        {(!taken.has(0) || categoryId === null) && (
          <Chip label="الميزانية العامة" icon="wallet" active={categoryId === null} onPress={() => !budget && setValue('category_id', null)} />
        )}
        {categories.filter((c) => !taken.has(c.id)).map((c) => (
          <Chip key={c.id} label={c.name_ar} icon={c.icon as never} color={c.color} active={categoryId === c.id}
            onPress={() => !budget && setValue('category_id', c.id)} />
        ))}
      </View>
      {apiError?.field('category_id') && <AppText style={styles.error}>{apiError.field('category_id')}</AppText>}

      <Controller control={control} name="limit" render={({ field }) => (
        <TextField
          label="الحد الأقصى (ج.م)"
          placeholder="مثلاً 3000"
          keyboardType="decimal-pad"
          value={field.value}
          onChangeText={field.onChange}
          error={errors.limit?.message ?? apiError?.field('limit_minor')}
          style={{ marginTop: spacing.lg }}
        />
      )} />

      {apiError && !apiError.errors && <AppText style={styles.error}>{apiError.message}</AppText>}
      <Button title="حفظ" loading={save.isPending} onPress={onSubmit} />
      {budget && <Button title="حذف الميزانية" variant="danger" onPress={onDelete} style={{ marginTop: spacing.md }} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.bg, flexGrow: 1 },
  label: { fontWeight: '700', fontSize: 14, color: colors.muted, marginTop: spacing.xl, marginBottom: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: colors.expense, marginVertical: spacing.sm },
});
