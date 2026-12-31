import { escapeHtml as h } from '../util/sanitize';
export { h };
export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T | null => r.querySelector<T>(s);
export const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T[] => [...r.querySelectorAll<T>(s)];

let hide = 0;
export function toast(text: string): void {
  const t = $('#toast');
  if (!t) return;
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(hide);
  hide = window.setTimeout(() => t.classList.remove('on'), 4500);
}

/** A question with one way to go ahead. Resolves false if it is closed any other way. */
export function ask(title: string, body: string, yes: string, no = 'Cancel'): Promise<boolean> {
  return new Promise((done) => {
    const d = document.createElement('dialog');
    d.setAttribute('aria-labelledby', 'ask-t');
    d.innerHTML = `<form method="dialog"><h2 id="ask-t">${h(title)}</h2><p>${h(body)}</p>
      <div class="row end">${no ? `<button class="btn line" value="">${h(no)}</button>` : ''}<button class="btn" value="yes">${h(yes)}</button></div></form>`;
    d.addEventListener('close', () => {
      done(d.returnValue === 'yes');
      d.remove();
    });
    document.body.append(d);
    d.showModal();
  });
}

/** Asks for one line of text. Resolves null when cancelled. */
export function askText(title: string, label: string, yes: string): Promise<string | null> {
  return new Promise((done) => {
    const d = document.createElement('dialog');
    d.setAttribute('aria-labelledby', 'ask-t');
    d.innerHTML = `<form method="dialog"><h2 id="ask-t">${h(title)}</h2>
      <label class="field"><span>${h(label)}</span><input name="v" maxlength="120" autocomplete="off" autofocus></label>
      <div class="row end"><button class="btn line" value="" type="button" data-x>Cancel</button><button class="btn" value="yes">${h(yes)}</button></div></form>`;
    $('[data-x]', d)!.addEventListener('click', () => d.close(''));
    d.addEventListener('close', () => {
      const v = $<HTMLInputElement>('input', d)!.value.trim();
      done(d.returnValue === 'yes' ? v : null);
      d.remove();
    });
    document.body.append(d);
    d.showModal();
  });
}

/** Opens the share sheet where there is one, and copies the text where there isn't. */
export async function share(title: string, text: string): Promise<void> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied. Paste it wherever you need it.');
  } catch {
    toast('This browser won’t share or copy from here.');
  }
}

export async function giveFile(name: string, blob: Blob): Promise<void> {
  $('#toast')?.classList.remove('on');
  const file = new File([blob], name, { type: blob.type });
  // Phones: the share sheet is the only dependable way to save a picture to Photos.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const { download } = await import('../util/download');
  download(name, blob);
}

export const slug = (s: string): string => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'photocue';
