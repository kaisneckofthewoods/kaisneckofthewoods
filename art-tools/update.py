"""Checks every file in art-src and makes the site's copy of it. Run by .github/workflows/art.yml.
files.json says which files the site uses. A file with a problem is left out: the site keeps the copy it had.
art/art.json lists the art the blogs should use; a blog draws its own placeholder for anything not in it.
art/status.json tells the helper on the artist's computer how each file went."""
import glob, hashlib, json, pathlib, re, shutil, subprocess, sys, tempfile
import xml.etree.ElementTree as E
ROOT = pathlib.Path(__file__).resolve().parent.parent
TOOLS, SRC, OUT = ROOT / 'art-tools', ROOT / 'art-src', ROOT / 'art'
for p, u in (('', 'http://www.w3.org/2000/svg'), ('xlink', 'http://www.w3.org/1999/xlink'), ('serif', 'http://www.serif.com/')): E.register_namespace(p, u)
tag = lambda e: e.tag.split('}')[-1] if isinstance(e.tag, str) else ''
class Problem(Exception): pass

def load(path):
    if path.stat().st_size > 4_000_000: raise Problem('The file is over 4 MB. Try exporting without large photos in it.')
    text = path.read_text('utf-8-sig')
    if '<!ENTITY' in text: raise Problem('This file has something in it the site does not allow.')
    try: root = E.fromstring(text)
    except E.ParseError: raise Problem('This is not a complete SVG file. Try exporting it again.')
    if tag(root) != 'svg': raise Problem('This is not an SVG file.')
    for e in root.iter():
        if tag(e).lower() in ('script', 'foreignobject', 'iframe', 'animate', 'set'): raise Problem(f'This file has a "{tag(e)}" in it, which the site does not allow.')
        for a, v in e.attrib.items():
            a = a.split('}')[-1].lower()
            if a.startswith('on') or (a == 'href' and not re.match(r'#|data:image/', v.strip())) or re.search(r'url\(\s*["\']?(?!#|["\'])', v): raise Problem('This file links to something outside itself. Embed pictures when you export.')
    return root

def box(root):
    try: x, y, w, h = [float(n) for n in re.split(r'[\s,]+', root.get('viewBox').strip())]
    except Exception: raise Problem('The file has no page size (viewBox). Export it as SVG from Affinity again.')
    if w <= 0 or h <= 0: raise Problem('The page size of this file is empty.')
    return x, y, w, h

def measure(root, ident, parts=False):
    """Where a layer (or, with parts, each thing inside it) really sits, as fractions of the page. A browser does the measuring, so any kind of shape works."""
    exe = next((p for n in ('google-chrome', 'chromium', 'chrome') if (p := shutil.which(n))), None) or next(iter(glob.glob('/opt/pw-browsers/chromium')), None)
    with tempfile.TemporaryDirectory() as d:
        page = pathlib.Path(d) / 'p.html'
        page.write_text(f'''<!DOCTYPE html><meta charset="utf-8"><body>{E.tostring(root, encoding='unicode')}<script>
const s = document.querySelector('svg'), layer = document.getElementById({json.dumps(ident)}), v = s.viewBox.baseVal;
const all = (!{json.dumps(parts)} ? [layer] : [...layer.querySelectorAll('path,circle,ellipse,rect')]).map(g => {{ const b = g.getBBox(), m = s.getCTM().inverse().multiply(g.getCTM()), q = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => new DOMPoint(b.x + b.width * i, b.y + b.height * j).matrixTransform(m)), X = q.map(p => p.x), Y = q.map(p => p.y), x = Math.min(...X), y = Math.min(...Y);
return [(x - v.x) / v.width, (y - v.y) / v.height, (Math.max(...X) - x) / v.width, (Math.max(...Y) - y) / v.height]; }});
document.body.innerHTML = '<p>BOX' + JSON.stringify(all) + 'END</p>';</script>''')
        dom = subprocess.run([exe, '--headless', '--no-sandbox', '--disable-gpu', f'--user-data-dir={d}/u', '--dump-dom', page.as_uri()], capture_output=True, text=True, timeout=90).stdout
    found = re.search(r'BOX(\[.*?\])END', dom, re.S)
    if not found: raise Problem(f'The site could not measure the layer {ident}.')
    return [[round(n, 5) for n in b] for b in json.loads(found[1])]

