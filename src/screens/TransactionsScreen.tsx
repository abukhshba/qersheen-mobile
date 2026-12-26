import { useNavigation } from '@react-navigation/native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import type { Transaction, TransactionFilters, TxType } from '../api/types';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { SyncBanner } from '../components/SyncBanner';
import { TransactionRow } from '../components/TransactionRow';
import { AppText, Chip, EmptyState, ErrorState, Fab, Loading, TextField } from '../components/ui';
import { useCategories, useTransactions } from '../hooks/queries';
import { useOutbox } from '../hooks/useSync';
import { colors, radius, spacing } from '../theme';
import { fonts } from '../theme/fonts';
import { currentMonth, dateKey, dayLabel, toMonthKey } from '../utils/date';
import { formatMoney } from '../utils/money';

function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function TransactionsScreen() {
  const nav = useNavigation();
  const [month, setMonth] = useState(currentMonth());
  const [type, setType] = useState<TxType | undefined>();
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());

  const filters: TransactionFilters = { month, type, category_id: categoryId, q: q || undefined };
  const query = useTransactions(filters);
  const { data: categories } = useCategories();
  const pending = useOutbox();

  const sections = useMemo(() => {
    const server = query.data?.pages.flatMap((p) => p.items) ?? [];
    const byUuid = new Map<string, Transaction>(server.map((t) => [t.client_uuid, t]));

    // Overlay queued offline changes so the list reflects what the user just did.
    for (const { preview } of pending) {
      if (preview.deleted_at) byUuid.delete(preview.client_uuid);
      else byUuid.set(preview.client_uuid, preview);
    }

    const matches = (t: Transaction) =>
      (!t.pending ||
        (toMonthKey(new Date(t.occurred_at)) === month &&
          (!type || t.type === type) &&
          (!categoryId || t.category_id === categoryId) &&
          (!q || `${t.notes ?? ''} ${t.category?.name_ar ?? ''}`.includes(q))));

    const list = [...byUuid.values()].filter(matches).sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
    const groups = new Map<string, { title: string; net: number; data: Transaction[] }>();
    for (const t of list) {
      const k = dateKey(t.occurred_at);
      const g = groups.get(k) ?? { title: dayLabel(t.occurred_at), net: 0, data: [] };
      g.net += t.type === 'income' ? t.amount_minor : -t.amount_minor;
      g.data.push(t);
      groups.set(k, g);
    }
    return [...groups.values()];
  }, [query.data, pending, month, type, categoryId, q]);

  const visibleCategories = (categories ?? []).filter((c) => !type || c.type === type);

  return (
    <View style={{ flex: 1 }}>
      <SyncBanner />
      <View style={styles.header}>
        <MonthSwitcher month={month} onChange={setMonth} />
        <TextField icon="search" placeholder="ابحث في الملاحظات أو الفئات" value={search} onChangeText={setSearch} returnKeyType="search" style={{ marginBottom: spacing.sm }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="الكل" active={!type} onPress={() => { setType(undefined); setCategoryId(undefined); }} />
          <Chip label="مصروفات" active={type === 'expense'} color={colors.expense} onPress={() => { setType('expense'); setCategoryId(undefined); }} />
          <Chip label="دخل" active={type === 'income'} color={colors.income} onPress={() => { setType('income'); setCategoryId(undefined); }} />
          <View style={styles.divider} />
          {visibleCategories.map((c) => (
            <Chip key={c.id} label={c.name_ar} icon={c.icon as never} color={c.color} active={categoryId === c.id}
              onPress={() => setCategoryId(categoryId === c.id ? undefined : c.id)} />
          ))}
        </ScrollView>
      </View>

      {query.isLoading ? (
        <Loading />
      ) : query.isError && sections.length === 0 ? (
        <ErrorState message={(query.error as Error).message} onRetry={query.refetch} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(t) => t.client_uuid}
          renderItem={({ item, index, section }) => (
            // Each day renders as one rounded panel: first/last rows carry the corners.
            <View style={[styles.item, index === 0 && styles.itemFirst, index === section.data.length - 1 && styles.itemLast]}>
              {index > 0 && <View style={styles.itemDivider} />}
              <TransactionRow tx={item} onPress={() => nav.navigate('TransactionForm', { transaction: item })} />
            </View>
          )}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <AppText style={styles.dayTitle}>{section.title}</AppText>
              <AppText style={[styles.dayNet, section.net > 0 && { color: colors.income }]}>{formatMoney(section.net, { sign: true })}</AppText>
            </View>
          )}
          stickySectionHeadersEnabled={false}
          onEndReachedThreshold={0.4}
          onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage()}
          ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} color={colors.primary} /> : undefined}
          ListEmptyComponent={<EmptyState icon="search-outline" title="مفيش معاملات" subtitle={q || type || categoryId ? 'جرّب تغيّر الفلاتر' : 'سجّل أول معاملة من زرار +'} />}
          refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => void query.refetch()} tintColor={colors.primary} />}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 110, flexGrow: 1 }}
        />
      )}
      <Fab onPress={() => nav.navigate('TransactionForm', { type: type ?? 'expense' })} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, backgroundColor: colors.bg, borderBottomWidth: 1, borderColor: colors.border },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  divider: { width: 1, backgroundColor: colors.border, marginHorizontal: spacing.xs },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.lg, paddingBottom: spacing.sm, paddingHorizontal: spacing.xs },
  dayTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  dayNet: { fontFamily: fonts.semibold, fontSize: 12, color: colors.muted },
  item: { backgroundColor: colors.card, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border },
  itemFirst: { borderTopWidth: 1, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  itemLast: { borderBottomWidth: 1, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  itemDivider: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.lg },
});
