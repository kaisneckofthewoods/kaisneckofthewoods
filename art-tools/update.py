"""Checks the doorway drawings in art-src and makes the site's copies in img/portals. Run by .github/workflows/art.yml.
A file with a problem is left out: the site keeps the copy it had. art/status.json tells the helper on the artist's computer how each file went.
Art for the locked pages doesn't come through here: the helper encrypts it before it leaves the computer (see art/open.js).
A file with "layout" in files.json isn't shown: layout.py reads where its pieces are and writes that CSS file."""
import hashlib, json, pathlib, re, subprocess, sys, tempfile
import xml.etree.ElementTree as E
ROOT = pathlib.Path(__file__).resolve().parent.parent
TOOLS, SRC, OUT = ROOT / 'art-tools', ROOT / 'art-src', ROOT / 'art'
for p, u in (('', 'http://www.w3.org/2000/svg'), ('xlink', 'http://www.w3.org/1999/xlink'), ('serif', 'http://www.serif.com/')): E.register_namespace(p, u)
tag = lambda e: e.tag.split('}')[-1] if isinstance(e.tag, str) else ''
sys.path.insert(0, str(TOOLS)); import layout
Problem = layout.Problem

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

def make(path):
    """Returns the site's copy of a doorway, and a note for the artist."""
    root, note = load(path), ''
    if any(tag(e) == 'text' for e in root.iter()): note = 'It has text in it. Convert text to curves, or it may show in another font.'
    with tempfile.TemporaryDirectory() as d:
        out = pathlib.Path(d) / 'o.svg'; r = subprocess.run([sys.executable, '-I', TOOLS / 'normalize_portal.py', path, out], capture_output=True, text=True)
        if r.returncode:
            why = (r.stderr.strip().splitlines() or ['unknown'])[-1].replace('AssertionError: ', '')
            raise Problem(f'The doorway does not fit the page ({why}). Keep the 1040 x 1600 page and the layers ending in World, Frame, Spill and Floating.')
        return out.read_text(), note

status = {}
for name, spec in json.loads((TOOLS / 'files.json').read_text()).items():
    path = SRC / name
    if spec['kind'] != 'portal' or not path.exists(): continue
    status[name] = s = dict(sha=hashlib.sha256(path.read_bytes()).hexdigest())
    try:
        if 'layout' in spec:
            text, note = layout.css(load(path), json.loads((TOOLS / f"layout/{spec['key']}.json").read_text()), spec['key'] == 'phone')
            (ROOT / spec['layout']).write_text(text); s.update(ok=True, note=note); continue
        text, note = make(path); s.update(ok=True, note=note); (ROOT / f"img/portals/{spec['key']}.svg").write_text(text)
    except Exception as e:
        s.update(ok=False, note=str(e) if isinstance(e, Problem) else 'The site could not read this file. Ask Claude to look at it.')
        if not isinstance(e, Problem): print(name, repr(e))
(OUT / 'status.json').write_text(json.dumps(status, indent=1) + '\n')
print(json.dumps(status, indent=1))