def make(path, spec):
    """Returns the site's copy, what art.json should say about it, and a note for the artist."""
    root, kind, notes = load(path), spec['kind'], []
    if any(tag(e) == 'text' for e in root.iter()): notes.append('It has text in it. Convert text to curves, or it may show in another font.')
    x, y, w, h = box(root)
    if kind == 'portal':
        with tempfile.TemporaryDirectory() as d:
            out = pathlib.Path(d) / 'o.svg'; r = subprocess.run([sys.executable, '-I', TOOLS / 'normalize_portal.py', path, out], capture_output=True, text=True)
            if r.returncode:
                why = (r.stderr.strip().splitlines() or ['unknown'])[-1].replace('AssertionError: ', '')
                raise Problem(f'The doorway does not fit the page ({why}). Keep the 1040 x 1600 page and the layers ending in World, Frame, Spill and Floating.')
            return out.read_text(), None, notes
    cw, ch = spec['canvas']
    if abs(w / h / (cw / ch) - 1) > .03: raise Problem(f'The page is a different shape than the original ({w:g} x {h:g}, should be like {cw} x {ch}). Keep the page size from the starter file.')
    info = {}
    if kind == 'willow':
        names = {e.get('id') for e in root.iter() if e.get('id')}; posts = [n for n in names if re.fullmatch(r'Post-\d+', n)]
        ok = [p for p in posts if any((e.get('id') or '').startswith('Orb-') for g in root.iter() if g.get('id') == p for e in g.iter())]
        if 'Post-1' not in ok: raise Problem('The layer Post-1, with Orb-1 inside it, is missing. That is where your newest post goes.')
        if len(ok) < 9: notes.append(f'{len(ok)} of the 9 post spots were found (layers Post-1 to Post-9, each with its Orb inside).')
        if not any(re.fullmatch(r'Strands-\d+', n) for n in names): notes.append('No layers named Strands-1, Strands-2 and so on, so those strands will not sway.')
    if kind == 'frame':
        spot = [e for e in root.iter() if (e.get('id') or '').startswith('Painting-goes-here')]
        if spot:
            info['box'] = measure(root, spot[0].get('id'))[0]
            bx, by, bw, bh = info['box']
            if bw < .1 or bh < .1 or bx < -.01 or by < -.01 or bx + bw > 1.01 or by + bh > 1.01: raise Problem('The layer Painting-goes-here is too small or runs off the page.')
            for p in root.iter():
                for c in list(p):
                    if c is spot[0]: p.remove(c)
        else: notes.append('No layer named Painting-goes-here, so the painting sits on top, where it was before.')
    for layer in spec.get('layers', []):
        if not any((e.get('id') or '') == layer for e in root.iter()): raise Problem(f'The layer {layer} is missing. The page needs it, so keep the layer names from the starter file.')
    if spec['key'] == 'mushroom-pink':   # The spots on the big mushrooms glow, wherever they are drawn.
        spots = next((e.get('id') for e in root.iter() if (e.get('id') or '').startswith('Spots')), None)
        if spots: info['spots'] = measure(root, spots, True)[:12]
        else: notes.append('No layer named Spots, so the spots on the big mushrooms will not glow.')
    return E.tostring(root, encoding='unicode'), info, notes

files, starters = json.loads((TOOLS / 'files.json').read_text()), json.loads((TOOLS / 'starters.json').read_text())
art, old, status = {}, json.loads((OUT / 'art.json').read_text()), {}
for name, spec in files.items():
    path, key = SRC / name, spec['key']
    if not path.exists(): continue
    raw = path.read_bytes(); sha = hashlib.sha256(raw).hexdigest(); status[name] = s = dict(sha=sha)
    if starters.get(name) == sha and spec['kind'] != 'portal':
        s.update(ok=True, note='This is the original placeholder, so the site is drawing its own again.'); continue
    try:
        text, info, notes = make(path, spec); s.update(ok=True, note=' '.join(notes))
        if info is None: (ROOT / f'img/portals/{key}.svg').write_text(text); continue
        (OUT / f'{key}.svg').write_text(text); art[key] = dict(v=hashlib.sha256(text.encode()).hexdigest()[:10], **info)
    except Exception as e:
        s.update(ok=False, note=str(e) if isinstance(e, Problem) else 'The site could not read this file. Ask Claude to look at it.')
        if not isinstance(e, Problem): print(name, repr(e))
        if key in old: art[key] = old[key]
for p in OUT.glob('*.svg'):
    if p.stem not in art: p.unlink()
(OUT / 'art.json').write_text(json.dumps(art, indent=1) + '\n')
(OUT / 'status.json').write_text(json.dumps(status, indent=1) + '\n')
print(json.dumps(status, indent=1))
