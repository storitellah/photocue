const BLADES = `<polygon points="256,92 223.64,187.23 288.36,187.23" class="b1"/><polygon points="340.66,122.6 413.86,249.38 322,256 289,198.84"/><polygon points="413.86,262.62 340.66,389.4 289,313.16 322,256"/><polygon points="329.2,396.02 182.8,396.02 223,313.16 289,313.16"/><polygon points="171.34,389.4 98.14,262.62 190,256 223,313.16"/><polygon points="98.14,249.38 171.34,122.6 223,198.84 190,256"/>`;
export const MARK = `<svg class="mark" viewBox="46 46 420 420" aria-hidden="true"><circle cx="256" cy="256" r="210" class="disc"/>${BLADES}</svg>`;
export const APERTURE = `<svg class="ap" viewBox="90 84 332 332" aria-hidden="true"><polygon points="289,198.84 322,256 289,313.16 223,313.16 190,256 223,198.84" class="hub"/>${BLADES}</svg>`;
const i = (d: string) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="square">${d}</svg>`;
export const ICON = {
  camera: i('<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>'),
  close: i('<path d="M5 5l14 14M19 5L5 19"/>'),
  gear: i('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
  back: i('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
};
