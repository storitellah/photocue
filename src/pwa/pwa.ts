import { registerSW } from 'virtual:pwa-register';
import { ask } from '../ui/dom';

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let waiting: InstallEvent | null = null;
let update: ((reload?: boolean) => Promise<void>) | null = null;

const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const ua = navigator.userAgent;
const iOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const macSafari = !iOS && /Macintosh/.test(ua) && /Version\/(1[7-9]|[2-9]\d)/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua);

export const canInstall = (): boolean => !standalone() && (!!waiting || iOS || macSafari);

const show = () => document.querySelectorAll<HTMLElement>('[data-do=install]').forEach((b) => (b.hidden = !canInstall()));

export async function install(): Promise<void> {
  if (waiting) {
    await waiting.prompt();
    await waiting.userChoice;
    waiting = null;
    show();
  } else {
    await ask('Install PhotoCue', iOS ? 'Tap the Share button, then choose Add to Home Screen. PhotoCue then opens from your home screen and works offline.' : 'In Safari, choose File, then Add to Dock. PhotoCue then opens from your Dock and works offline.', 'Close', '');
  }
}

export function startPwa(onUpdate: () => void): void {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    waiting = e as InstallEvent;
    show();
  });
  addEventListener('appinstalled', () => {
    waiting = null;
    show();
  });
  try {
    update = registerSW({ onNeedRefresh: onUpdate });
  } catch {
    /* no service worker here: the app still runs, just not offline */
  }
}

export const applyUpdate = async (): Promise<void> => void (await update?.(true));
