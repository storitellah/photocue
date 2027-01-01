import { ASSIGNMENTS, RULES } from '../library/assignments';
import { CITIES, clock, lightNow, lightText, locate, phaseAt, startSettings, sunDay } from '../library/light';
import { askNote, needsLight, pick } from '../library/pick';
import { PLACES, ROLES, TIMES, placeLabel, roleLabel, timeLabel, type Assignment, type Minutes, type Place, type Role } from '../library/types';
import type { Job, Prefs, Story } from '../types';
import { APP_VERSION } from '../version';
import { allJobs, allStories, deleteJob, deleteStory, dropPhoto, getJob, getPhoto, getStory, jobsIn, putJob, putStory, wipe } from '../store/db';
import { prefs, read, setPrefs, write } from '../store/prefs';
import { activeJob, finishJob, jobFrom, minutesLeft, newStory, startJob } from '../store/work';
import { sanitizeMultiline, sanitizeText } from '../util/sanitize';
import { applyUpdate, canInstall, install } from '../pwa/pwa';
import { $, $$, ask, askText, giveFile, h, share, slug, toast } from './dom';
import { APERTURE, ICON, MARK } from './icons';

const ROOM = PLACES.filter((p) => p.indoors).map((p) => p.id);
const byId = (id: string) => ASSIGNMENTS.find((x) => x.id === id);

interface Gap { storyId: string; role: Role }
interface Person { name: string; id: string }
interface Group { names: string; place: Place; minutes: Minutes; who: Prefs['who']; people: Person[] }

export class App {
  private urls = new Map<string, string>();
  private tick = 0;
  private turns = 0;
  private spinning = false;
  private updating = false;
  private drawn = 0;

