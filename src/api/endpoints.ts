import { api } from './client';
import type {
  Account, AccountType, AuthPayload, Budget, Category, DashboardSummary, Paginated, SubscriptionStatus,
  SyncChange, SyncResult, Transaction, TransactionFilters, TxType, User, WeeklySummary, Debt, DebtDirection, DebtEntryType, DebtsOverview, ExpenseRange, Gender, ExpenseSeries,
} from './types';

export const authApi = {
  login: (body: { login: string; password: string }) => api.post<AuthPayload>('/auth/login', { ...body, device_name: 'mobile' }),
  register: (body: { name: string; email: string; phone?: string; password: string; password_confirmation: string }) =>
    api.post<AuthPayload>('/auth/register', { ...body, device_name: 'mobile' }),
  logout: () => api.post<null>('/auth/logout'),
  me: () => api.get<{ user: User; subscription: SubscriptionStatus }>('/auth/me'),
  updateProfile: (body: { name: string; email: string; phone: string | null; gender: Gender | null }) =>
    api.put<{ user: User }>('/auth/me', body),
  changePassword: (body: { current_password: string; password: string; password_confirmation: string }) =>
    api.put<null>('/auth/password', body),
};

export const dashboardApi = {
  summary: (month: string) => api.get<DashboardSummary>('/dashboard/summary', { month }),
  expenses: (range: ExpenseRange) => api.get<ExpenseSeries>('/dashboard/expenses', { range }),
};

export const accountsApi = {
  list: () => api.get<Paginated<Account>>('/accounts', { per_page: 100 }),
  create: (body: { name: string; type: AccountType; balance_minor?: number }) => api.post<Account>('/accounts', body),
  update: (id: number, body: Partial<{ name: string; type: AccountType; balance_minor: number }>) => api.put<Account>(`/accounts/${id}`, body),
  remove: (id: number) => api.delete<null>(`/accounts/${id}`),
};

export const categoriesApi = {
  list: () => api.get<Paginated<Category>>('/categories', { per_page: 200 }),
  create: (body: { name_ar: string; type: TxType; icon?: string; color?: string }) => api.post<Category>('/categories', body),
};

export const transactionsApi = {
  list: (filters: TransactionFilters & { page?: number; per_page?: number }) =>
    api.get<Paginated<Transaction>>('/transactions', filters),
  sync: (changes: SyncChange[], last_synced_at: string | null) =>
    api.post<SyncResult>('/transactions/sync', { changes, last_synced_at }),
};

export const budgetsApi = {
  list: (month: string) => api.get<Paginated<Budget>>('/budgets', { month, per_page: 100 }),
  create: (body: { category_id: number | null; month: string; limit_minor: number }) => api.post<Budget>('/budgets', body),
  update: (id: number, body: { limit_minor: number }) => api.put<Budget>(`/budgets/${id}`, body),
  remove: (id: number) => api.delete<null>(`/budgets/${id}`),
};

export const subscriptionApi = {
  show: () => api.get<SubscriptionStatus>('/subscription'),
};

export const aiApi = {
  weeklySummary: (refresh = false) => api.get<WeeklySummary>('/ai/weekly-summary', refresh ? { refresh: 1 } : undefined),
  suggestCategory: (text: string, type: TxType) =>
    api.post<{ category_id: number | null; category: Category | null; confidence: number }>('/ai/suggest-category', { text, type }),
};

export const debtsApi = {
  list: () => api.get<DebtsOverview>('/debts'),
  show: (id: number) => api.get<Debt>(`/debts/${id}`),
  create: (body: { name: string; direction: DebtDirection; opening_balance_minor?: number; notes?: string | null }) =>
    api.post<Debt>('/debts', body),
  addEntry: (id: number, body: {
    client_uuid: string; entry_type: DebtEntryType; amount_minor: number;
    account_id?: number | null; occurred_at: string; notes?: string | null;
  }) => api.post<Debt>(`/debts/${id}/entries`, body),
  removeEntry: (id: number, entryId: number) => api.delete<Debt>(`/debts/${id}/entries/${entryId}`),
};
