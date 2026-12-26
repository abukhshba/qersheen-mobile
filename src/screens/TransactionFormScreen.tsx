import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { onlineManager, useQuery } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { z } from 'zod';
import { aiApi } from '../api/endpoints';
import type { TxType } from '../api/types';
import { AppText, Button, Chip, Segmented, TextField } from '../components/ui';
import { useAccounts, useCategoriesByType, useDeleteTransaction, useSaveTransaction, useSubscription } from '../hooks/queries';
import type { RootStackParamList } from '../navigation/types';
import { colors, font, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { dayLabel } from '../utils/date';
import { minorToInput, parseAmountToMinor } from '../utils/money';
import { uuid } from '../utils/uuid';

const schema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.string().refine((v) => (parseAmountToMinor(v) ?? 0) > 0, 'اكتب مبلغ صحيح أكبر من صفر'),
  account_id: z.number({ error: 'اختار الحساب' }),
  category_id: z.number().nullable(),
  notes: z.string().max(500, 'الملاحظات طويلة جداً'),
  occurred_at: z.date(),
});
type Form = z.infer<typeof schema>;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function TransactionFormScreen() {
  const nav = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'TransactionForm'>>();
  const editing = params?.transaction;
  const { data: accounts = [] } = useAccounts();
  const { data: sub } = useSubscription();
  const save = useSaveTransaction();
  const remove = useDeleteTransaction();
  const [showPicker, setShowPicker] = useState(false);
  const [categoryTouched, setCategoryTouched] = useState(!!editing?.category_id);

  const { control, handleSubmit, setValue, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: editing?.type ?? params?.type ?? 'expense',
      amount: editing ? minorToInput(editing.amount_minor) : '',
      account_id: editing?.account_id ?? accounts[0]?.id,
      category_id: editing?.category_id ?? null,
      notes: editing?.notes ?? '',
      occurred_at: editing ? new Date(editing.occurred_at) : new Date(),
    },
  });

  const [type, categoryId, accountId, occurredAt, notes] = useWatch({ control, name: ['type', 'category_id', 'account_id', 'occurred_at', 'notes'] });
  const categories = useCategoriesByType(type as TxType);

  useLayoutEffect(() => {
    nav.setOptions({ title: editing ? 'تعديل المعاملة' : type === 'income' ? 'دخل جديد' : 'مصروف جديد' });
  }, [nav, editing, type]);

  // Accounts may arrive after first render (fresh install): default to the first one.
  useEffect(() => {
    if (!accountId && accounts[0]) setValue('account_id', accounts[0].id);
  }, [accounts, accountId, setValue]);

  // AI smart categorization (Pro/trial): suggest a category from the notes as the user types.
  const [debouncedNotes, setDebouncedNotes] = useState(notes);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedNotes(notes.trim()), 600);
    return () => clearTimeout(t);
  }, [notes]);
  const suggestion = useQuery({
    queryKey: ['ai', 'suggest', type, debouncedNotes],
    queryFn: () => aiApi.suggestCategory(debouncedNotes, type as TxType),
    enabled: !!sub?.has_pro_access && !categoryTouched && debouncedNotes.length >= 3 && onlineManager.isOnline(),
    staleTime: Infinity,
    retry: false,
    networkMode: 'online',
  });
  const suggested = suggestion.data?.category && suggestion.data.category.id !== categoryId ? suggestion.data.category : null;

  const onSubmit = handleSubmit(async (v) => {
    const category = categories.find((c) => c.id === v.category_id) ?? null;
    await save.mutateAsync({
      tx: {
        client_uuid: editing?.client_uuid ?? uuid(),
        account_id: v.account_id,
        category_id: v.category_id,
        type: v.type,
        amount_minor: parseAmountToMinor(v.amount)!,
        notes: v.notes.trim() || null,
        occurred_at: v.occurred_at.toISOString(),
      },
      category,
      account: accounts.find((a) => a.id === v.account_id) ?? null,
    });
    nav.goBack();
  });

  const onDelete = () =>
    Alert.alert('حذف المعاملة', 'متأكد إنك عايز تحذف المعاملة دي؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => { await remove.mutateAsync(editing!); nav.goBack(); } },
    ]);

  // Debt cash legs and balance adjustments are managed from the debts screen / an import, never edited here.
  if (editing?.kind && editing.kind !== 'regular') {
    const isDebt = editing.kind === 'debt';
    return (
      <View style={[styles.container, { flex: 1, justifyContent: 'center' }]}>
        <View style={styles.locked}>
          <Ionicons name={isDebt ? 'swap-horizontal' : 'scale'} size={28} color={colors.gold} />
          <AppText style={styles.lockedTitle}>{isDebt ? 'دي حركة دين أو سلفة' : 'دي تسوية رصيد'}</AppText>
          <AppText style={styles.lockedText}>
            {isDebt
              ? 'عشان رصيدك والديون يفضلوا مظبوطين، الحركة دي بتتعدّل أو تتحذف من شاشة الديون والسلف.'
              : 'التسوية دي اتعملت عشان الرصيد يطابق الرصيد المؤكد، ومينفعش تتعدّل من هنا.'}
          </AppText>
          {editing.notes ? <AppText style={styles.lockedNote}>{editing.notes}</AppText> : null}
        </View>
        {isDebt && <Button title="افتح الديون والسلف" icon="people-outline" onPress={() => { nav.goBack(); nav.navigate('Debts'); }} />}
      </View>
    );
  }

  const today = startOfDay(new Date());
  const yesterday = new Date(today.getTime() - 86400000);
  const occurredDay = startOfDay(occurredAt).getTime();
  const setDay = (d: Date) => {
    const keep = new Date(occurredAt);
    setValue('occurred_at', new Date(d.getFullYear(), d.getMonth(), d.getDate(), keep.getHours(), keep.getMinutes()));
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Controller control={control} name="type" render={({ field }) => (
          <Segmented<TxType>
            value={field.value}
            onChange={(t) => { field.onChange(t); setValue('category_id', null); setCategoryTouched(false); }}
            options={[{ value: 'expense', label: 'مصروف', color: colors.expense }, { value: 'income', label: 'دخل', color: colors.income }]}
          />
        )} />

        <Controller control={control} name="amount" render={({ field }) => (
          <View style={styles.amountBox}>
            <TextInput
              value={field.value}
              onChangeText={field.onChange}
              placeholder="0"
              placeholderTextColor={colors.border}
              keyboardType="decimal-pad"
              autoFocus={!editing}
              style={[styles.amount, { color: type === 'income' ? colors.income : colors.text }]}
              accessibilityLabel="المبلغ"
            />
            <AppText style={styles.currency}>ج.م</AppText>
          </View>
        )} />
        {errors.amount && <AppText style={styles.error}>{errors.amount.message}</AppText>}

        <AppText style={styles.label}>الفئة</AppText>
        {suggested && (
          <Pressable style={styles.suggest} onPress={() => { setValue('category_id', suggested.id); setCategoryTouched(true); }}>
            <Ionicons name="bulb-outline" size={16} color={colors.gold} />
            <AppText style={styles.suggestText}>شكلها «{suggested.name_ar}»</AppText>
            <AppText style={styles.suggestAction}>اختارها</AppText>
          </Pressable>
        )}
        <View style={styles.wrap}>
          {categories.map((c) => (
            <Chip key={c.id} label={c.name_ar} icon={c.icon as never} color={c.color} active={categoryId === c.id}
              onPress={() => { setValue('category_id', categoryId === c.id ? null : c.id); setCategoryTouched(true); }} />
          ))}
        </View>

        <AppText style={styles.label}>الحساب</AppText>
        <View style={styles.wrap}>
          {accounts.map((a) => (
            <Chip key={a.id} label={a.name} active={accountId === a.id}
              icon={a.type === 'bank' ? 'card' : a.type === 'wallet' ? 'phone-portrait' : 'cash'}
              onPress={() => setValue('account_id', a.id)} />
          ))}
        </View>
        {errors.account_id && <AppText style={styles.error}>{errors.account_id.message}</AppText>}

        <AppText style={styles.label}>التاريخ</AppText>
        <View style={styles.wrap}>
          <Chip label="النهارده" active={occurredDay === today.getTime()} onPress={() => setDay(today)} />
          <Chip label="امبارح" active={occurredDay === yesterday.getTime()} onPress={() => setDay(yesterday)} />
          <Chip
            icon="calendar-outline"
            label={occurredDay < yesterday.getTime() ? dayLabel(occurredAt) : 'يوم تاني'}
            active={occurredDay < yesterday.getTime()}
            onPress={() => setShowPicker(true)}
          />
        </View>
        {showPicker && (
          <DateTimePicker
            value={occurredAt}
            mode="date"
            maximumDate={new Date()}
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={(e, d) => { setShowPicker(Platform.OS === 'ios'); if (e.type === 'set' && d) setDay(d); }}
          />
        )}

        <Controller control={control} name="notes" render={({ field }) => (
          <TextField
            label="ملاحظات"
            placeholder={type === 'expense' ? 'مثلاً: بنزين، طلبات البيت، قسط الجمعية' : 'مثلاً: مرتب ديسمبر'}
            value={field.value}
            onChangeText={field.onChange}
            error={errors.notes?.message}
            style={{ marginTop: spacing.lg }}
          />
        )} />

        <Button title="حفظ" icon="checkmark" loading={save.isPending} onPress={onSubmit} />
        {editing && <Button title="حذف المعاملة" variant="danger" icon="trash-outline" onPress={onDelete} style={{ marginTop: spacing.md }} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl, backgroundColor: colors.bg },
  amountBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    marginTop: spacing.lg, paddingVertical: spacing.lg, borderRadius: radius.lg,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
  },
  amount: { fontSize: 46, fontFamily: fonts.black, minWidth: 120, textAlign: 'center', paddingVertical: 0 },
  currency: { fontSize: font.lg, color: colors.muted, fontFamily: fonts.bold },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, marginTop: spacing.xl, marginBottom: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: colors.expense, fontSize: font.xs, marginTop: spacing.xs, textAlign: 'center' },
  suggest: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.brassSoft,
    borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 10, marginBottom: spacing.sm,
  },
  suggestText: { flex: 1, fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
  suggestAction: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.gold, textDecorationLine: 'underline' },
  locked: {
    alignItems: 'center', gap: spacing.sm, backgroundColor: colors.card, borderRadius: radius.xl,
    borderWidth: 1, borderColor: colors.border, padding: spacing.xl,
  },
  lockedTitle: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.text, textAlign: 'center' },
  lockedText: { fontSize: 13, lineHeight: 22, color: colors.muted, textAlign: 'center' },
  lockedNote: { fontSize: 12, lineHeight: 20, color: colors.gold, textAlign: 'center' },
});
