import { ROLES, roleLabel } from '../library/types';
import type { Job, Story } from '../types';
import { getPhoto } from '../store/db';

/** Every picture in the story on one page, whole and in story order. */
export async function contactSheet(s: Story, jobs: Job[]): Promise<Blob> {
  await document.fonts.load('800 60px "Archivo Variable"');
  const pics: { b: ImageBitmap; label: string }[] = [];
  for (const r of ROLES) for (const j of jobs.filter((x) => x.role === r.id)) for (const sh of j.shots) {
    const blob = sh.photo ? await getPhoto(sh.photo) : undefined;
    if (blob) pics.push({ b: await createImageBitmap(blob), label: roleLabel(r.id) });
  }
  const cols = pics.length <= 4 ? 2 : 3;
  const W = 2160, M = 90, G = 36;
  const cw = (W - 2 * M - G * (cols - 1)) / cols;
  const ch = cw * 0.75 + 62;
  const c = document.createElement('canvas');
  const x = c.getContext('2d')!;
  const face = '"Archivo Variable", sans-serif';
  const title = `800 112px ${face}`;
  x.font = title;
  const lines: string[] = [];
  for (const w of s.title.split(' ')) {
    const l = lines.at(-1);
    if (l && x.measureText(`${l} ${w}`).width <= W - 2 * M) lines[lines.length - 1] = `${l} ${w}`;
    else lines.push(w);
  }
  const top = M + lines.length * 118 + 50;
  c.width = W;
  c.height = Math.round(top + Math.ceil(pics.length / cols) * (ch + G) + 100);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#121212';
  x.font = title;
  lines.forEach((l, i) => x.fillText(l, M, M + 90 + i * 118));
  x.font = `600 34px ${face}`;
  pics.forEach(({ b, label }, i) => {
    const px = M + (i % cols) * (cw + G);
    const py = top + Math.floor(i / cols) * (ch + G);
    const k = Math.min(cw / b.width, (ch - 62) / b.height);
    x.drawImage(b, px, py + (ch - 62 - b.height * k), b.width * k, b.height * k);
    x.fillText(label, px, py + ch - 16);
    b.close();
  });
  x.font = `500 28px ${face}`;
  x.fillText('PhotoCue by Brian Otieno, storitellah.com', M, c.height - 48);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The contact sheet could not be made.'))), 'image/jpeg', 0.9));
}
