/** Turns PhotoCue 1.x records into the current shape. Nothing is dropped: notes, status and wording all carry over. */
import type { Job, Story } from '../types';
import type { Place, Role } from '../library/types';
import { newId } from '../util/id';
import { sanitizeMultiline, sanitizeText } from '../util/sanitize';

const PLACE: Record<string, Place> = {
  Neighbourhood: 'street', Street: 'street', 'Public institution': 'work', Market: 'market', Home: 'home',
  School: 'school', Workplace: 'work', 'Transport hub': 'stage', 'Rural area': 'farm', Landscape: 'farm',
  Waterfront: 'water', 'Religious space': 'worship', Event: 'event', 'Community centre': 'event',
  'Health facility': 'clinic',
};

const ROLE: Record<string, Role> = {
  'Story question': 'opening', 'Opening image': 'opening', 'Location and context': 'place', 'Main character': 'person',
  'Daily routine': 'work', Relationships: 'together', 'Important details': 'detail', 'Challenge or tension': 'problem',
  'Change or response': 'change', Consequences: 'change', 'Quiet moment': 'quiet', 'Closing image': 'ending',
  'Story Starter': 'opening', 'Opening Frame': 'opening', 'Location Prompt': 'place', Context: 'place',
  Character: 'person', Portrait: 'person', Action: 'work', Sequence: 'work', Relationship: 'together',
  Detail: 'detail', 'Sound Into Image': 'detail', Tension: 'problem', Change: 'change', 'Before and After': 'change',
  Reflection: 'quiet', 'Closing Frame': 'ending',
};

type Raw = Record<string, unknown>;
const long = (v: unknown) => sanitizeMultiline(v, 1200);

export function jobFromPrompt(p: Raw, storyId: string, storyPlace?: unknown): Job {
  const now = new Date().toISOString();
  const done = p.status === 'Photographed' || p.status === 'Complete';
  const created = typeof p.createdAt === 'string' ? p.createdAt : now;
  const notes = [sanitizeMultiline(p.notes)];
  if (p.status === 'Needs another attempt') notes.push('Needs another attempt.');
  return {
    id: typeof p.id === 'string' && p.id ? p.id : newId(),
    aid: 'v1',
    storyId,
    title: sanitizeText(p.title) || 'Saved prompt',
    text: long(p.assignment),
    tip: long(p.variation),
    place: PLACE[String(p.placeType ?? storyPlace ?? '')] ?? 'any',
    role: ROLE[String(p.storyStage ?? '')] ?? ROLE[String(p.mode ?? '')] ?? 'place',
    who: 'e',
    minutes: 30,
    shots: [{ text: 'The picture for this prompt', done }],
    notes: notes.filter(Boolean).join('\n'),
    status: done ? 'done' : 'saved',
    ...(done ? { finishedAt: created } : {}),
    createdAt: created,
    updatedAt: now,
  };
}

/** Returns null for the untouched demo story that 1.x created by itself. */
export function storyFromV1(s: Raw): { story: Story; jobs: Job[] } | null {
  const prompts = Array.isArray(s.prompts) ? (s.prompts as Raw[]).filter((p) => p && typeof p === 'object') : [];
  if (!prompts.length && s.title === 'Morning at the Market' && s.location === 'A neighbourhood market' && !s.reflection) return null;
  const now = new Date().toISOString();
  const id = typeof s.id === 'string' && s.id ? s.id : newId();
  const auto = s.question === 'What does careful observation reveal here?';
  const question = [auto ? '' : sanitizeMultiline(s.question, 600), sanitizeMultiline(s.reflection)].filter(Boolean).join('\n\n');
  return {
    story: {
      id,
      title: sanitizeText(s.title) || 'Untitled story',
      location: sanitizeText(s.location),
      question,
      createdAt: typeof s.createdAt === 'string' ? s.createdAt : now,
      updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : now,
    },
    jobs: prompts.map((p) => jobFromPrompt(p, id, s.placeType)),
  };
}
