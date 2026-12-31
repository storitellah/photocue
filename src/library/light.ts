/** Sun times worked out on the device from a date and a rough position. No network. */
import type { Spot } from '../types';
import type { LightNeed } from './types';

const RAD = Math.PI / 180;
const MIN = 60_000;

/** Height of the sun above the horizon in degrees. Good to about a fifth of a degree. */
export function sunHeight(t: number, lat: number, lon: number): number {
  const d = t / 86_400_000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(e) * Math.sin(l));
  const sidereal = ((280.46062 + 360.98564737 * d + lon) % 360) * RAD;
  const h = sidereal - ra;
  return Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(h)) / RAD;
}

const SET = -0.833; // top edge of the sun on the horizon, with refraction
const LOW = 7; // below this the light is warm and comes from the side
const DARK = -6;

/** Midnight at the start of the day that `t` falls in, in the spot's own time zone. */
export function dayStart(t: number, tz?: string): number {
  const p = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: tz }).formatToParts(t);
  const n = (k: string) => Number(p.find((x) => x.type === k)?.value ?? 0);
  return Math.floor(t / 1000) * 1000 - ((n('hour') * 60 + n('minute')) * 60 + n('second')) * 1000;
}

function crossing(start: number, spot: Spot, h: number, rising: boolean): number | null {
  const f = (t: number) => sunHeight(t, spot.lat, spot.lon) - h;
  for (let t = start; t < start + 24 * 60 * MIN; t += 10 * MIN) {
    let a = t;
    let b = t + 10 * MIN;
    if (rising ? f(a) < 0 && f(b) >= 0 : f(a) >= 0 && f(b) < 0) {
      while (b - a > 5000) {
        const m = (a + b) / 2;
        if (f(m) < 0 === f(a) < 0) a = m;
        else b = m;
      }
      return b;
    }
  }
  return null;
}

export interface SunDay {
  start: number;
  dawn: number | null;
  sunrise: number | null;
  morningEnd: number | null;
  eveningStart: number | null;
  sunset: number | null;
  dusk: number | null;
}

export function sunDay(t: number, spot: Spot): SunDay {
  const s = dayStart(t, spot.tz);
  return {
    start: s,
    dawn: crossing(s, spot, DARK, true),
    sunrise: crossing(s, spot, SET, true),
    morningEnd: crossing(s, spot, LOW, true),
    eveningStart: crossing(s, spot, LOW, false),
    sunset: crossing(s, spot, SET, false),
    dusk: crossing(s, spot, DARK, false),
  };
}

export type Phase = 'dark' | 'dusk' | 'low' | 'high';

export function phaseAt(t: number, spot: Spot | null): Phase {
  if (spot) {
    const h = sunHeight(t, spot.lat, spot.lon);
    return h < DARK ? 'dark' : h < SET ? 'dusk' : h < LOW ? 'low' : 'high';
  }
  // Without a position, the clock is a fair guess for most of the world.
  const d = new Date(t);
  const m = d.getHours() * 60 + d.getMinutes();
  if (m < 330 || m >= 1170) return 'dark';
  if (m < 480 || m >= 1020) return 'low';
  return 'high';
}

/** Which light-dependent assignments make sense right now. */
export const lightNow = (p: Phase): LightNeed[] =>
  p === 'high' ? ['sun'] : p === 'low' ? ['low', 'sun'] : p === 'dusk' ? ['low', 'dark'] : ['dark'];

export const clock = (t: number, tz?: string): string =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tz }).format(t);

export function lightText(t: number, spot: Spot): string {
  const d = sunDay(t, spot);
  const c = (x: number) => clock(x, spot.tz);
  const p = phaseAt(t, spot);
  if (d.sunset === null || d.sunrise === null) {
    return p === 'dark' || p === 'dusk' ? 'The sun doesn’t rise here today.' : 'The sun doesn’t set here today.';
  }
  const evening = t > (d.sunrise + d.sunset) / 2;
  if (p === 'high') return `Warm, low light starts at ${c(d.eveningStart ?? d.sunset)}. Sunset is at ${c(d.sunset)}.`;
  if (p === 'low') return evening ? `The sun is low now. Sunset is at ${c(d.sunset)}.` : `The sun is low until ${c(d.morningEnd ?? d.sunrise)}.`;
  if (evening && p === 'dusk' && d.dusk) return `The sun has set. The blue light lasts until about ${c(d.dusk)}.`;
  const next = evening ? sunDay(t + 86_400_000, spot).sunrise : d.sunrise;
  return p === 'dusk' ? `It’s getting light. Sunrise is at ${c(next ?? d.sunrise)}.` : `It’s dark. Sunrise is at ${c(next ?? d.sunrise)}.`;
}

