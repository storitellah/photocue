import type { Prefs } from '../types';
import { PLACES, TIMES } from '../library/types';

const KEY = 'pc-prefs-2';
export const DEFAULTS: Prefs = { place: 'any', minutes: 30, who: 'any', textSize: 'normal', theme: 'auto', askNotes: true, spot: null };

export function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}
export function write(key: string, value: unknown): void {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or full: the app keeps working without it */
  }
}

/** Accepts anything and returns settings that are safe to use. */
export function cleanPrefs(v: unknown): Prefs {
  const p = { ...DEFAULTS, ...(v && typeof v === 'object' ? (v as Partial<Prefs>) : {}) };
  const s = p.spot;
  return {
    place: PLACES.some((x) => x.id === p.place) ? p.place : 'any',
    minutes: TIMES.some((x) => x.id === p.minutes) ? p.minutes : 30,
    who: ['any', 'p', 'n'].includes(p.who) ? p.who : 'any',
    textSize: ['normal', 'large', 'largest'].includes(p.textSize) ? p.textSize : 'normal',
    theme: ['auto', 'light', 'dark'].includes(p.theme) ? p.theme : 'auto',
    askNotes: p.askNotes !== false,
    spot: s && Number.isFinite(s.lat) && Number.isFinite(s.lon) && Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180
      ? { label: String(s.label).slice(0, 40), lat: s.lat, lon: s.lon, ...(typeof s.tz === 'string' ? { tz: s.tz } : {}) }
      : null,
  };
}

let now: Prefs | undefined;
export function prefs(): Prefs {
  if (!now) {
    const saved = read<unknown>(KEY, null);
    if (saved) now = cleanPrefs(saved);
    else {
      // First run after 1.x: keep the choices that still exist.
      const old = read<{ textSize?: string; ethicsReminders?: boolean } | null>('pc-preferences', null);
      now = cleanPrefs({
        textSize: old?.textSize === 'x-large' ? 'largest' : old?.textSize === 'large' ? 'large' : 'normal',
        askNotes: old?.ethicsReminders !== false,
      });
    }
  }
  return now;
}
export function setPrefs(patch: Partial<Prefs>): Prefs {
  now = cleanPrefs({ ...prefs(), ...patch });
  write(KEY, now);
  return now;
}
