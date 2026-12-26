import type { IconName } from '../components/ui';
import type { Debt, DebtDirection, DebtEntry, DebtEntryType } from '../api/types';
import { colors } from '../theme';

export const DIRECTION_META: Record<DebtDirection, { title: string; short: string; color: string; soft: string }> = {
  payable: { title: 'فلوس عليك', short: 'عليك', color: colors.expense, soft: colors.expenseSoft },
  receivable: { title: 'فلوس ليك', short: 'ليك', color: colors.income, soft: colors.incomeSoft },
};

/** Words for each movement, from the owner's point of view. */
const ENTRY_LABEL: Record<DebtDirection, Partial<Record<DebtEntry['entry_type'], string>>> = {
  payable: { opening: 'رصيد سابق', borrow: 'استلفت', repay: 'سدّدت', charge: 'قسط اتضاف على الدين', lend: 'زاد الدين', collect: 'قلّ الدين' },
  receivable: { opening: 'رصيد سابق', lend: 'سلّفت', collect: 'رجعلك', borrow: 'زاد المبلغ', repay: 'قلّ المبلغ', charge: 'زاد المبلغ' },
};

export function entryLabel(direction: DebtDirection, e: DebtEntry): string {
  return ENTRY_LABEL[direction][e.entry_type] ?? (e.amount_minor >= 0 ? 'زيادة' : 'نقص');
}

/** Paying down what you owe, or getting paid back, is good news (green); a growing debt is not. */
export function entryColor(direction: DebtDirection, e: DebtEntry): string {
  if (e.amount_minor < 0) return colors.income;
  return direction === 'payable' ? colors.expense : colors.text;
}

/** What can be recorded on each side, in the owner's words. */
export const ACTIONS: Record<DebtDirection, Array<{
  type: DebtEntryType; label: string; title: string; hint: string; icon: IconName; cash: boolean; decreases: boolean;
}>> = {
  payable: [
    { type: 'repay', label: 'سدّدت', title: 'سدّدت جزء من الدين', hint: 'الفلوس خرجت من', icon: 'arrow-up', cash: true, decreases: true },
    { type: 'borrow', label: 'استلفت', title: 'استلفت فلوس', hint: 'الفلوس دخلت في', icon: 'arrow-down', cash: true, decreases: false },
    { type: 'charge', label: 'قسط اتضاف', title: 'مبلغ اتضاف على الدين', hint: '', icon: 'add', cash: false, decreases: false },
  ],
  receivable: [
    { type: 'collect', label: 'رجعلي', title: 'رجّعلك فلوس', hint: 'الفلوس دخلت في', icon: 'arrow-down', cash: true, decreases: true },
    { type: 'lend', label: 'سلّفت', title: 'سلّفته فلوس', hint: 'الفلوس خرجت من', icon: 'arrow-up', cash: true, decreases: false },
  ],
};

export const actionFor = (direction: DebtDirection, type: DebtEntryType) => ACTIONS[direction].find((a) => a.type === type)!;

export function debtIcon(d: Debt): IconName {
  if (!d.balance_known || /بطاقة|كارت|card/i.test(d.name)) return 'card-outline';
  return d.direction === 'payable' ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline';
}
