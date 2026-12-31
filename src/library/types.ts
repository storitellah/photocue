/** Where the photographer is standing. 'any' works everywhere. */
export type Place =
  | 'any' | 'street' | 'market' | 'home' | 'work' | 'school' | 'stage'
  | 'water' | 'farm' | 'worship' | 'event' | 'clinic' | 'sport';

/** The job a picture does in a story. */
export type Role =
  | 'opening' | 'place' | 'person' | 'work' | 'together'
  | 'detail' | 'problem' | 'change' | 'quiet' | 'ending';

/** p = needs people, n = no people in the frame, e = either. */
export type Who = 'p' | 'n' | 'e';

/** Light the assignment depends on. Left out when any light will do. */
export type LightNeed = 'sun' | 'low' | 'dark';

export type Minutes = 10 | 30 | 60 | 180;

export interface Assignment {
  id: string;
  place: Place;
  minutes: Minutes;
  who: Who;
  role: Role;
  title: string;
  text: string;
  shots: string[];
  tip: string;
  light?: LightNeed;
}

export const PLACES: { id: Place; label: string; indoors?: boolean }[] = [
  { id: 'any', label: 'Anywhere' },
  { id: 'street', label: 'Street' },
  { id: 'market', label: 'Market' },
  { id: 'home', label: 'Home', indoors: true },
  { id: 'work', label: 'Workshop or workplace', indoors: true },
  { id: 'school', label: 'School', indoors: true },
  { id: 'stage', label: 'Bus stage or station' },
  { id: 'water', label: 'By the water' },
  { id: 'farm', label: 'Farm or countryside' },
  { id: 'worship', label: 'Place of worship', indoors: true },
  { id: 'event', label: 'Event or ceremony' },
  { id: 'clinic', label: 'Clinic or hospital', indoors: true },
  { id: 'sport', label: 'Playing field' },
];

export const TIMES: { id: Minutes; label: string; short: string }[] = [
  { id: 10, label: '10 minutes', short: '10 min' },
  { id: 30, label: '30 minutes', short: '30 min' },
  { id: 60, label: '1 hour', short: '1 hour' },
  { id: 180, label: 'Half a day', short: 'Half day' },
];

/** In story order. `need` says what the picture is for. */
export const ROLES: { id: Role; label: string; need: string }[] = [
  { id: 'opening', label: 'Opening', need: 'The picture that starts the story.' },
  { id: 'place', label: 'Place', need: 'Where this happens, wide enough to see how it works.' },
  { id: 'person', label: 'Person', need: 'Someone the story can follow.' },
  { id: 'work', label: 'Daily work', need: 'What people do here, over and over.' },
  { id: 'together', label: 'People together', need: 'Two or more people and what connects them.' },
  { id: 'detail', label: 'Detail', need: 'Something small, close up.' },
  { id: 'problem', label: 'Problem', need: 'What makes this hard.' },
  { id: 'change', label: 'Change', need: 'What is different now, or about to be.' },
  { id: 'quiet', label: 'Quiet moment', need: 'A pause between the busy pictures.' },
  { id: 'ending', label: 'Ending', need: 'The picture that closes the story.' },
];

export const placeLabel = (id: Place): string => PLACES.find((p) => p.id === id)?.label ?? 'Anywhere';
export const roleLabel = (id: Role): string => ROLES.find((r) => r.id === id)?.label ?? '';
export const timeLabel = (m: Minutes): string => TIMES.find((t) => t.id === m)?.label ?? `${m} minutes`;
