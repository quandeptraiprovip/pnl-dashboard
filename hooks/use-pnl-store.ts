'use client';

import { useEffect, useState } from 'react';

import {
  LedgerState,
  PnLInput,
  PnLEntry,
  STORAGE_KEY,
  rebuildLedger,
  sortEntries,
} from '@/lib/pnl';

type SerializableLedgerState = {
  initialBalance: number | null;
  entries: PnLEntry[];
};

const emptyState: LedgerState = {
  initialBalance: null,
  entries: [],
};

function getStorage() {
  if (typeof window === 'undefined') {
    return null;
  }

  const storage = window.localStorage;
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    return null;
  }

  return storage;
}

function readStorage(): LedgerState {
  const storage = getStorage();
  if (!storage) {
    return emptyState;
  }

  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) {
    return emptyState;
  }

  try {
    const parsed = JSON.parse(raw) as SerializableLedgerState;
    const initialBalance = typeof parsed.initialBalance === 'number' ? parsed.initialBalance : null;
    const entries = Array.isArray(parsed.entries) ? parsed.entries : [];

    if (initialBalance === null) {
      return emptyState;
    }

    const normalizedEntries = rebuildLedger(
      initialBalance,
      sortEntries(
        entries.map((entry) => ({
          id: String(entry.id),
          date: String(entry.date),
          pnl: Number(entry.pnl),
        })),
      ),
    );

    return {
      initialBalance,
      entries: normalizedEntries,
    };
  } catch {
    return emptyState;
  }
}

export function usePnlStore() {
  const [state, setState] = useState<LedgerState>(emptyState);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setState(readStorage());
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const storage = getStorage();
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [isHydrated, state]);

  function setInitialBalance(initialBalance: number) {
    setState({
      initialBalance,
      entries: [],
    });
  }

  function addEntry(input: PnLInput) {
    setState((current) => {
      if (current.initialBalance === null) {
        return current;
      }

      const nextEntries = rebuildLedger(
        current.initialBalance,
        sortEntries([
          ...current.entries.map((entry) => ({
            id: entry.id,
            date: entry.date,
            pnl: entry.pnl,
          })),
          input,
        ]),
      );

      return {
        ...current,
        entries: nextEntries,
      };
    });
  }

  function resetAll() {
    setState(emptyState);

    const storage = getStorage();
    if (storage && typeof storage.removeItem === 'function') {
      storage.removeItem(STORAGE_KEY);
    }
  }

  return {
    state,
    isHydrated,
    setInitialBalance,
    addEntry,
    resetAll,
  };
}
