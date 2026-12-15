import { useEffect, useRef } from 'react';

export interface HotkeyActions {
  answerNow: () => void;
  followUp: () => void;
  coach: () => void;
  screenshot: () => void;
  selectedText: () => void;
}

export const HOTKEYS: { combo: string; label: string }[] = [
  { combo: 'Ctrl/⌘ + Alt + A', label: 'Answer now' },
  { combo: 'Ctrl/⌘ + Alt + F', label: 'Follow up' },
  { combo: 'Ctrl/⌘ + Alt + C', label: 'Live coach' },
  { combo: 'Ctrl/⌘ + Alt + S', label: 'Area screenshot' },
  { combo: 'Ctrl/⌘ + Alt + T', label: 'Selected text' },
];

/** In-page shortcuts; they work while this tab has focus. */
export function useHotkeys(actions: HotkeyActions) {
  const ref = useRef(actions);
  ref.current = actions;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!e.altKey || !(e.ctrlKey || e.metaKey) || e.shiftKey) return;
      const key = e.key.toLowerCase();
      const map: Record<string, keyof HotkeyActions> = { a: 'answerNow', f: 'followUp', c: 'coach', s: 'screenshot', t: 'selectedText' };
      const action = map[key];
      if (!action) return;
      e.preventDefault();
      ref.current[action]();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
