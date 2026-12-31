// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it } from 'vitest';
import { ASSIGNMENTS } from '../src/library/assignments';
import { makeBackup, readBackup, restore } from '../src/store/backup';
import { allJobs, allStories, deleteStory, getJob, getPhoto, jobsIn, putJob, putPhoto, wipe } from '../src/store/db';
import { cleanPrefs } from '../src/store/prefs';
import { activeJob, finishJob, jobFrom, minutesLeft, newStory, startJob } from '../src/store/work';

const oldStory = {
  id: 's1', title: 'Water point', location: 'Kibera', question: 'Who fetches water?', reflection: 'Go back at dawn.', placeType: 'Street',
  createdAt: '2026-08-01T08:00:00.000Z', updatedAt: '2026-08-02T08:00:00.000Z',
  prompts: [
    { id: 'p1', title: 'The queue', assignment: 'Photograph the queue.', variation: 'Try from above.', storyStage: 'Daily routine', status: 'Photographed', notes: 'Wanjikũ, 6am', createdAt: '2026-08-01T09:00:00.000Z' },
    { id: 'p2', title: 'The tap', assignment: 'Photograph the tap.', mode: 'Detail', status: 'Needs another attempt', notes: '' },
  ],
};
const demo = { id: 'd', title: 'Morning at the Market', location: 'A neighbourhood market', question: 'x', reflection: '', prompts: [], updatedAt: '2026-01-01' };

beforeEach(() => wipe());

describe.each([1, 2])('data from database version %i', (v) => {
  it('is carried over with notes, status and order', async () => {
    const o = await openDB('photocue', v, { upgrade(d) { d.createObjectStore('stories', { keyPath: 'id' }); } });
    await o.put('stories', oldStory);
    await o.put('stories', demo);
    o.close();
    const stories = await allStories();
    expect(stories.map((s) => s.title)).toEqual(['Water point']);
    expect(stories[0].question).toBe('Who fetches water?\n\nGo back at dawn.');
    const p1 = (await getJob('p1'))!;
    expect(p1).toMatchObject({ title: 'The queue', role: 'work', status: 'done', notes: 'Wanjikũ, 6am', storyId: 's1', place: 'street' });
    expect(p1.shots[0].done).toBe(true);
    expect((await getJob('p2'))!).toMatchObject({ role: 'detail', status: 'saved', notes: 'Needs another attempt.' });
  });
});

describe('work', () => {
  it('runs one assignment at a time', async () => {
    const [a, b] = [jobFrom(ASSIGNMENTS[0]), jobFrom(ASSIGNMENTS[1])];
    await startJob(a);
    await startJob(b);
    expect((await activeJob())!.id).toBe(b.id);
    expect((await getJob(a.id))!.status).toBe('saved');
    expect(minutesLeft(b)).toBe(b.minutes);
    await finishJob(b);
    expect(await activeJob()).toBeUndefined();
  });

  it('deletes a story with its assignments and pictures, and nothing else', async () => {
    const s = await newStory('One');
    const j = jobFrom(ASSIGNMENTS[0], { storyId: s.id });
    j.shots[0].photo = 'ph';
    await putPhoto('ph', new Blob(['x'], { type: 'image/jpeg' }));
    await putJob(j);
    const other = jobFrom(ASSIGNMENTS[1]);
    await putJob(other);
    await deleteStory(s.id);
    expect(await jobsIn(s.id)).toEqual([]);
    expect(await getPhoto('ph')).toBeUndefined();
    expect((await allJobs()).map((x) => x.id)).toEqual([other.id]);
  });
});

describe('backup', () => {
  it('restores stories, notes and ticks', async () => {
    const s = await newStory('Water');
    const j = jobFrom(ASSIGNMENTS[0], { storyId: s.id, rule: 'One lens.' });
    j.shots[0].done = true;
    j.notes = 'Line one\nLine two';
    await startJob(j);
    const file = await makeBackup();
    await wipe();
    expect(await allStories()).toEqual([]);
    await restore(readBackup(file));
    expect((await allStories())[0].title).toBe('Water');
    expect((await getJob(j.id))!).toMatchObject({ notes: 'Line one\nLine two', rule: 'One lens.', status: 'saved', storyId: s.id });
  });

  it('keeps pictures', () => {
    const r = readBackup(JSON.stringify({ application: 'PhotoCue', backupFormatVersion: 2, stories: [], photos: { a: 'data:image/jpeg;base64,/9j/', b: 'data:text/html;base64,PGI+' }, jobs: [{ id: 'j', title: 'T', shots: [{ text: 'x', done: true, photo: 'a' }, { text: 'y', photo: 'b' }] }] }));
    expect([...r.photos.keys()]).toEqual(['a']);
    expect(r.jobs[0].shots).toEqual([{ text: 'x', done: true, photo: 'a' }, { text: 'y', done: false }]);
  });

  it('reads a 1.x backup and keeps the newer copy', async () => {
    const file = JSON.stringify({ application: 'PhotoCue', backupFormatVersion: 1, stories: [oldStory, demo] });
    await restore(readBackup(file));
    const j = (await getJob('p1'))!;
    expect(j.title).toBe('The queue');
  });

  it.each([['nonsense', /isn’t a PhotoCue backup/], ['{"application":"Other"}', /isn’t a PhotoCue backup/], ['{"application":"PhotoCue"}', /damaged/], ['{"application":"PhotoCue","backupFormatVersion":9}', /newer PhotoCue/]])('refuses %s', (t, m) => {
    expect(() => readBackup(t)).toThrow(m);
  });
});

it('repairs damaged settings', () => {
  expect(cleanPrefs({ place: 'moon', minutes: 7, who: 1, theme: 'x', spot: { lat: 'a', lon: 2 } })).toMatchObject({ place: 'any', minutes: 30, who: 'any', theme: 'auto', spot: null });
});
