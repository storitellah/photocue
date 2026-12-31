import type { jsPDF as Doc } from 'jspdf';
import type { Assignment } from '../library/types';
import { ROLES, roleLabel } from '../library/types';
import { askNote, needsLight } from '../library/pick';
import type { Job, Story } from '../types';
import { getPhoto } from '../store/db';
import { toDataUrl } from '../store/photo';

const M = 48;
const W = 595.28;
const H = 841.89;

async function open(): Promise<Doc> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  // The built-in PDF fonts can't write names like Wanjikũ, so bring our own.
  for (const [file, style] of [['archivo-500.ttf', 'normal'], ['archivo-800.ttf', 'bold']] as const) {
    const r = await fetch(`${import.meta.env.BASE_URL}pdf/${file}`);
    if (!r.ok) throw new Error('The PDF font didn’t load. Go online once and try again.');
    const b = new Uint8Array(await r.arrayBuffer());
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    doc.addFileToVFS(file, btoa(s));
    doc.addFont(file, 'Archivo', style);
  }
  doc.setFont('Archivo', 'normal');
  return doc;
}

class Page {
  y = M;
  constructor(readonly doc: Doc) {}
  room(h: number): void {
    if (this.y + h > H - M) {
      this.doc.addPage();
      this.y = M;
    }
  }
  text(s: string, size: number, o: { bold?: boolean; x?: number; after?: number; w?: number } = {}): void {
    if (!s) return;
    const x = o.x ?? M;
    this.doc.setFont('Archivo', o.bold ? 'bold' : 'normal');
    this.doc.setFontSize(size);
    const lh = size * (size > 20 ? 1.08 : 1.38);
    for (const l of this.doc.splitTextToSize(s, o.w ?? W - M - x) as string[]) {
      this.room(lh);
      this.doc.text(l, x, this.y + size * 0.8);
      this.y += lh;
    }
    this.y += o.after ?? 0;
  }
  box(done: boolean, s: string, size = 11.5): void {
    this.room(size * 1.6);
    this.doc.setLineWidth(1);
    this.doc.rect(M, this.y, 10, 10, done ? 'FD' : 'S');
    this.text(s, size, { x: M + 20, after: 4 });
  }
}

const credit = (doc: Doc) => {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont('Archivo', 'normal');
    doc.setFontSize(8);
    doc.text('PhotoCue by Brian Otieno, storitellah.com', M, H - 26);
  }
};

export async function storyPdf(s: Story, jobs: Job[]): Promise<Blob> {
  const doc = await open();
  const p = new Page(doc);
  p.text(s.title, 34, { bold: true, after: 8 });
  p.text(s.location, 12, { after: 4 });
  p.text(s.question, 13, { after: 10 });
  const left = ROLES.filter((r) => !jobs.some((j) => j.role === r.id && j.status === 'done')).map((r) => r.label.toLowerCase());
  if (left.length) p.text(`Still missing: ${left.join(', ')}.`, 11, { after: 10 });

  const order = [...jobs].sort((a, b) => ROLES.findIndex((r) => r.id === a.role) - ROLES.findIndex((r) => r.id === b.role));
  for (const j of order) {
    p.room(110);
    p.y += 12;
    doc.setLineWidth(1.5);
    doc.line(M, p.y, W - M, p.y);
    p.y += 12;
    p.text(j.title, 18, { bold: true, after: 2 });
    p.text(roleLabel(j.role), 10, { after: 6 });
    p.text(j.text, 11.5, { after: 6 });
    if (j.rule) p.text(j.rule, 11.5, { after: 6 });
    for (const x of j.shots) p.box(x.done, x.text);
    if (j.notes) p.text(j.notes, 11.5, { after: 6 });
    let x = M;
    let tall = 0;
    for (const shot of j.shots) {
      const b = shot.photo ? await getPhoto(shot.photo) : undefined;
      if (!b) continue;
      const url = await toDataUrl(b);
      const i = doc.getImageProperties(url);
      const h = 150;
      const w = Math.min((i.width / i.height) * h, W - 2 * M);
      const hh = (i.height / i.width) * w;
      if (x > M && x + w > W - M) {
        p.y += tall + 8;
        x = M;
        tall = 0;
      }
      if (x === M) p.room(h + 6);
      doc.addImage(url, 'JPEG', x, p.y, w, hh);
      x += w + 8;
      tall = Math.max(tall, hh);
    }
    p.y += tall ? tall + 8 : 0;
  }
  credit(doc);
  return doc.output('blob');
}

/** One page for each person, with boxes to tick and lines to write on. */
export async function groupPdf(people: { name: string; x: Assignment }[], place: string, time: string): Promise<Blob> {
  const doc = await open();
  people.forEach(({ name, x }, i) => {
    if (i) doc.addPage();
    const p = new Page(doc);
    p.text(name, 15, { bold: true, after: 2 });
    p.text(`${place}, ${time}`, 11, { after: 22 });
    p.text(x.title, 40, { bold: true, after: 10 });
    p.text(x.text, 16, { after: 18 });
    for (const s of x.shots) p.box(false, s, 14);
    p.y += 10;
    p.text([x.tip, needsLight(x)].filter(Boolean).join(' '), 12, { after: 8 });
    p.text(askNote(x), 12, { after: 18 });
    p.text('Notes', 12, { bold: true, after: 10 });
    doc.setLineWidth(0.5);
    for (p.y += 14; p.y < H - M - 16; p.y += 26) doc.line(M, p.y, W - M, p.y);
  });
  credit(doc);
  return doc.output('blob');
}
