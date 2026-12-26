export type TxType = 'income' | 'expense';
export type AccountType = 'cash' | 'bank' | 'wallet';

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  error_code?: string;
  errors?: Record<string, string[]>;
}

export interface Paginated<T> {
  items: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export type Gender = 'male' | 'female';

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  gender: Gender | null;
  currency: string;
  timezone: string;
}

export interface SubscriptionStatus {
  plan: 'free' | 'trial' | 'pro';
  status: 'active' | 'expired';
  has_pro_access: boolean;
  trial_days_total: number;
  trial_days_remaining: number;
  trial_ends_at: string | null;
  ends_at: string | null;
  pro_features?: string[];
}

export interface AuthPayload {
  token: string;
  user: User;
  subscription: SubscriptionStatus;
}

export interface Account {
  id: number;
  name: string;
  type: AccountType;
  balance_minor: number;
  opening_balance_minor: number;
}

export interface Category {
  id: number;
  name_ar: string;
  name_en: string | null;
  type: TxType;
  icon: string;
  color: string;
  is_system: boolean;
}

export interface CategoryRef {
  id: number;
  name_ar: string;
  icon: string;
  color: string;
}

export interface Transaction {
  id: number | null; // null while only in the offline outbox
  client_uuid: string;
  account_id: number;
  category_id: number | null;
  type: TxType;
  /** regular = living income/expense; debt = loan/repayment cash leg; adjustment = balance reconciliation. */
  kind?: 'regular' | 'debt' | 'adjustment';
  amount_minor: number;
  notes: string | null;
  occurred_at: string;
  category?: CategoryRef | null;
  account?: { id: number; name: string; type: AccountType } | null;
  updated_at?: string;
  deleted_at?: string | null;
  pending?: boolean;
}

export interface Budget {
  id: number;
  category_id: number | null;
  category: CategoryRef | null;
  month: string;
  limit_minor: number;
  spent_minor: number;
  remaining_minor: number;
  progress: number;
  is_over: boolean;
}

export interface DashboardSummary {
  month: string;
  currency: string;
  total_income_minor: number;
  total_expense_minor: number;
  net_minor: number;
  is_surplus: boolean;
  savings_rate: number;
  transactions_count: number;
  total_balance_minor: number;
  top_categories: Array<CategoryRef & { category_id: number | null; total_minor: number; percent: number }>;
  recent_transactions: Transaction[];
}

export interface WeeklySummary {
  week_start: string;
  week_end: string;
  headline: string;
  insights: string[];
  tip: string;
  stats: { income_minor: number; expense_minor: number; previous_expense_minor: number };
  generated_at: string;
}

export interface SyncChange {
  client_uuid: string;
  account_id: number;
  category_id: number | null;
  type: TxType;
  amount_minor: number;
  notes: string | null;
  occurred_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface SyncResult {
  applied: string[];
  skipped: string[];
  rejected: Array<{ index: number; client_uuid: string | null; errors: Record<string, string[]> }>;
  server_changes: Transaction[];
  accounts: Account[];
  server_time: string;
}

export interface TransactionFilters {
  month?: string;
  type?: TxType;
  category_id?: number;
  account_id?: number;
  q?: string;
}

// ── Debts & receivables (read-only) ──
export type DebtDirection = 'payable' | 'receivable';
export type DebtEntryType = 'opening' | 'borrow' | 'repay' | 'lend' | 'collect' | 'charge';

export interface DebtEntry {
  id: number;
  entry_type: DebtEntryType;
  /** Signed: positive increases what is outstanding, negative decreases it. */
  amount_minor: number;
  occurred_at: string;
  notes: string | null;
  /** false for non-cash entries (carried-over balances, installments added to a debt). */
  moved_cash: boolean;
}

export interface Debt {
  id: number;
  name: string;
  direction: DebtDirection;
  balance_known: boolean;
  /** null when the full balance is not recorded (e.g. a credit card). */
  balance_minor: number | null;
  notes: string | null;
  entries_count?: number;
  last_activity_at: string | null;
  entries?: DebtEntry[];
}

export interface DebtsOverview {
  items: Debt[];
  totals: {
    liabilities_minor: number;
    receivables_minor: number;
    net_debt_minor: number;
    cash_minor: number;
    net_position_minor: number;
    unknown_balances: number;
  };
}

export type ExpenseRange = '7d' | '30d' | '90d';

/** Living expenses over a rolling window ending today: daily bars, or weekly bars for 3 months. */
export interface ExpenseSeries {
  range: ExpenseRange;
  bucket: 'day' | 'week';
  points: Array<{ start: string; end: string; total_minor: number; count: number }>;
  total_minor: number;
  /** Per bar (day or week): the reference line. */
  average_minor: number;
  /** Per day: comparable across ranges. */
  daily_average_minor: number;
  max_minor: number;
  previous_total_minor: number;
  /** vs the same-length window just before; null when there was nothing to compare with. */
  change_percent: number | null;
}
