import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { createSeedState } from "./register/seedData";
import type { AppState, ConnectorType, GlobalRules, VoiceProfile } from "./register/types";

const KEY = "phonon.state.v1";

let state: AppState = createSeedState();
let hydrated = false;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function notify() {
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, 250);
}

export function getState(): AppState {
  return state;
}

export function setState(update: Partial<AppState> | ((s: AppState) => AppState)) {
  state = typeof update === "function" ? update(state) : { ...state, ...update };
  notify();
  scheduleSave();
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) {
      const saved = JSON.parse(raw) as Partial<AppState>;
      if (saved.version === 1 && Array.isArray(saved.voices) && saved.voices.length > 0) {
        state = { ...state, ...saved };
        if (
          state.prompt === "Write a friendly update to the team about Friday's demo" &&
          (state.draftText.startsWith("Hello, I am writing about the following:") || state.draftText === "")
        ) {
          state = { ...state, draftText: "", prompt: "", replyContext: "" };
        }
      }
    }
  })
  .catch(() => {})
  .finally(() => {
    hydrated = true;
    notify();
  });

/** Reads one slice of the saved state; the selector must return a value held in the state, not a new object. */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hydrated,
    () => hydrated,
  );
}

export function useActiveVoice(): VoiceProfile {
  const voices = useStore((s) => s.voices);
  const id = useStore((s) => s.activeVoiceId);
  return voices.find((v) => v.id === id) ?? voices[0];
}

export function updateVoice(id: string, patch: Partial<VoiceProfile>) {
  setState((s) => ({ ...s, voices: s.voices.map((v) => (v.id === id ? { ...v, ...patch } : v)) }));
}

export function updateGlobal(patch: Partial<GlobalRules>) {
  setState((s) => ({ ...s, global: { ...s.global, ...patch } }));
}

export function setConnected(id: ConnectorType, connected: boolean) {
  setState((s) => ({ ...s, connectors: s.connectors.map((c) => (c.id === id ? { ...c, connected } : c)) }));
}

export function resetDemoData() {
  const appearance = state.appearance;
  const freePromptUsed = state.freePromptUsed;
  setState({ ...createSeedState(), appearance, freePromptUsed });
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

// A text range the editor should select the next time it is shown. Not saved.
export interface PendingSelection {
  start: number;
  end: number;
  nonce: number;
}
let pending: PendingSelection | null = null;
const pendingListeners = new Set<() => void>();

export function requestSelection(start: number, end: number) {
  pending = { start, end, nonce: Date.now() };
  for (const l of pendingListeners) l();
}

export function usePendingSelection(): PendingSelection | null {
  return useSyncExternalStore(
    (l) => {
      pendingListeners.add(l);
      return () => {
        pendingListeners.delete(l);
      };
    },
    () => pending,
    () => pending,
  );
}
