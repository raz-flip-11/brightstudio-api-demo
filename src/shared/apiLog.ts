import { useSyncExternalStore } from 'react';

export type ApiLogEntry = {
  id: number;
  action: string;
  params: Record<string, string>;
  status: number;
  ms: number;
  simulated: boolean;
  response: unknown;
  at: Date;
};

const MAX_ENTRIES = 30;
let entries: ApiLogEntry[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

export function logApiCall(entry: Omit<ApiLogEntry, 'id' | 'at'>) {
  entries = [{ ...entry, id: nextId++, at: new Date() }, ...entries].slice(0, MAX_ENTRIES);
  listeners.forEach((listener) => listener());
}

export function useApiLog() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => entries,
  );
}
