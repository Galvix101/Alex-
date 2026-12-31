import type { HotkeyConfig } from '../types';

const FUNCTION_KEY_REGEX = /^F([1-9]|1[0-2])$/;
const ALNUM_REGEX = /^[A-Z0-9]$/;

// Common OS/browser reserved shortcuts that conflict with global or system use
const RESERVED_COMBOS = new Set([
  'Ctrl+C',
  'Ctrl+V',
  'Ctrl+X',
  'Ctrl+Z',
  'Ctrl+S',
  'Ctrl+W',
  'Ctrl+T',
  'Ctrl+N',
  'Alt+F4',
  'Alt+Tab',
  'Win+L',
  'Win+D',
  'Win+R',
  'Win+E',
]);

export function formatHotkey(hk: HotkeyConfig): string {
  const parts: string[] = [];
  if (hk.ctrl) parts.push('Ctrl');
  if (hk.alt) parts.push('Alt');
  if (hk.shift) parts.push('Shift');
  if (hk.meta) parts.push('Win');
  parts.push(hk.key.toUpperCase());
  return parts.join('+');
}

export function hotkeyKeys(hk: HotkeyConfig): string[] {
  const parts: string[] = [];
  if (hk.ctrl) parts.push('Ctrl');
  if (hk.alt) parts.push('Alt');
  if (hk.shift) parts.push('Shift');
  if (hk.meta) parts.push('Win');
  parts.push(hk.key.toUpperCase());
  return parts;
}

export function parseHotkeyEvent(e: KeyboardEvent): {
  config?: HotkeyConfig;
  error?: string;
  ignored?: boolean;
} {
  const rawKey = e.key;
  if (rawKey === 'Control' || rawKey === 'Alt' || rawKey === 'Shift' || rawKey === 'Meta') {
    return { ignored: true };
  }

  let key = rawKey.toUpperCase();
  if (e.code.startsWith('Key') && e.code.length === 4) {
    key = e.code.slice(3).toUpperCase();
  } else if (e.code.startsWith('Digit') && e.code.length === 6) {
    key = e.code.slice(5);
  } else if (FUNCTION_KEY_REGEX.test(rawKey.toUpperCase())) {
    key = rawKey.toUpperCase();
  }

  const isFunc = FUNCTION_KEY_REGEX.test(key);
  const isAlnum = ALNUM_REGEX.test(key);
  const hasModifier = e.ctrlKey || e.altKey || e.shiftKey || e.metaKey;

  if (!isFunc && !isAlnum) {
    return { error: 'Use A–Z, 0–9 with a modifier, or F1–F12.' };
  }

  if (!isFunc && !hasModifier) {
    return { error: 'Add Ctrl, Alt, Shift, or Win before a letter or number.' };
  }

  const candidate: HotkeyConfig = {
    ctrl: e.ctrlKey,
    alt: e.altKey,
    shift: e.shiftKey,
    meta: e.metaKey,
    key,
  };

  const label = formatHotkey(candidate);
  if (RESERVED_COMBOS.has(label)) {
    return {
      error: `${label} is already used by Windows or another app. Kept your previous hotkey.`,
    };
  }

  return { config: candidate };
}

export function matchesHotkey(e: KeyboardEvent, hk: HotkeyConfig): boolean {
  let key = e.key.toUpperCase();
  if (e.code.startsWith('Key') && e.code.length === 4) {
    key = e.code.slice(3).toUpperCase();
  } else if (e.code.startsWith('Digit') && e.code.length === 6) {
    key = e.code.slice(5);
  }

  return (
    e.ctrlKey === hk.ctrl &&
    e.altKey === hk.alt &&
    e.shiftKey === hk.shift &&
    e.metaKey === hk.meta &&
    key === hk.key.toUpperCase()
  );
}
