import './style.css';
import { startPwa } from './pwa/pwa';
import { App } from './ui/app';

const app = new App(document.getElementById('app')!);
startPwa(() => app.updateReady());
// Ask the browser not to clear saved stories when space runs low.
void navigator.storage?.persist?.();
