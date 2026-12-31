import type { Job, Story } from '../types';
import type { Minutes } from '../library/types';
import { PLACES, ROLES, TIMES } from '../library/types';
import { APP_VERSION, BACKUP_VERSION } from '../version';
import { newId } from '../util/id';
import { sanitizeMultiline, sanitizeText } from '../util/sanitize';
import { allJobs, allStories, db, getPhoto, putPhoto } from './db';
import { storyFromV1 } from './migrate';
import { fromDataUrl, toDataUrl } from './photo';

type Raw = Record<string, unknown>;
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x): x is Raw => !!x && typeof x === 'object') : []);
const iso = (v: unknown, or: string) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : or);

export async function makeBackup(): Promise<string> {
  const jobs = await allJobs();
  const photos: Record<string, string> = {};
  for (const j of jobs) for (const s of j.shots) {
    const b = s.photo ? await getPhoto(s.photo) : undefined;
    if (s.photo && b) photos[s.photo] = await toDataUrl(b);
  }
  return JSON.stringify({
    application: 'PhotoCue', applicationVersion: APP_VERSION, backupFormatVersion: BACKUP_VERSION,
    exportDate: new Date().toISOString(), stories: await allStories(), jobs, photos,
  });
}

function cleanJob(r: Raw, storyIds: Set<string>, photos: Map<string, Blob>): Job {
  const now = new Date().toISOString();
  const one = <T,>(v: unknown, ok: T[], or: T): T => (ok.includes(v as T) ? (v as T) : or);
  const status = one(r.status, ['saved', 'active', 'done'] as const as unknown as Job['status'][], 'saved');
  return {
    id: sanitizeText(r.id) || newId(),
    aid: sanitizeText(r.aid) || 'v1',
    storyId: storyIds.has(String(r.storyId)) ? String(r.storyId) : null,
    title: sanitizeText(r.title) || 'Assignment',
    text: sanitizeMultiline(r.text, 1200),
    tip: sanitizeMultiline(r.tip, 1200),
    ...(r.rule ? { rule: sanitizeText(r.rule, 200) } : {}),
    place: one(r.place, PLACES.map((p) => p.id), 'any'),
    role: one(r.role, ROLES.map((p) => p.id), 'place'),
    who: one(r.who, ['p', 'n', 'e'] as Job['who'][], 'e'),
    minutes: one(r.minutes, TIMES.map((t) => t.id), 30 as Minutes),
    shots: list(r.shots).slice(0, 20).map((s) => ({
      text: sanitizeText(s.text, 200),
      done: s.done === true,
      ...(typeof s.photo === 'string' && photos.has(s.photo) ? { photo: s.photo } : {}),
    })),
    notes: sanitizeMultiline(r.notes),
    // A restored job never starts running by itself.
    status: status === 'active' ? 'saved' : status,
    ...(r.finishedAt ? { finishedAt: iso(r.finishedAt, now) } : {}),
    createdAt: iso(r.createdAt, now),
    updatedAt: iso(r.updatedAt, now),
  };
}

export interface Restored { stories: Story[]; jobs: Job[]; photos: Map<string, Blob> }

/** Reads a backup from any version. Throws an Error with a message people can act on. */
export function readBackup(text: string): Restored {
  let o: Raw;
  try {
    o = JSON.parse(text) as Raw;
  } catch {
    throw new Error('That file isn’t a PhotoCue backup.');
  }
  if (!o || typeof o !== 'object' || o.application !== 'PhotoCue') throw new Error('That file isn’t a PhotoCue backup.');
  const v = Number(o.backupFormatVersion);
  if (!(v >= 1)) throw new Error('That backup is damaged and can’t be read.');
  if (v > BACKUP_VERSION) throw new Error('That backup comes from a newer PhotoCue. Update the app, then try again.');

  if (v === 1) {
    const parts = list(o.stories).map(storyFromV1).filter((x) => x !== null);
    return { stories: parts.map((p) => p.story), jobs: parts.flatMap((p) => p.jobs), photos: new Map() };
  }
  const photos = new Map<string, Blob>();
  for (const [k, u] of Object.entries((o.photos as Raw) ?? {})) {
    const b = typeof u === 'string' ? fromDataUrl(u) : null;
    if (b) photos.set(k, b);
  }
  const now = new Date().toISOString();
  const stories: Story[] = list(o.stories).map((s) => ({
    id: sanitizeText(s.id) || newId(), title: sanitizeText(s.title) || 'Untitled story', location: sanitizeText(s.location),
    question: sanitizeMultiline(s.question), createdAt: iso(s.createdAt, now), updatedAt: iso(s.updatedAt, now),
  }));
  const ids = new Set(stories.map((s) => s.id));
  return { stories, jobs: list(o.jobs).map((j) => cleanJob(j, ids, photos)), photos };
}

/** Adds a backup to what is here. If both have the same item, the newer one stays. */
export async function restore(r: Restored): Promise<void> {
  const d = await db();
  for (const [id, b] of r.photos) await putPhoto(id, b);
  for (const s of r.stories) {
    const have = await d.get('stories', s.id);
    if (!have || have.updatedAt <= s.updatedAt) await d.put('stories', s);
  }
  for (const j of r.jobs) {
    const have = await d.get('jobs', j.id);
    if (!have || have.updatedAt <= j.updatedAt) await d.put('jobs', j);
  }
}
