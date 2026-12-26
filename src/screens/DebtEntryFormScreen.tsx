import DateTimePicker from '@react-native-community/datetimepicker';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { z } from 'zod';
import { ApiError } from '../api/client';
import { AppText, Button, Chip, TextField } from '../components/ui';
import { useAccounts, useRecordDebtEntry } from '../hooks/queries';
import type { RootStackParamList } from '../navigation/types';
import { colors, font, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { dayLabel } from '../utils/date';
import { actionFor, DIRECTION_META } from '../utils/debts';
import { formatMoney, parseAmountToMinor } from '../utils/money';
import { uuid } from '../utils/uuid';

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Record one movement on a debt: a loan, a repayment, a collection, or an amount added to it. */
export function DebtEntryFormScreen() {
  const nav = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'DebtEntryForm'>>();
  const action = actionFor(params.direction, params.entryType);
  const { data: accounts = [] } = useAccounts();
  const record = useRecordDebtEntry(params.debtId);
  const [showPicker, setShowPicker] = useState(false);
  // One id per form: a retried submit after a dropped connection is recognised, not recorded twice.
  const clientUuid = useRef(uuid()).current;
  const max = action.decreases ? params.balanceMinor : null;

  const schema = z.object({
    amount: z.string()
      .refine((v) => (parseAmountToMinor(v) ?? 0) > 0, 'اكتب مبلغ صحيح أكبر من صفر')
      .refine((v) => max === null || (parseAmountToMinor(v) ?? 0) <= max, `المبلغ أكبر من المتبقي (${formatMoney(max ?? 0)})`),
    account_id: action.cash ? z.number({ error: 'اختار الحساب' }) : z.number().nullable(),
    occurred_at: z.date(),
    notes: z.string().max(500, 'الملاحظات طويلة جداً'),
  });
  type Form = z.infer<typeof schema>;

  const { control, handleSubmit, setValue, setError, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { amount: '', account_id: accounts[0]?.id ?? null, occurred_at: new Date(), notes: '' },
  });
  const [accountId, occurredAt] = useWatch({ control, name: ['account_id', 'occurred_at'] });

  useLayoutEffect(() => { nav.setOptions({ title: action.title }); }, [nav, action.title]);
  useEffect(() => {
    if (action.cash && !accountId && accounts[0]) setValue('account_id', accounts[0].id);
  }, [accounts, accountId, action.cash, setValue]);

  const onSubmit = handleSubmit(async (v) => {
    try {
      await record.mutateAsync({
        client_uuid: clientUuid,
        entry_type: params.entryType,
        amount_minor: parseAmountToMinor(v.amount)!,
        account_id: action.cash ? v.account_id : null,
        occurred_at: v.occurred_at.toISOString(),
        notes: v.notes.trim() || null,
      });
      nav.goBack();
    } catch (e) {
      const err = e as ApiError;
      if (err.field?.('account_id')) setError('account_id', { message: err.field('account_id') });
      else setError('amount', { message: err.field?.('amount_minor') ?? (err.isNetwork ? 'مفيش إنترنت. الحركات دي محتاجة اتصال عشان تتسجّل.' : err.message) });
    }
  });

  const today = startOfDay(new Date());
  const yesterday = new Date(today.getTime() - 86400000);
  const occurredDay = startOfDay(occurredAt).getTime();
  const setDay = (d: Date) => setValue('occurred_at', new Date(d.getFullYear(), d.getMonth(), d.getDate(), new Date().getHours(), new Date().getMinutes()));
  const tone = action.decreases ? colors.income : DIRECTION_META[params.direction].color;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <AppText style={styles.who}>{params.name}</AppText>
        {params.balanceMinor !== null && (
          <AppText style={styles.balance}>
            {params.direction === 'payable' ? 'عليك ليه دلوقتي ' : 'ليك عنده دلوقتي '}{formatMoney(params.balanceMinor)}
          </AppText>
        )}

        <Controller control={control} name="amount" render={({ field }) => (
          <View style={styles.amountBox}>
            <TextInput value={field.value} onChangeText={field.onChange} placeholder="0" placeholderTextColor={colors.border}
              keyboardType="decimal-pad" autoFocus style={[styles.amount, { color: tone }]} accessibilityLabel="المبلغ" />
            <AppText style={styles.currency}>ج.م</AppText>
          </View>
        )} />
        {errors.amount && <AppText style={styles.error}>{errors.amount.message}</AppText>}
        {max !== null && max > 0 && (
          <Chip label={`كل المتبقي (${formatMoney(max, { currency: false })})`} onPress={() => setValue('amount', String(max / 100))} />
        )}

        {action.cash ? (
          <>
            <AppText style={styles.label}>{action.hint}</AppText>
            <View style={styles.wrap}>
              {accounts.map((a) => (
                <Chip key={a.id} label={a.name} active={accountId === a.id}
                  icon={a.type === 'bank' ? 'card' : a.type === 'wallet' ? 'phone-portrait' : 'cash'}
                  onPress={() => setValue('account_id', a.id)} />
              ))}
            </View>
            {errors.account_id && <AppText style={styles.error}>{errors.account_id.message}</AppText>}
          </>
        ) : (
          <View style={styles.note}>
            <AppText style={styles.noteText}>المبلغ ده بيزوّد الدين بس، ومش بيخصم من الكاش لحد ما تسدّده.</AppText>
          </View>
        )}

        <AppText style={styles.label}>التاريخ</AppText>
        <View style={styles.wrap}>
          <Chip label="النهارده" active={occurredDay === today.getTime()} onPress={() => setDay(today)} />
          <Chip label="امبارح" active={occurredDay === yesterday.getTime()} onPress={() => setDay(yesterday)} />
          <Chip icon="calendar-outline" label={occurredDay < yesterday.getTime() ? dayLabel(occurredAt) : 'يوم تاني'}
            active={occurredDay < yesterday.getTime()} onPress={() => setShowPicker(true)} />
        </View>
        {showPicker && (
          <DateTimePicker value={occurredAt} mode="date" maximumDate={new Date()} display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={(e, d) => { setShowPicker(Platform.OS === 'ios'); if (e.type === 'set' && d) setDay(d); }} />
        )}

        <Controller control={control} name="notes" render={({ field }) => (
          <TextField label="ملاحظات" placeholder="اختياري" value={field.value} onChangeText={field.onChange}
            error={errors.notes?.message} style={{ marginTop: spacing.lg }} />
        )} />

        <Button title="تسجيل" icon="checkmark" loading={record.isPending} onPress={onSubmit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  who: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.text, textAlign: 'center' },
  balance: { fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: 2 },
  amountBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    marginTop: spacing.lg, marginBottom: spacing.sm, paddingVertical: spacing.lg, borderRadius: radius.lg,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
  },
  amount: { fontSize: 46, fontFamily: fonts.black, minWidth: 120, textAlign: 'center', paddingVertical: 0 },
  currency: { fontSize: font.lg, color: colors.muted, fontFamily: fonts.bold },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, marginTop: spacing.xl, marginBottom: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: colors.expense, fontSize: font.xs, marginTop: spacing.xs, marginBottom: spacing.xs, textAlign: 'center' },
  note: { backgroundColor: colors.brassSoft, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.xl },
  noteText: { fontSize: 12, lineHeight: 20, color: colors.gold },
});
