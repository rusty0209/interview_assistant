import { useSyncExternalStore } from 'react';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from './constants';
import type { InterviewProfile, ProviderSettings, Session } from './types';

const KEYS = {
  settings: 'copilot.settings.v1',
  profile: 'copilot.profile.v1',
  sessions: 'copilot.sessions.v1',
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(fallback) ? (parsed as T) : { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function createStore<T>(key: string, fallback: T) {
  let state = load(key, fallback);
  const listeners = new Set<() => void>();
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const get = () => state;
  const set = (next: T | ((prev: T) => T)) => {
    state = typeof next === 'function' ? (next as (p: T) => T)(state) : next;
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* storage full or unavailable */
    }
    listeners.forEach((l) => l());
  };
  const useValue = () => useSyncExternalStore(subscribe, get, get);
  return { get, set, useValue };
}

export const settingsStore = createStore<ProviderSettings>(KEYS.settings, DEFAULT_SETTINGS);
export const profileStore = createStore<InterviewProfile>(KEYS.profile, DEFAULT_PROFILE);
export const sessionsStore = createStore<Session[]>(KEYS.sessions, []);
export const zoomStore = createStore<{ meetingInput: string }>('copilot.zoom.v1', { meetingInput: '' });
export const mirrorStore = createStore<{ enabled: boolean }>('copilot.mirror.v1', { enabled: false });

const POST_LOGIN_KEY = 'copilot.postLogin';

export function rememberPostLoginPath(path: string) {
  localStorage.setItem(POST_LOGIN_KEY, JSON.stringify({ path, at: Date.now() }));
}

export function takePostLoginPath(): string | null {
  const raw = localStorage.getItem(POST_LOGIN_KEY);
  localStorage.removeItem(POST_LOGIN_KEY);
  if (!raw) return null;
  try {
    const { path, at } = JSON.parse(raw);
    return Date.now() - at < 10 * 60_000 ? path : null;
  } catch {
    return null;
  }
}

export function upsertSession(session: Session) {
  sessionsStore.set((list) => {
    const idx = list.findIndex((s) => s.id === session.id);
    if (idx === -1) return [session, ...list];
    const copy = list.slice();
    copy[idx] = session;
    return copy;
  });
}

export function deleteSession(id: string) {
  sessionsStore.set((list) => list.filter((s) => s.id !== id));
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