  constructor(private root: HTMLElement) {
    root.innerHTML = `<div id="update" hidden></div>
      <header class="top"><a class="name" href="#/">${MARK}<span>PhotoCue</span></a>
        <nav aria-label="Main"><a href="#/stories" data-nav="stories">Stories</a><a href="#/group" data-nav="group">Group</a><a href="#/settings" data-nav="settings" class="gear" aria-label="Settings">${ICON.gear}</a></nav></header>
      <main id="main" tabindex="-1"></main><div id="toast" role="status"></div>`;
    root.addEventListener('click', (e) => void this.click(e));
    root.addEventListener('change', (e) => void this.change(e));
    // Long text is saved as it is typed, so closing the page mid-note loses nothing.
    root.addEventListener('input', (e) => {
      if ((e.target as HTMLElement).matches('[data-notes], textarea[data-storyfield]')) void this.change(e);
    });
    addEventListener('hashchange', () => void this.draw(true));
    addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || this.route()[0] !== '' || (e.target as HTMLElement).closest('a,button,input,select,textarea,summary,dialog')) return;
      e.preventDefault();
      this.another();
    });
    this.look();
    void this.draw();
  }

  /** Called when a new version has been downloaded. */
  updateReady(): void {
    this.updating = true;
    const u = $('#update')!;
    u.hidden = false;
    u.innerHTML = `A new version is ready. <button data-do="update">Update now</button>`;
  }

  look(): void {
    const p = prefs();
    const el = document.documentElement;
    el.dataset.text = p.textSize;
    if (p.theme === 'auto') delete el.dataset.theme;
    else el.dataset.theme = p.theme;
  }

  private route(): string[] {
    const r = location.hash.replace(/^#\/?/, '').split('/');
    // Addresses from PhotoCue 1.x
    const old: Record<string, string> = { spin: '', saved: 'stories', workshop: 'group' };
    if (r[0] in old) r[0] = old[r[0]];
    return ['', 'job', 'stories', 'story', 'group', 'settings'].includes(r[0]) ? r : [''];
  }

  async draw(moved = false): Promise<void> {
    const n = ++this.drawn;
    clearInterval(this.tick);
    const [view, id] = this.route();
    let html = '';
    try {
      if (view === 'job') html = await this.jobView(id);
      else if (view === 'stories') html = await this.storiesView();
      else if (view === 'story') html = await this.storyView(id);
      else if (view === 'group') html = this.groupView();
      else if (view === 'settings') html = this.settingsView();
      else html = await this.homeView();
    } catch (e) {
      console.error(e);
      html = `<div class="page"><h1>PhotoCue can’t open its storage</h1><p>This browser is blocking saved data, which often happens in private windows. Open PhotoCue in a normal window and try again.</p></div>`;
    }
    if (n !== this.drawn) return; // a later draw overtook this one
    const main = $('#main')!;
    main.innerHTML = html;
    document.body.dataset.view = view || 'home';
    const at = view === 'job' || view === 'story' ? 'stories' : view;
    $$('[data-nav]').forEach((a) => (a.dataset.nav === at ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    const h1 = $('h1', main);
    document.title = view && h1?.textContent ? `${h1.textContent} · PhotoCue` : 'PhotoCue';
    if (moved) {
      scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
    void this.photos();
    if (view === 'job') {
      this.clock();
      this.tick = window.setInterval(() => this.clock(), 5000);
    }
  }

  private async photos(): Promise<void> {
    for (const img of $$<HTMLImageElement>('img[data-photo]')) {
      const id = img.dataset.photo!;
      let u = this.urls.get(id);
      if (!u) {
        const b = await getPhoto(id);
        if (!b) continue;
        u = URL.createObjectURL(b);
        this.urls.set(id, u);
      }
      img.src = u;
    }
  }

  // ------------------------------------------------------------ Assignment

  private gap = (): Gap | null => read<Gap | null>('pc-gap', null);

  private next(role?: Role): Assignment {
    const p = prefs();
    const seen = read<string[]>('pc-seen', []);
    const cur = read<{ id: string } | null>('pc-current', null);
    const x = pick({ place: p.place, minutes: p.minutes, who: p.who, role, light: lightNow(phaseAt(Date.now(), p.spot)), seen, not: cur ? [cur.id] : [] });
    write('pc-seen', [...seen.filter((s) => s !== x.id), x.id].slice(-150));
    write('pc-current', { id: x.id });
    return x;
  }

  private async homeView(): Promise<string> {
    const p = prefs();
    let gap = this.gap();
    const story = gap ? await getStory(gap.storyId) : undefined;
    if (gap && !story) {
      write('pc-gap', null);
      gap = null;
    }
    const cur = read<{ id: string; rule?: string } | null>('pc-current', null);
    const x = cur ? byId(cur.id) : undefined;
    const rule = cur?.rule;
    const busy = await activeJob();
    const sel = (key: string, label: string, opts: { id: string | number; label: string }[], v: unknown) =>
      `<label class="pick"><span class="sr">${label}</span><select data-pref="${key}">${opts.map((o) => `<option value="${o.id}"${o.id === v ? ' selected' : ''}>${h(o.label)}</option>`).join('')}</select></label>`;
    return `${busy ? `<a class="busy" href="#/job/${h(busy.id)}">You’re in the middle of <b>${h(busy.title)}</b>. Go back to it</a>` : ''}
    <div class="${x ? 'split' : 'ready'}">
      <article class="panel">
        <div class="picks">${sel('place', 'Place', PLACES, p.place)}${sel('minutes', 'Time you have', TIMES.map((t) => ({ id: t.id, label: t.short })), p.minutes)}${sel('who', 'People', [{ id: 'any', label: 'Any subject' }, { id: 'p', label: 'With people' }, { id: 'n', label: 'No people' }], p.who)}</div>
        ${gap && story ? `<p class="gap">For <b>${h(story.title)}</b>: ${h(roleLabel(gap.role).toLowerCase())} <button class="link" data-do="ungap">Stop looking for this</button></p>` : ''}
        <div class="stage"><button class="spin" data-do="another" aria-label="${x ? 'Spin for another assignment' : 'Spin for an assignment'}"><i style="--t:${this.turns}">${APERTURE}</i><span>Spin</span></button>
        <div class="say" aria-live="polite">${x ? this.words(x, rule, p.minutes) : '<h1>Tap to spin</h1><p class="lead">You’ll get something to photograph and the shots to make.</p>'}</div></div>
        ${x ? `<div class="bar"><button class="btn line" data-do="keep">Save</button><button class="btn go" data-do="start">Start</button></div>` : this.credit()}
      </article>
      ${x ? `<section class="sheet">${this.sheet(x)}
        <div class="row"><button class="btn line" data-do="share">Share</button></div>
        ${this.credit()}</section>` : ''}
    </div>`;
  }

  private words(x: Assignment, rule: string | undefined, have: Minutes): string {
    const facts = [
      x.minutes < have ? `Takes about ${timeLabel(x.minutes)}.` : '',
      needsLight(x),
    ].filter(Boolean).join(' ');
    return `<h1>${h(x.title)}</h1><p class="lead">${h(x.text)}</p>${facts ? `<p>${facts}</p>` : ''}
      ${rule ? `<p class="rule">${h(rule)}</p><p><button class="link" data-do="rule">Change the rule</button> <button class="link" data-do="unrule">Remove it</button></p>` : `<p><button class="link" data-do="rule">Make it harder</button></p>`}`;
  }

  private sheet(x: Assignment): string {
    const note = prefs().askNotes ? askNote(x) : '';
    return `<h2>Shots</h2><ol class="shots plain">${x.shots.map((s) => `<li><span class="num"></span><span>${h(s)}</span></li>`).join('')}</ol>
      <div class="row under"><button class="btn line" data-do="shotspdf">Save shots as PDF</button></div>
      <h2>How to get it</h2><p>${h(x.tip)}</p>
      ${note ? `<h2>${x.who === 'n' ? 'Permission' : 'People'}</h2><p>${h(note)}</p>` : ''}${this.light(x.place)}`;
  }

  private light(place: Place): string {
    const { spot } = prefs();
    const now = Date.now();
    const s = startSettings(phaseAt(now, spot), ROOM.includes(place));
    const lines = `<p>${h(s.camera)}</p><p>Phone: ${h(s.phone.charAt(0).toLowerCase() + s.phone.slice(1))}</p>`;
    if (!spot) {
      return `<h2>Light</h2>${lines}<div class="row"><button class="btn line" data-do="locate">Show sunset for my location</button><a class="link" href="#/settings">Choose a city</a></div>`;
    }
    const d = sunDay(now, spot);
    const pc = (t: number | null, or: number) => (t === null ? or : Math.max(0, Math.min(100, ((t - d.start) / 864_000))));
    let strip = '';
    if (d.sunrise !== null && d.sunset !== null) {
      const v = [pc(d.dawn, 0), pc(d.sunrise, 0), pc(d.morningEnd, 50), pc(d.eveningStart, 50), pc(d.sunset, 100), pc(d.dusk, 100)].map((n) => `${n.toFixed(1)}%`);
      strip = `<div class="day" role="img" aria-label="${h(`Sunrise ${clock(d.sunrise, spot.tz)}, sunset ${clock(d.sunset, spot.tz)}`)}" style="--a:${v[0]};--b:${v[1]};--c:${v[2]};--d:${v[3]};--e:${v[4]};--f:${v[5]}"><i style="left:${pc(now, 0).toFixed(1)}%"></i></div>
        <div class="times"><span style="left:${v[1]}">${clock(d.sunrise, spot.tz)}</span><span style="left:${v[4]}">${clock(d.sunset, spot.tz)}</span></div>`;
    }
    return `<h2>Light${spot.tz ? ` in ${h(spot.label)}` : ''}</h2><p>${h(lightText(now, spot))}</p>${strip}${lines}`;
  }

  private credit(): string {
    return `<footer class="credit"><span>Made by <a href="https://storitellah.com" target="_blank" rel="noopener">Brian Otieno</a></span>
      <a class="kofi" href="https://ko-fi.com/kiberastories" target="_blank" rel="noopener"><img src="${import.meta.env.BASE_URL}ko-fi.webp" alt="" width="20" height="16">Tip on Ko-fi</a>
      <button class="link" data-do="install"${canInstall() ? '' : ' hidden'}>Install app</button></footer>`;
  }

  private another(): void {
    if (this.spinning) return;
    this.next(this.gap()?.role);
    this.turns++;
    navigator.vibrate?.(8);
    const done = async () => {
      this.spinning = false;
      if (this.route()[0]) return; // went to another screen while it was turning
      await this.draw();
      scrollTo(0, 0);
      $<HTMLButtonElement>('.spin')?.focus({ preventScroll: true });
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void done();
    this.spinning = true;
    scrollTo(0, 0);
    $('.panel')?.classList.add('turning');
    $('.spin i')?.style.setProperty('--t', String(this.turns));
    setTimeout(() => void done(), 750);
  }

  private current(): { x: Assignment; rule?: string } | null {
    const c = read<{ id: string; rule?: string } | null>('pc-current', null);
    const x = c && byId(c.id);
    return x ? { x, rule: c.rule } : null;
  }

  private takeCurrent(): Job | null {
    const c = this.current();
    if (!c) return null;
    const j = jobFrom(c.x, { rule: c.rule, storyId: this.gap()?.storyId });
    // Picking for a gap means this picture does that job, whatever the library says.
    const g = this.gap();
    if (g) j.role = g.role;
    write('pc-gap', null);
    write('pc-current', null);
    return j;
  }

  private jobText(x: { title: string; text: string; shots: (string | { text: string })[]; tip: string; rule?: string; light?: Assignment['light'] }): string {
    return [x.title, '', x.text, ...(x.rule ? [x.rule] : []), '', ...x.shots.map((s, i) => `${i + 1}. ${typeof s === 'string' ? s : s.text}`), '', [x.tip, needsLight(x)].filter(Boolean).join(' '), '', 'From PhotoCue by Brian Otieno'].join('\n');
  }

  // ------------------------------------------------------------ Shooting / one assignment

  private async jobView(id: string): Promise<string> {
    const j = await getJob(id);
    if (!j) return this.missing('That assignment isn’t on this device', 'It may have been deleted, or saved in another browser.');
    const stories = await allStories();
    const story = stories.find((s) => s.id === j.storyId);
    const note = prefs().askNotes ? askNote(j) : '';
    const bar =
      j.status === 'active'
        ? `<p class="clock" id="clock"></p><button class="btn go" data-do="finish">Finish</button>`
        : j.status === 'saved'
          ? `<button class="btn go" data-do="startjob">Start</button>`
          : `<button class="btn line" data-do="sharejob">Share</button><button class="btn go" data-do="startjob">Shoot it again</button>`;
    return `<div class="split" data-job="${h(j.id)}">
      <article class="panel">
        ${j.status === 'active' ? '' : `<p><a class="back" href="${story ? `#/story/${h(story.id)}` : '#/stories'}">${ICON.back}${h(story?.title ?? 'Stories')}</a></p>`}
        <div class="say"><h1>${h(j.title)}</h1><p class="lead">${h(j.text)}</p>${j.rule ? `<p class="rule">${h(j.rule)}</p>` : ''}</div>
        <div class="bar">${bar}</div>
      </article>
      <section class="sheet">
        <h2>Shots <span id="count">${this.count(j)}</span></h2>
        <ol class="shots">${j.shots.map((s, i) => `<li class="${s.done ? 'done' : ''}">
          <label class="tick"><input type="checkbox" data-shot="${i}"${s.done ? ' checked' : ''}><span class="num"></span><span>${h(s.text)}</span></label>
          <label class="add" title="Add a picture">${s.photo ? '' : ICON.camera}<span class="sr">${s.photo ? 'Replace' : 'Add'} the picture for shot ${i + 1}</span><input type="file" accept="image/*" data-file="${i}">${s.photo ? `<img data-photo="${h(s.photo)}" alt="Picture for shot ${i + 1}">` : ''}</label>
          ${s.photo ? `<button class="link unphoto" data-do="unphoto" data-i="${i}">Remove picture</button>` : ''}</li>`).join('')}</ol>
        <div class="row under"><button class="btn line" data-do="shotspdf">Save shots as PDF</button></div>
        <label class="field"><span>Notes</span><textarea data-notes rows="4" maxlength="4000" placeholder="Names, places, what was said">${h(j.notes)}</textarea></label>
        ${j.tip ? `<h2>How to get it</h2><p>${h(j.tip)}</p>` : ''}
        ${note ? `<h2>${j.who === 'n' ? 'Permission' : 'People'}</h2><p>${h(note)}</p>` : ''}
        ${j.status === 'done' ? '' : this.light(j.place)}
        <h2>Story</h2>
        <div class="two"><label class="field"><span>Part of</span><select data-jobstory><option value="">No story</option>${stories.map((s) => `<option value="${h(s.id)}"${s.id === j.storyId ? ' selected' : ''}>${h(s.title)}</option>`).join('')}<option value="+">New story…</option></select></label>
        <label class="field"><span>Its job in the story</span><select data-jobrole>${ROLES.map((r) => `<option value="${r.id}"${r.id === j.role ? ' selected' : ''}>${r.label}</option>`).join('')}</select></label></div>
        <div class="row">${j.status === 'active' ? `<button class="btn line" data-do="pause">Stop for now</button>` : ''}<button class="link danger" data-do="deljob">Delete this assignment</button></div>
      </section></div>`;
  }

  private count = (j: Job): string => `${j.shots.filter((s) => s.done).length} of ${j.shots.length}`;

  private async clock(): Promise<void> {
    const el = $('#clock');
    const id = $('[data-job]')?.dataset.job;
    const j = el && id ? await getJob(id) : undefined;
    if (!el || !j) return;
    const m = minutesLeft(j);
    el.textContent = m > 90 ? `${Math.floor(m / 60)} h ${m % 60} min left` : m > 0 ? `${m} min left` : 'Time’s up';
  }

  // ------------------------------------------------------------ Stories

  private async storiesView(): Promise<string> {
    const [stories, jobs] = [await allStories(), await allJobs()];
    const loose = jobs.filter((j) => !j.storyId);
    if (!stories.length && !jobs.length) {
      return `<div class="page"><h1>Stories</h1><p class="lead">A story is a set of assignments about one place or person. PhotoCue shows you which pictures are still missing.</p>
        <div class="row"><button class="btn" data-do="newstory">Start a story</button><a class="btn line" href="#/">Get an assignment first</a></div></div>`;
    }
    return `<div class="page"><div class="head"><h1>Stories</h1><button class="btn" data-do="newstory">New story</button></div>
      <ul class="stories">${stories.map((s) => {
        const js = jobs.filter((j) => j.storyId === s.id);
        const got = new Set(js.filter((j) => j.status === 'done').map((j) => j.role));
        const pics = js.flatMap((j) => j.shots.flatMap((x) => (x.photo ? [x.photo] : []))).slice(0, 4);
        return `<li><a href="#/story/${h(s.id)}"><h2>${h(s.title)}</h2>${pics.length ? `<div class="strip">${pics.map((p) => `<img data-photo="${h(p)}" alt="">`).join('')}</div>` : ''}<p>${got.size} of ${ROLES.length} kinds of picture done</p></a></li>`;
      }).join('')}</ul>
      ${loose.length ? `<h2>Not in a story</h2>${this.jobList(loose)}` : ''}</div>`;
  }

  private jobList(js: Job[]): string {
    const word = (j: Job) => (j.status === 'active' ? 'Shooting now' : j.status === 'done' ? `Done, ${this.count(j)} shots` : 'Not started');
    return `<ul class="jobs">${js.map((j) => `<li><a href="#/job/${h(j.id)}"><b>${h(j.title)}</b><span>${word(j)}</span></a></li>`).join('')}</ul>`;
  }

  private async storyView(id: string): Promise<string> {
    const s = await getStory(id);
    if (!s) return this.missing('That story isn’t on this device', 'It may have been deleted, or saved in another browser.');
    const js = await jobsIn(id);
    const left = ROLES.filter((r) => !js.some((j) => j.role === r.id && j.status === 'done'));
    const cell = (r: (typeof ROLES)[number]) => {
      const mine = js.filter((j) => j.role === r.id);
      const photo = mine.flatMap((j) => j.shots).find((x) => x.photo)?.photo;
      const best = mine.find((j) => j.shots.some((x) => x.photo)) ?? mine.find((j) => j.status === 'done') ?? mine[0];
      if (!best) return `<li><button class="cell empty" data-do="fill" data-role="${r.id}"><b>${r.label}</b><span>${r.need}</span><em>Find one</em></button></li>`;
      return `<li><a class="cell ${photo ? 'pic' : best.status}" href="#/job/${h(best.id)}">${photo ? `<img data-photo="${h(photo)}" alt="">` : ''}<b>${r.label}</b>${photo ? '' : `<span>${h(best.title)}</span><em>${best.status === 'done' ? 'Done' : 'Not shot yet'}</em>`}</a></li>`;
    };
    return `<div class="page" data-story="${h(s.id)}"><p><a class="back" href="#/stories">${ICON.back}Stories</a></p>
      <h1 class="sr">${h(s.title)}</h1>
      <input class="title" data-storyfield="title" value="${h(s.title)}" maxlength="120" aria-label="Story title">
      <label class="field"><span>What do you want to find out?</span><textarea data-storyfield="question" rows="2" maxlength="4000">${h(s.question)}</textarea></label>
      <p class="lead">${left.length ? `Still missing: ${left.map((r) => r.label.toLowerCase()).join(', ')}.` : 'You have every kind of picture. Now edit.'}</p>
      <ul class="contact">${ROLES.map(cell).join('')}</ul>
      ${js.length ? `<h2>Assignments</h2>${this.jobList(js)}` : ''}
      <div class="row"><button class="btn line" data-do="pdf">Save as PDF</button><button class="btn line" data-do="image">Save contact sheet</button><button class="link danger" data-do="delstory">Delete this story</button></div></div>`;
  }

  private missing(title: string, body: string): string {
    return `<div class="page"><h1>${title}</h1><p>${body}</p><div class="row"><a class="btn" href="#/stories">See your stories</a></div></div>`;
  }

  // ------------------------------------------------------------ Group

  private group = (): Group => ({ names: '', place: 'any', minutes: 30, who: 'any', people: [], ...read<Partial<Group>>('pc-group', {}) });

  private groupView(): string {
    const g = this.group();
    const opts = (l: { id: string | number; label: string }[], v: unknown) => l.map((o) => `<option value="${o.id}"${o.id === v ? ' selected' : ''}>${h(o.label)}</option>`).join('');
    const people = g.people.filter((p) => byId(p.id));
    return `<div class="page"><h1>Group</h1><p class="lead">For classes, workshops and photo walks. Everyone gets a different assignment for the same place.</p>
      <form id="group"><label class="field"><span>Names, one on each line</span><textarea name="names" rows="5" maxlength="4000" placeholder="Achieng&#10;Brian&#10;Wanjiru">${h(g.names)}</textarea></label>
        <div class="three"><label class="field"><span>Place</span><select name="place">${opts(PLACES, g.place)}</select></label><label class="field"><span>Time</span><select name="minutes">${opts(TIMES, g.minutes)}</select></label><label class="field"><span>People</span><select name="who">${opts([{ id: 'any', label: 'Any subject' }, { id: 'p', label: 'With people' }, { id: 'n', label: 'No people' }], g.who)}</select></label></div>
        <div class="row"><button class="btn" type="button" data-do="deal">${people.length ? 'Give out new ones' : 'Give out assignments'}</button></div></form>
      ${people.length ? `<div class="head"><h2>${people.length} ${people.length === 1 ? 'assignment' : 'assignments'}</h2><div class="row"><button class="btn line" data-do="grouppdf">Save as PDF</button><button class="btn line" data-do="groupshare">Share all</button></div></div>
        <ol class="people">${people.map((p, i) => {
          const x = byId(p.id)!;
          return `<li><details><summary><b>${h(p.name)}</b><span>${h(x.title)}</span></summary><p>${h(x.text)}</p><ol class="shots plain">${x.shots.map((s) => `<li><span class="num"></span><span>${h(s)}</span></li>`).join('')}</ol><p>${h(x.tip)}</p>${x.light ? `<p>${needsLight(x)}</p>` : ''}
          <div class="row"><button class="link" data-do="swap" data-i="${i}">Give them another</button><button class="link" data-do="sendone" data-i="${i}">Send to ${h(p.name)}</button></div></details></li>`;
        }).join('')}</ol>` : ''}</div>`;
  }

  private readGroup(): Group {
    const f = new FormData($<HTMLFormElement>('#group')!);
    return { ...this.group(), names: sanitizeMultiline(f.get('names')), place: f.get('place') as Place, minutes: Number(f.get('minutes')) as Minutes, who: f.get('who') as Prefs['who'] };
  }

  private deal(): void {
    const g = this.readGroup();
    const names = g.names.split('\n').map((n) => sanitizeText(n, 60)).filter(Boolean).slice(0, 60);
    if (!names.length) {
      toast('Add at least one name first.');
      $<HTMLTextAreaElement>('#group textarea')?.focus();
      return;
    }
    const before = g.people.map((p) => p.id);
    const given: string[] = [];
    g.people = names.map((name, i) => {
      // Spread the kinds of picture out so the group can build one story together.
      const x = pick({ place: g.place, minutes: g.minutes, who: g.who, role: ROLES[i % ROLES.length].id, seen: before, not: given });
      const y = given.includes(x.id) || x.minutes > g.minutes ? pick({ place: g.place, minutes: g.minutes, who: g.who, seen: [...before, ...given], not: given }) : x;
      given.push(y.id);
      return { name, id: y.id };
    });
    write('pc-group', g);
    void this.draw().then(() => $('.people')?.scrollIntoView({ block: 'nearest' }));
  }

  // ------------------------------------------------------------ Settings

  private settingsView(): string {
    const p = prefs();
    const radio = (key: string, v: string, l: [string, string][]) => `<div class="seg">${l.map(([id, t]) => `<label><input type="radio" name="${key}" data-pref="${key}" value="${id}"${id === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
    return `<div class="page"><h1>Settings</h1>
      <h2>Light times</h2><p>PhotoCue works out sunrise and sunset on this device. Your position is rounded to about 11 km and isn’t sent anywhere.</p>
      <div class="two"><label class="field"><span>City</span><select data-city><option value="">${p.spot && !p.spot.tz ? 'My location' : 'Not set'}</option>${CITIES.map((c) => `<option${p.spot?.tz && p.spot.label === c.label ? ' selected' : ''}>${h(c.label)}</option>`).join('')}</select></label></div>
      <div class="row"><button class="btn line" data-do="locate">Use my location</button>${p.spot ? `<button class="link" data-do="unlocate">Forget it</button>` : ''}</div>
      <fieldset><legend>Text size</legend>${radio('textSize', p.textSize, [['normal', 'Normal'], ['large', 'Large'], ['largest', 'Largest']])}</fieldset>
      <fieldset><legend>Colours</legend>${radio('theme', p.theme, [['auto', 'Same as device'], ['light', 'Light'], ['dark', 'Dark']])}</fieldset>
      <h2>Permission reminders</h2><label class="check"><input type="checkbox" data-pref="askNotes"${p.askNotes ? ' checked' : ''}><span>Remind me what to ask people before I photograph them</span></label>
      <h2>Your work</h2><p>Stories, notes and pictures are saved in this browser only. Clearing the browser’s data deletes them, so keep a backup.</p>
      <div class="row"><button class="btn line" data-do="backup">Save a backup</button><label class="btn line file">Restore a backup<input type="file" accept="application/json,.json" data-restore></label><button class="link danger" data-do="wipe">Delete everything</button></div>
      <h2>About</h2><p>PhotoCue ${APP_VERSION}. ${ASSIGNMENTS.length} assignments. No account and no tracking. <a href="https://github.com/storitellah/photocue" target="_blank" rel="noopener">Code on GitHub</a></p>
      ${this.credit()}</div>`;
  }

  // ------------------------------------------------------------ Events

  private line: Promise<unknown> = Promise.resolve();

  /** Changes to a job run one after another, so notes typed just before a tap are saved before the tap is handled. */
  private withJob(f: (j: Job) => Promise<void> | void): Promise<void> {
    const id = $('[data-job]')?.dataset.job ?? '';
    const turn = this.line.then(async () => {
      const j = await getJob(id);
      if (j) await f(j);
    });
    this.line = turn.catch(() => undefined);
    return turn;
  }

  private async click(e: Event): Promise<void> {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]');
    if (!b) return;
    try {
      await this.act(b.dataset.do!, b);
    } catch (err) {
      console.error(err);
      toast((err as Error).message || 'That didn’t work. Try again.');
    }
  }

  private async act(what: string, b: HTMLElement): Promise<void> {
    const storyId = $('[data-story]')?.dataset.story ?? '';
    switch (what) {
      case 'another': return this.another();
      case 'ungap': write('pc-gap', null); return this.draw();
      case 'rule': case 'unrule': {
        const c = this.current();
        if (!c) return;
        const others = RULES.filter((r) => r !== c.rule);
        write('pc-current', { id: c.x.id, ...(what === 'rule' ? { rule: others[Math.floor(Math.random() * others.length)] } : {}) });
        return this.draw();
      }
      case 'start': {
        const running = await activeJob();
        if (running && !(await ask('Start a new assignment?', `“${running.title}” is still going. It will be kept in Stories so you can finish it later.`, 'Start the new one'))) return;
        const j = this.takeCurrent();
        if (!j) return;
        await startJob(j);
        location.hash = `#/job/${j.id}`;
        return;
      }
      case 'keep': {
        const j = this.takeCurrent();
        if (!j) return;
        await putJob(j);
        await this.draw(true);
        return toast(`Saved “${j.title}”. It’s in Stories.`);
      }
      case 'share': {
        const c = this.current();
        return c ? share(c.x.title, this.jobText({ ...c.x, rule: c.rule })) : undefined;
      }
      case 'shotspdf': {
        const open = $('[data-job]')?.dataset.job;
        await this.line;
        const c = this.current();
        const j = open ? await getJob(open) : c ? jobFrom(c.x, { rule: c.rule }) : undefined;
        if (!j) return;
        toast('Making the PDF…');
        const light = needsLight(byId(j.aid) ?? {});
        const { shotsPdf } = await import('../out/pdf');
        return giveFile(`${slug(j.title)}.pdf`, await shotsPdf({ ...j, tip: [j.tip, light].filter(Boolean).join(' ') }, prefs().askNotes ? askNote(j) : ''));
      }
      case 'sharejob': return this.withJob((j) => share(j.title, this.jobText(j)));
      case 'startjob': return this.withJob(async (j) => { await startJob(j); await this.draw(true); });
      case 'pause': return this.withJob(async (j) => { j.status = 'saved'; await putJob(j); location.hash = '#/'; toast('Kept in Stories.'); });
      case 'finish': return this.withJob(async (j) => {
        const left = j.shots.filter((s) => !s.done).length;
        if (left === j.shots.length && !(await ask('Finish without ticking any shots?', 'You can still tick them or add pictures later.', 'Finish'))) return;
        await finishJob(j);
        await this.draw(true);
        toast(left ? `Finished with ${left} ${left === 1 ? 'shot' : 'shots'} to go.` : 'Finished. All shots done.');
      });
      case 'unphoto': return this.withJob(async (j) => {
        const s = j.shots[Number(b.dataset.i)];
        if (s?.photo) await dropPhoto(s.photo);
        if (s) delete s.photo;
        await putJob(j);
        await this.draw();
      });
      case 'deljob': return this.withJob(async (j) => {
        if (!(await ask('Delete this assignment?', 'Its notes and pictures in PhotoCue go too. The originals on your phone or camera stay.', 'Delete'))) return;
        await deleteJob(j.id);
        location.hash = j.storyId ? `#/story/${j.storyId}` : '#/stories';
      });
      case 'newstory': {
        const t = await askText('New story', 'What is it about?', 'Create');
        if (t === null) return;
        const s = await newStory(t);
        location.hash = `#/story/${s.id}`;
        return;
      }
      case 'fill': {
        write('pc-gap', { storyId, role: b.dataset.role });
        write('pc-current', null);
        location.hash = '#/';
        return;
      }
      case 'delstory': {
        const js = await jobsIn(storyId);
        if (!(await ask('Delete this story?', js.length ? `Its ${js.length} ${js.length === 1 ? 'assignment goes' : 'assignments go'} too, with their notes and pictures in PhotoCue. The originals on your phone or camera stay.` : 'It has no assignments yet.', 'Delete'))) return;
        await deleteStory(storyId);
        location.hash = '#/stories';
        return;
      }
      case 'pdf': case 'image': {
        const s = await getStory(storyId);
        if (!s) return;
        const js = await jobsIn(storyId);
        if (what === 'image' && !js.some((j) => j.shots.some((x) => x.photo))) return toast('Add a picture to one of the shots first.');
        toast(what === 'pdf' ? 'Making the PDF…' : 'Making the contact sheet…');
        if (what === 'pdf') await giveFile(`${slug(s.title)}.pdf`, await (await import('../out/pdf')).storyPdf(s, js));
        else await giveFile(`${slug(s.title)}.jpg`, await (await import('../out/sheet')).contactSheet(s, js));
        return;
      }
      case 'deal': return this.deal();
      case 'swap': {
        const g = this.group();
        const i = Number(b.dataset.i);
        const all = g.people.map((p) => p.id);
        g.people[i].id = pick({ place: g.place, minutes: g.minutes, who: g.who, not: all }).id;
        write('pc-group', g);
        await this.draw();
        $$<HTMLDetailsElement>('.people details')[i].open = true;
        return;
      }
      case 'sendone': case 'groupshare': {
        const g = this.group();
        const l = what === 'sendone' ? [g.people[Number(b.dataset.i)]] : g.people;
        return share('PhotoCue assignments', l.map((p) => `${p.name}\n${this.jobText(byId(p.id)!).replace(/\n\nFrom PhotoCue.*$/, '')}`).join('\n\n----------\n\n') + '\n\nFrom PhotoCue by Brian Otieno');
      }
      case 'grouppdf': {
        const g = this.group();
        toast('Making the PDF…');
        return giveFile('photocue-group.pdf', await (await import('../out/pdf')).groupPdf(g.people.map((p) => ({ name: p.name, x: byId(p.id)! })), placeLabel(g.place), timeLabel(g.minutes)));
      }
      case 'locate': {
        b.setAttribute('disabled', '');
        try {
          setPrefs({ spot: await locate() });
        } finally {
          b.removeAttribute('disabled');
        }
        await this.draw();
        return toast('Light times are set for where you are.');
      }
      case 'unlocate': setPrefs({ spot: null }); return this.draw();
      case 'backup': {
        toast('Making the backup…');
        const { makeBackup } = await import('../store/backup');
        return giveFile(`photocue-backup-${new Date().toISOString().slice(0, 10)}.json`, new Blob([await makeBackup()], { type: 'application/json' }));
      }
      case 'wipe': {
        if (!(await ask('Delete everything?', 'All stories, assignments, notes and pictures in PhotoCue will be gone for good. Save a backup first if you might want them.', 'Delete everything'))) return;
        await wipe();
        Object.keys(localStorage).filter((k) => k.startsWith('pc-')).forEach((k) => localStorage.removeItem(k));
        location.hash = '';
        location.reload();
        return;
      }
      case 'install': return install();
      case 'update': return this.updating ? applyUpdate() : undefined;
    }
  }

  private async change(e: Event): Promise<void> {
    const t = e.target as HTMLInputElement;
    const d = t.dataset;
    try {
      if (d.pref) {
        const v = t.type === 'checkbox' ? t.checked : d.pref === 'minutes' ? Number(t.value) : t.value;
        setPrefs({ [d.pref]: v } as Partial<Prefs>);
        this.look();
        if (['place', 'minutes', 'who'].includes(d.pref)) {
          if (this.current()) this.next(this.gap()?.role);
          await this.draw();
          $<HTMLSelectElement>(`select[data-pref="${d.pref}"]`)?.focus({ preventScroll: true });
        }
      } else if ('city' in d) {
        setPrefs({ spot: CITIES.find((c) => c.label === t.value) ?? null });
        await this.draw();
      } else if (d.shot) {
        await this.withJob(async (j) => {
          j.shots[Number(d.shot)].done = t.checked;
          await putJob(j);
          t.closest('li')?.classList.toggle('done', t.checked);
          $('#count')!.textContent = this.count(j);
        });
      } else if (d.file && t.files?.[0]) {
        const file = t.files[0];
        const { keepPhoto } = await import('../store/photo');
        const id = await keepPhoto(file);
        await this.withJob(async (j) => {
          const s = j.shots[Number(d.file)];
          if (s.photo) await dropPhoto(s.photo);
          s.photo = id;
          s.done = true;
          await putJob(j);
        });
        await this.draw();
      } else if ('notes' in d) {
        await this.withJob(async (j) => { j.notes = sanitizeMultiline(t.value); await putJob(j); });
      } else if ('jobstory' in d) {
        await this.withJob(async (j) => {
          if (t.value === '+') {
            const name = await askText('New story', 'What is it about?', 'Create');
            if (name !== null) j.storyId = (await newStory(name)).id;
          } else j.storyId = t.value || null;
          await putJob(j);
          await this.draw();
        });
      } else if ('jobrole' in d) {
        await this.withJob(async (j) => { j.role = t.value as Role; await putJob(j); });
      } else if (d.storyfield) {
        const s = await getStory($('[data-story]')?.dataset.story ?? '');
        if (!s) return;
        if (d.storyfield === 'title') s.title = t.value = sanitizeText(t.value) || s.title;
        else s.question = sanitizeMultiline(t.value);
        await putStory(s as Story);
      } else if (t.form?.id === 'group') {
        write('pc-group', this.readGroup());
      } else if ('restore' in d && t.files?.[0]) {
        const { readBackup, restore } = await import('../store/backup');
        const r = readBackup(await t.files[0].text());
        t.value = '';
        if (!(await ask('Restore this backup?', `It has ${r.stories.length} ${r.stories.length === 1 ? 'story' : 'stories'} and ${r.jobs.length} ${r.jobs.length === 1 ? 'assignment' : 'assignments'}. They’re added to what’s already here.`, 'Restore'))) return;
        await restore(r);
        location.hash = '#/stories';
        toast('Backup restored.');
      }
    } catch (err) {
      console.error(err);
      if (t.type === 'file') t.value = '';
      toast((err as Error).message || 'That didn’t save. Try again.');
    }
  }
}
