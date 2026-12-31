import { expect, it, describe } from 'vitest';
import { CITIES, clock, lightText, phaseAt, sunDay } from '../src/library/light';

const city = (n: string) => CITIES.find((c) => c.label === n)!;
const mins = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const near = (t: number | null, tz: string | undefined, want: string) => expect(Math.abs(mins(clock(t!, tz)) - mins(want))).toBeLessThanOrEqual(4);

describe('sun times', () => {
  // Published almanac times, to the minute.
  it.each([
    ['Nairobi', '2026-12-31T09:00:00Z', '06:29', '18:40'],
    ['London', '2026-06-21T12:00:00Z', '04:43', '21:22'],
    ['Sydney', '2026-12-21T02:00:00Z', '05:41', '20:05'],
    ['New York', '2026-03-20T16:00:00Z', '06:59', '19:08'],
  ])('%s', (n, at, rise, set) => {
    const c = city(n);
    const d = sunDay(Date.parse(at), c);
    near(d.sunrise, c.tz, rise);
    near(d.sunset, c.tz, set);
    const o = [d.dawn, d.sunrise, d.morningEnd, d.eveningStart, d.sunset, d.dusk] as number[];
    expect([...o].sort((a, b) => a - b)).toEqual(o);
  });

  it('copes where the sun does not rise or set', () => {
    const north = { label: 'x', lat: 78, lon: 15, tz: 'Europe/Oslo' };
    expect(lightText(Date.parse('2026-12-21T11:00:00Z'), north)).toMatch(/doesn’t rise/);
    expect(lightText(Date.parse('2026-06-21T11:00:00Z'), north)).toMatch(/doesn’t set/);
  });

  it('describes the light through a Nairobi day', () => {
    const c = city('Nairobi');
    const at = (h: string) => Date.parse(`2026-12-31T${h}:00+03:00`);
    expect(['02:00', '06:15', '06:40', '12:00', '18:20', '18:50', '22:00'].map((h) => phaseAt(at(h), c))).toEqual(['dark', 'dusk', 'low', 'high', 'low', 'dusk', 'dark']);
    expect(lightText(at('12:00'), c)).toMatch(/Sunset is at 18:4\d|Sunset is at 18:39/);
    expect(lightText(at('22:00'), c)).toMatch(/Sunrise is at 06:/);
  });
});
