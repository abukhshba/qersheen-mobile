import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  accountsApi, aiApi, budgetsApi, categoriesApi, dashboardApi, debtsApi, subscriptionApi, transactionsApi,
} from '../api/endpoints';
import type { Account, Category, Debt, ExpenseRange, SubscriptionStatus, Transaction, TransactionFilters, TxType } from '../api/types';
import { outbox } from '../store/outbox';

export const keys = {
  dashboard: (month: string) => ['dashboard', month] as const,
  transactions: (f: TransactionFilters) => ['transactions', f] as const,
  accounts: ['accounts'] as const,
  categories: ['categories'] as const,
  budgets: (month: string) => ['budgets', month] as const,
  subscription: ['subscription'] as const,
  weekly: ['ai', 'weekly'] as const,
  debts: ['debts'] as const,
  debt: (id: number) => ['debts', id] as const,
};

/** Expenses chart for a range (key sits under 'dashboard' so syncs and debt writes refresh it). */
export const useExpenseSeries = (range: ExpenseRange) =>
  useQuery({
    queryKey: ['dashboard', 'expenses', range] as const,
    queryFn: () => dashboardApi.expenses(range),
    placeholderData: keepPreviousData, // keep the old bars on screen while the next range loads
  });

export const useDashboard = (month: string) =>
  useQuery({ queryKey: keys.dashboard(month), queryFn: () => dashboardApi.summary(month) });

export const useTransactions = (filters: TransactionFilters) =>
  useInfiniteQuery({
    queryKey: keys.transactions(filters),
    queryFn: ({ pageParam }) => transactionsApi.list({ ...filters, page: pageParam, per_page: 30 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  });

export const useAccounts = () =>
  useQuery({ queryKey: keys.accounts, queryFn: async () => (await accountsApi.list()).items, staleTime: 5 * 60_000 });

export const useCategories = () =>
  useQuery({
    queryKey: keys.categories,
    queryFn: async () => (await categoriesApi.list()).items,
    staleTime: 60 * 60_000,
  });

export const useCategoriesByType = (type: TxType): Category[] => {
  const { data } = useCategories();
  return (data ?? []).filter((c) => c.type === type);
};

export const useBudgets = (month: string) =>
  useQuery({ queryKey: keys.budgets(month), queryFn: async () => (await budgetsApi.list(month)).items });

export const useSubscription = () =>
  useQuery<SubscriptionStatus>({ queryKey: keys.subscription, queryFn: subscriptionApi.show, staleTime: 5 * 60_000 });

export const useDebts = () => useQuery({ queryKey: keys.debts, queryFn: debtsApi.list });

export const useDebt = (id: number) => useQuery({ queryKey: keys.debt(id), queryFn: () => debtsApi.show(id) });

export const useWeeklySummary = (enabled: boolean) =>
  useQuery({ queryKey: keys.weekly, queryFn: () => aiApi.weeklySummary(), enabled, staleTime: 30 * 60_000 });

/**
 * Save (create or edit) a transaction through the offline outbox. Resolves as soon as the change
 * is queued locally; the sync engine pushes it to the server when online.
 */
export function useSaveTransaction() {
  return useMutation({
    mutationFn: async (input: {
      tx: Omit<Transaction, 'id' | 'updated_at' | 'deleted_at' | 'category' | 'account'>;
      category?: Category | null;
      account?: Account | null;
    }) => {
      const now = new Date().toISOString();
      const { tx, category, account } = input;
      await outbox.put({
        change: {
          client_uuid: tx.client_uuid,
          account_id: tx.account_id,
          category_id: tx.category_id,
          type: tx.type,
          amount_minor: tx.amount_minor,
          notes: tx.notes,
          occurred_at: tx.occurred_at,
          updated_at: now,
          deleted_at: null,
        },
        preview: {
          ...tx,
          id: null,
          pending: true,
          updated_at: now,
          category: category ? { id: category.id, name_ar: category.name_ar, icon: category.icon, color: category.color } : null,
          account: account ? { id: account.id, name: account.name, type: account.type } : null,
        },
      });
    },
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tx: Transaction) => {
      const now = new Date().toISOString();
      await outbox.put({
        change: {
          client_uuid: tx.client_uuid, account_id: tx.account_id, category_id: tx.category_id, type: tx.type,
          amount_minor: tx.amount_minor, notes: tx.notes, occurred_at: tx.occurred_at, updated_at: now, deleted_at: now,
        },
        preview: { ...tx, deleted_at: now, pending: true },
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['transactions'] }),
  });
}

export function useSaveBudget(month: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { id?: number; category_id: number | null; limit_minor: number }) =>
      b.id ? budgetsApi.update(b.id, { limit_minor: b.limit_minor }) : budgetsApi.create({ ...b, month }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.budgets(month) }),
  });
}

export function useDeleteBudget(month: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => budgetsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.budgets(month) }),
  });
}

export function useSaveAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { id?: number; name: string; type: Account['type']; balance_minor: number }) =>
      a.id ? accountsApi.update(a.id, a) : accountsApi.create(a),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.accounts });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

/** Debt writes go straight to the server (they need a fresh balance check), then refresh every view of money. */
function useDebtWrite<V>(fn: (v: V) => Promise<Debt>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    networkMode: 'online',
    onSuccess: (debt) => {
      qc.setQueryData(keys.debt(debt.id), debt);
      qc.invalidateQueries({ queryKey: keys.debts });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: keys.accounts });
    },
  });
}

export const useCreateDebt = () => useDebtWrite(debtsApi.create);

export const useRecordDebtEntry = (debtId: number) =>
  useDebtWrite((body: Parameters<typeof debtsApi.addEntry>[1]) => debtsApi.addEntry(debtId, body));

export const useDeleteDebtEntry = (debtId: number) => useDebtWrite((entryId: number) => debtsApi.removeEntry(debtId, entryId));
