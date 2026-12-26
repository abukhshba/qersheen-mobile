import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { transactionsApi } from '../api/endpoints';
import { outbox, type OutboxItem } from '../store/outbox';
import { storage } from '../store/storage';
import { useAuth } from '../store/auth';

let inFlight: Promise<void> | null = null;
let lastRejected: string[] = [];

/** Push the outbox and pull server changes. Safe to call concurrently (calls are coalesced). */
export function flushOutbox(onDone?: () => void): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const items = await outbox.all();
    const lastSync = await storage.getJSON<string>(storage.KEYS.lastSync);
    const changes = items.map((i) => i.change);
    const result = await transactionsApi.sync(changes, lastSync);
    lastRejected = result.rejected.map((r) => r.client_uuid ?? '').filter(Boolean);
    // Drop everything the server has seen: applied, skipped (server newer) and rejected (invalid forever).
    await outbox.remove([...result.applied, ...result.skipped, ...lastRejected]);
    await storage.setJSON(storage.KEYS.lastSync, result.server_time);
    onDone?.();
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

export const consumeRejected = () => {
  const r = lastRejected;
  lastRejected = [];
  return r;
};

/** Mount once (in the app shell): flushes on reconnect, on foreground and when items are queued. */
export function useSyncEngine() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const run = useCallback(() => {
    if (!user || !onlineManager.isOnline()) return;
    flushOutbox(() => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['budgets'] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['debts'] }); // the debts screen shows cash too
    }).catch(() => undefined); // stays queued; retried on the next trigger
  }, [qc, user]);

  useEffect(() => {
    if (!user) return;
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(run, 400); // debounce bursts of edits
    };
    const unsubOnline = onlineManager.subscribe((online) => online && schedule());
    const unsubOutbox = outbox.subscribe((items) => items.length && schedule());
    const appSub = AppState.addEventListener('change', (s) => s === 'active' && schedule());
    schedule();
    return () => {
      unsubOnline();
      unsubOutbox();
      appSub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [run, user]);
}

export function useOutbox(): OutboxItem[] {
  const [items, setItems] = useState<OutboxItem[]>([]);
  useEffect(() => outbox.subscribe(setItems), []);
  return items;
}
