import { ASSIGNMENTS } from './assignments';
import type { Assignment, LightNeed, Minutes, Place, Role } from './types';

export interface Want {
  place: Place;
  minutes: Minutes;
  who: 'any' | 'p' | 'n';
  role?: Role;
  /** Light available now. Leave out when planning ahead. */
  light?: LightNeed[];
  /** Ids already shown, oldest first. */
  seen?: string[];
  /** Ids that must not come back, e.g. the one on screen or already given to someone. */
  not?: string[];
}

/** Everything that fits, before looking at what was already shown. */
export function matching(w: Want): Assignment[] {
  const floor = w.minutes / 6;
  return ASSIGNMENTS.filter(
    (x) =>
      (x.place === 'any' || x.place === w.place) &&
      x.minutes <= w.minutes &&
      x.minutes >= floor &&
      (w.who === 'any' || x.who === 'e' || x.who === w.who) &&
      (!w.role || x.role === w.role) &&
      (!x.light || !w.light || w.light.includes(x.light)),
  );
}

/**
 * Choose the next assignment. Nothing repeats until everything that fits has
 * been shown; after that the one shown longest ago comes back first.
 */
export function pick(w: Want, rnd: () => number = Math.random): Assignment {
  // Loosen one condition at a time rather than ever coming back empty.
  const tries: Want[] = [
    w,
    { ...w, light: undefined },
    { ...w, light: undefined, minutes: 180 },
    { ...w, light: undefined, minutes: 30 },
    { ...w, light: undefined, minutes: 10 },
    { ...w, light: undefined, minutes: 30, who: 'any' },
    { ...w, light: undefined, minutes: 10, who: 'any' },
    { ...w, light: undefined, not: [] },
    { place: 'any', minutes: 30, who: 'any', role: w.role },
    { place: 'any', minutes: 10, who: 'any', role: w.role },
  ];
  let pool: Assignment[] = [];
  for (const t of tries) {
    pool = matching(t).filter((x) => !t.not?.includes(x.id));
    if (pool.length) break;
  }

  const seen = w.seen ?? [];
  const fresh = pool.filter((x) => !seen.includes(x.id));
  if (!fresh.length) return [...pool].sort((x, y) => seen.lastIndexOf(x.id) - seen.lastIndexOf(y.id))[0];

  // Prefer assignments written for this kind of place, without using them all up at once.
  const local = fresh.filter((x) => x.place !== 'any');
  const general = fresh.filter((x) => x.place === 'any');
  const from = local.length && (!general.length || rnd() < 0.7) ? local : general;
  return from[Math.floor(rnd() * from.length)];
}

const CHILDREN = 'Children: get permission from a parent or guardian, and from the school if you’re at one.';

/** What to sort out with people before the camera comes up. */
export function askNote(x: { place: Place; who: string; id?: string; aid?: string }): string {
  switch (x.place) {
    case 'clinic':
      return x.who === 'n'
        ? 'Get permission from the person in charge. Keep records, screens and name tags out of the frame.'
        : 'Get permission from the person in charge and from each person you photograph. Keep records, screens and name tags out of the frame.';
    case 'school':
      return x.who === 'n' ? 'Get permission from the head of the school first.' : CHILDREN;
    case 'worship':
      return 'Ask whoever is in charge where you can stand and when not to photograph.';
    case 'home':
      return x.who === 'n' ? 'Check that everyone who lives here is happy with what the room shows.' : 'Check with everyone at home before you start, not only the person in the picture.';
    case 'work':
      return 'Ask whoever runs the place, then ask the people working.';
    default:
      break;
  }
  if (x.who === 'n') return '';
  if ((x.id ?? x.aid) === 'wa-play') return CHILDREN;
  return 'Ask whenever you’re close enough to talk. If the answer is no, say thank you and move on.';
}

export const needsLight = (x: { light?: LightNeed }): string =>
  x.light === 'low' ? 'Needs low sun.' : x.light === 'dark' ? 'Needs darkness.' : x.light === 'sun' ? 'Needs sunshine.' : '';
