import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Job, Story } from '../types';
import { storyFromV1 } from './migrate';

export const DB_NAME = 'photocue';
export const DB_VERSION = 3;

interface Schema extends DBSchema {
  stories: { key: string; value: Story };
  jobs: { key: string; value: Job };
  photos: { key: string; value: Blob };
}

let opening: Promise<IDBPDatabase<Schema>> | undefined;

export function db(): Promise<IDBPDatabase<Schema>> {
  opening ??= openDB<Schema>(DB_NAME, DB_VERSION, {
    async upgrade(d, from, _to, tx) {
      if (!d.objectStoreNames.contains('stories')) d.createObjectStore('stories', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('jobs')) d.createObjectStore('jobs', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos');
      if (from > 0 && from < 3) {
        const stories = tx.objectStore('stories');
        const jobs = tx.objectStore('jobs');
        for (const old of await stories.getAll()) {
          const next = storyFromV1(old as unknown as Record<string, unknown>);
          if (!next) {
            await stories.delete(old.id);
            continue;
          }
          await stories.put(next.story);
          for (const j of next.jobs) await jobs.put(j);
        }
      }
    },
    blocking(_c, _b, e) {
      // Another tab wants to upgrade; let it.
      (e.target as IDBDatabase).close();
      opening = undefined;
    },
  }).catch((e) => {
    opening = undefined;
    throw e;
  });
  return opening;
}

const newest = <T extends { updatedAt: string }>(l: T[]) => l.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

export const allStories = async (): Promise<Story[]> => newest(await (await db()).getAll('stories'));
export const getStory = async (id: string): Promise<Story | undefined> => (await db()).get('stories', id);
export const putStory = async (s: Story): Promise<void> => {
  s.updatedAt = new Date().toISOString();
  await (await db()).put('stories', s);
};
export const allJobs = async (): Promise<Job[]> => newest(await (await db()).getAll('jobs'));
export const getJob = async (id: string): Promise<Job | undefined> => (await db()).get('jobs', id);
export const putJob = async (j: Job): Promise<void> => {
  j.updatedAt = new Date().toISOString();
  await (await db()).put('jobs', j);
};
export const jobsIn = async (storyId: string): Promise<Job[]> =>
  (await allJobs()).filter((j) => j.storyId === storyId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export const getPhoto = async (id: string): Promise<Blob | undefined> => (await db()).get('photos', id);
export const putPhoto = async (id: string, b: Blob): Promise<void> => void (await (await db()).put('photos', b, id));
export const dropPhoto = async (id: string): Promise<void> => (await db()).delete('photos', id);

export async function deleteJob(id: string): Promise<void> {
  const j = await getJob(id);
  for (const s of j?.shots ?? []) if (s.photo) await dropPhoto(s.photo);
  await (await db()).delete('jobs', id);
}

/** Deletes a story and everything in it. */
export async function deleteStory(id: string): Promise<void> {
  for (const j of await jobsIn(id)) await deleteJob(j.id);
  await (await db()).delete('stories', id);
}

export async function wipe(): Promise<void> {
  if (opening) (await opening).close();
  opening = undefined;
  await new Promise<void>((done) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = r.onerror = r.onblocked = () => done();
  });
}
