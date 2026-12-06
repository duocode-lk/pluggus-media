/**
 * The staff login token. Kept in sessionStorage (gone when the browser closes), or in
 * localStorage with "remember me". The API checks it on every request; this only stores it.
 */
const KEY = 'pluggus-staff-session';

interface Stored {
  token: string;
  expiresAt: string;
}

type Listener = () => void;
const listeners = new Set<Listener>();

function read(): Stored | null {
  for (const store of [sessionStorage, localStorage]) {
    try {
      const raw = store.getItem(KEY);
      if (!raw) continue;
      const s = JSON.parse(raw) as Stored;
      if (typeof s.token === 'string' && Date.parse(s.expiresAt) > Date.now()) return s;
      store.removeItem(KEY);
    } catch {
      // Storage blocked or corrupt: treat as signed out.
    }
  }
  return null;
}

let current: Stored | null = read();

const notify = () => listeners.forEach((l) => l());

export const getToken = () => current?.token ?? null;

export function saveSession(token: string, expiresAt: string, remember: boolean) {
  clearStorage();
  current = { token, expiresAt };
  try {
    (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(current));
  } catch {
    // Works for this tab only.
  }
  notify();
}

function clearStorage() {
  for (const store of [sessionStorage, localStorage]) {
    try {
      store.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
}

export function endSession() {
  if (!current) return;
  current = null;
  clearStorage();
  notify();
}

/** For useSyncExternalStore. */
export function subscribeSession(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
