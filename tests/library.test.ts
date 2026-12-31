import { describe, expect, it } from 'vitest';
import { ASSIGNMENTS, RULES } from '../src/library/assignments';
import { matching, pick, askNote } from '../src/library/pick';
import { PLACES, ROLES, TIMES, type LightNeed } from '../src/library/types';

const WHO = ['any', 'p', 'n'] as const;

describe('assignments', () => {
  it('have unique ids and titles', () => {
    expect(new Set(ASSIGNMENTS.map((x) => x.id)).size).toBe(ASSIGNMENTS.length);
    expect(new Set(ASSIGNMENTS.map((x) => x.title)).size).toBe(ASSIGNMENTS.length);
    expect(new Set(RULES).size).toBe(RULES.length);
  });

  it.each(ASSIGNMENTS.map((x) => [x.id, x] as const))('%s is complete', (_id, x) => {
    expect(PLACES.some((p) => p.id === x.place)).toBe(true);
    expect(ROLES.some((r) => r.id === x.role)).toBe(true);
    expect(TIMES.some((t) => t.id === x.minutes)).toBe(true);
    expect(x.shots.length).toBeGreaterThanOrEqual(2);
    expect(x.shots.length).toBeLessThanOrEqual(10);
    expect(new Set(x.shots).size).toBe(x.shots.length);
    expect(x.title.length).toBeLessThanOrEqual(48);
    for (const s of [x.text, x.tip, ...x.shots]) {
      expect(s).toBe(s.trim());
      expect(s).not.toMatch(/undefined|\s{2}|—|\.\./);
    }
    expect(x.text).toMatch(/[.?]$/);
    expect(x.tip).toMatch(/[.?]$/);
  });
});

describe('pick', () => {
  const combos = PLACES.flatMap((p) => TIMES.flatMap((t) => WHO.map((who) => ({ place: p.id, minutes: t.id, who }))));

  it('has at least five that fit every choice of place, time and people', () => {
    const thin = combos.filter((w) => matching(w).length < 5).map((w) => `${w.place} ${w.minutes} ${w.who}: ${matching(w).length}`);
    expect(thin).toEqual([]);
  });

  it('never breaks the choices, in any light', () => {
    for (const w of combos) for (const light of [['sun'], ['low', 'sun'], ['low', 'dark'], ['dark']] as LightNeed[][]) {
      const x = pick({ ...w, light });
      expect(['any', w.place]).toContain(x.place);
      expect(x.minutes).toBeLessThanOrEqual(w.minutes);
      if (w.who !== 'any') expect(['e', w.who]).toContain(x.who);
    }
  });

  it('shows everything that fits before repeating, then the oldest first', () => {
    const w = { place: 'market', minutes: 30, who: 'any' } as const;
    const total = matching(w).length;
    const seen: string[] = [];
    for (let i = 0; i < total; i++) seen.push(pick({ ...w, seen, not: seen.slice(-1) }).id);
    expect(new Set(seen).size).toBe(total);
    expect(pick({ ...w, seen, not: seen.slice(-1) }).id).toBe(seen[0]);
  });

  it('finds every kind of picture for every place', () => {
    for (const p of PLACES) for (const r of ROLES) expect(pick({ place: p.id, minutes: 30, who: 'any', role: r.id }).role).toBe(r.id);
  });
});

it('reminds people to ask in clinics, schools and with children', () => {
  for (const x of ASSIGNMENTS) {
    if (x.place === 'clinic' || x.place === 'school') expect(askNote(x)).toMatch(/permission/);
    if (x.who !== 'n') expect(askNote(x)).not.toBe('');
  }
});