/** Settings to start from. Each line is a real exposure for that light, not a rule. */
export function startSettings(p: Phase, indoors: boolean): { camera: string; phone: string } {
  if (indoors && p !== 'dark') {
    return { camera: 'Indoors by day: ISO 800, f/2.8, 1/125 s.', phone: 'Stay near a window and turn the ceiling light off.' };
  }
  switch (p) {
    case 'high':
      return { camera: 'Full sun: ISO 100, f/8, 1/500 s. In shade: ISO 200, f/4, 1/250 s.', phone: 'Tap the brightest part, then drag down a little.' };
    case 'low':
      return { camera: 'Low sun: ISO 200, f/4, 1/500 s.', phone: 'Tap the face or subject, not the sky.' };
    case 'dusk':
      return { camera: 'After sunset: ISO 1600, f/2.8, 1/125 s.', phone: 'Turn the flash off and lean on something.' };
    default:
      return { camera: 'Under street or room lights: ISO 3200, f/2, 1/125 s.', phone: 'Use night mode and hold still until it finishes.' };
  }
}

export const CITIES: Spot[] = [
  { label: 'Nairobi', lat: -1.3, lon: 36.8, tz: 'Africa/Nairobi' },
  { label: 'Mombasa', lat: -4.0, lon: 39.7, tz: 'Africa/Nairobi' },
  { label: 'Kisumu', lat: -0.1, lon: 34.8, tz: 'Africa/Nairobi' },
  { label: 'Kampala', lat: 0.3, lon: 32.6, tz: 'Africa/Kampala' },
  { label: 'Kigali', lat: -1.9, lon: 30.1, tz: 'Africa/Kigali' },
  { label: 'Dar es Salaam', lat: -6.8, lon: 39.3, tz: 'Africa/Dar_es_Salaam' },
  { label: 'Addis Ababa', lat: 9.0, lon: 38.7, tz: 'Africa/Addis_Ababa' },
  { label: 'Mogadishu', lat: 2.0, lon: 45.3, tz: 'Africa/Mogadishu' },
  { label: 'Lagos', lat: 6.5, lon: 3.4, tz: 'Africa/Lagos' },
  { label: 'Accra', lat: 5.6, lon: -0.2, tz: 'Africa/Accra' },
  { label: 'Dakar', lat: 14.7, lon: -17.4, tz: 'Africa/Dakar' },
  { label: 'Cairo', lat: 30.0, lon: 31.2, tz: 'Africa/Cairo' },
  { label: 'Johannesburg', lat: -26.2, lon: 28.0, tz: 'Africa/Johannesburg' },
  { label: 'Cape Town', lat: -33.9, lon: 18.4, tz: 'Africa/Johannesburg' },
  { label: 'London', lat: 51.5, lon: -0.1, tz: 'Europe/London' },
  { label: 'Lisbon', lat: 38.7, lon: -9.1, tz: 'Europe/Lisbon' },
  { label: 'Paris', lat: 48.9, lon: 2.4, tz: 'Europe/Paris' },
  { label: 'Berlin', lat: 52.5, lon: 13.4, tz: 'Europe/Berlin' },
  { label: 'New York', lat: 40.7, lon: -74.0, tz: 'America/New_York' },
  { label: 'Los Angeles', lat: 34.1, lon: -118.2, tz: 'America/Los_Angeles' },
  { label: 'São Paulo', lat: -23.6, lon: -46.6, tz: 'America/Sao_Paulo' },
  { label: 'Delhi', lat: 28.6, lon: 77.2, tz: 'Asia/Kolkata' },
  { label: 'Tokyo', lat: 35.7, lon: 139.7, tz: 'Asia/Tokyo' },
  { label: 'Sydney', lat: -33.9, lon: 151.2, tz: 'Australia/Sydney' },
];

/** Position rounded to a tenth of a degree (about 11 km): close enough for sun times. */
export function locate(): Promise<Spot> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This device can’t share its location. Choose a city instead.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ label: 'My location', lat: Math.round(p.coords.latitude * 10) / 10, lon: Math.round(p.coords.longitude * 10) / 10 }),
      (e) => reject(new Error(e.code === 1 ? 'Location is turned off for PhotoCue. Choose a city instead.' : 'Your location didn’t come through. Try again, or choose a city.')),
      { enableHighAccuracy: false, maximumAge: 3_600_000, timeout: 12_000 },
    );
  });
}
