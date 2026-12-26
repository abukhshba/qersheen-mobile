import type { NavigatorScreenParams } from '@react-navigation/native';
import type { Account, Budget, DebtDirection, DebtEntryType, Transaction, TxType } from '../api/types';

export type TabParamList = {
  Dashboard: undefined;
  Transactions: undefined;
  Budgets: undefined;
  Assistant: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Tabs: NavigatorScreenParams<TabParamList>;
  TransactionForm: { transaction?: Transaction; type?: TxType } | undefined;
  BudgetForm: { month: string; budget?: Budget };
  AccountForm: { account?: Account } | undefined;
  EditProfile: undefined;
  ChangePassword: undefined;
  Debts: undefined;
  DebtDetail: { id: number; name: string };
  DebtForm: { direction?: DebtDirection } | undefined;
  DebtEntryForm: { debtId: number; name: string; direction: DebtDirection; entryType: DebtEntryType; balanceMinor: number | null };
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
