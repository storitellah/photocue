"""Makes the PNG icons and the two fonts used in PDFs. Run from the repo root: python3 scripts/make-assets.py
Needs: pip install fonttools brotli playwright, plus a Chromium for Playwright."""
import glob, pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.merge import Merger

F = 'node_modules/@fontsource-variable/archivo/files/archivo-%s-standard-normal.woff2'
for w in (500, 800):
    parts = []
    for s in ('latin', 'latin-ext'):
        f = TTFont(F % s)
        f.flavor = None
        f = instantiateVariableFont(f, {'wght': w, 'wdth': 100})
        for t in ('GPOS', 'GSUB', 'GDEF', 'STAT', 'HVAR', 'MVAR', 'avar'):
            if t in f:
                del f[t]
        p = f'/tmp/archivo-{s}-{w}.ttf'
        f.save(p)
        parts.append(p)
    Merger().merge(parts).save(f'public/pdf/archivo-{w}.ttf')

from playwright.sync_api import sync_playwright
exe = (glob.glob('/opt/**/chrome-linux*/chrome', recursive=True) + glob.glob(str(pathlib.Path.home() / '.cache/ms-playwright/chromium-*/chrome-linux*/chrome')) + [None])[0]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox'])
    for src, size, out in (('icon.svg', 192, 'icons/icon-192.png'), ('icon.svg', 512, 'icons/icon-512.png'), ('maskable-icon.svg', 512, 'icons/maskable-512.png'), ('maskable-icon.svg', 180, 'apple-touch-icon.png')):
        svg = pathlib.Path('public', src).read_text()
        pg = b.new_page(viewport={'width': size, 'height': size})
        pg.set_content(f'<style>*{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>{svg}')
        pg.screenshot(path=f'public/{out}', omit_background=True)
        pg.close()
    b.close()
