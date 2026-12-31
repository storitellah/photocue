import type { Assignment } from '../library/types';
import type { Job, Story } from '../types';
import { newId } from '../util/id';
import { sanitizeText } from '../util/sanitize';
import { allJobs, putJob, putStory } from './db';

export function jobFrom(x: Assignment, extra: { rule?: string; storyId?: string | null } = {}): Job {
  const now = new Date().toISOString();
  return {
    id: newId(), aid: x.id, storyId: extra.storyId ?? null,
    title: x.title, text: x.text, tip: x.tip, ...(extra.rule ? { rule: extra.rule } : {}),
    place: x.place, role: x.role, who: x.who, minutes: x.minutes,
    shots: x.shots.map((text) => ({ text, done: false })),
    notes: '', status: 'saved', createdAt: now, updatedAt: now,
  };
}

/** Starts a job. Only one runs at a time, so any other goes back to saved. */
export async function startJob(j: Job): Promise<void> {
  for (const o of await allJobs()) {
    if (o.status === 'active' && o.id !== j.id) {
      o.status = 'saved';
      await putJob(o);
    }
  }
  j.status = 'active';
  j.startedAt = new Date().toISOString();
  delete j.finishedAt;
  await putJob(j);
}

export async function finishJob(j: Job): Promise<void> {
  j.status = 'done';
  j.finishedAt = new Date().toISOString();
  await putJob(j);
}

export const activeJob = async (): Promise<Job | undefined> => (await allJobs()).find((j) => j.status === 'active');

export async function newStory(title: string, location = ''): Promise<Story> {
  const now = new Date().toISOString();
  const s: Story = { id: newId(), title: sanitizeText(title) || 'Untitled story', location: sanitizeText(location), question: '', createdAt: now, updatedAt: now };
  await putStory(s);
  return s;
}

export const minutesLeft = (j: Job, t = Date.now()): number =>
  Math.ceil((new Date(j.startedAt ?? t).getTime() + j.minutes * 60_000 - t) / 60_000);
