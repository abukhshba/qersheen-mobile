import type { SyncChange, Transaction } from '../api/types';
import { storage } from './storage';

/**
 * Offline outbox: every transaction create / edit / delete is written here first, keyed by
 * client_uuid (later edits replace earlier ones), then flushed to POST /transactions/sync.
 * The server is idempotent on client_uuid, so a flush interrupted mid-flight is safe to retry.
 */
export interface OutboxItem {
  change: SyncChange;
  /** Display data so pending rows can be shown before the server confirms them. */
  preview: Transaction;
}

type Outbox = Record<string, OutboxItem>;
type Listener = (items: OutboxItem[]) => void;

let cache: Outbox | null = null;
const listeners = new Set<Listener>();

async function load(): Promise<Outbox> {
  if (!cache) cache = (await storage.getJSON<Outbox>(storage.KEYS.outbox)) ?? {};
  return cache;
}

async function persist(next: Outbox) {
  cache = next;
  await storage.setJSON(storage.KEYS.outbox, next);
  const items = Object.values(next);
  listeners.forEach((l) => l(items));
}

export const outbox = {
  async all(): Promise<OutboxItem[]> {
    return Object.values(await load());
  },
  async put(item: OutboxItem) {
    const current = await load();
    await persist({ ...current, [item.change.client_uuid]: item });
  },
  async remove(uuids: string[]) {
    if (!uuids.length) return;
    const next = { ...(await load()) };
    uuids.forEach((u) => delete next[u]);
    await persist(next);
  },
  async clear() {
    await persist({});
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    load().then((o) => listener(Object.values(o)));
    return () => {
      listeners.delete(listener);
    };
  },
};
