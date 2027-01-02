"""Turns the "Main page layout" export from Affinity into CSS that moves and resizes the main page's pieces to match.
Only positions and sizes are read, never the drawings: each piece is compared with where it sits in the file nobody had moved
anything in yet (layout/main.json), so a piece that wasn't touched stays exactly as page.css has it. Computers and phones each have
their own page in the file, their own export and their own CSS file (layout/main.json, layout/phone.json).
To remake main.json after the page or the Affinity file changes: measure the page, then layout.py --base main.json export.svg"""
import json, math, re, sys
import xml.etree.ElementTree as E
kind = lambda e: e.tag.split('}')[-1] if isinstance(e.tag, str) else ''
plain = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
class Problem(Exception): pass

def times(m, n): a, b, c, d, e, f = m; g, h, i, j, k, l = n; return a*g+c*h, b*g+d*h, a*i+c*j, b*i+d*j, a*k+c*l+e, b*k+d*l+f
def at(m, x, y): return m[0]*x+m[2]*y+m[4], m[1]*x+m[3]*y+m[5]
def matrix(t):
    m = (1, 0, 0, 1, 0, 0)
    for k, a in re.findall(r'(\w+)\(([^)]*)\)', t or ''):
        v = [float(x) for x in re.findall(r'-?\d*\.?\d+(?:e[-+]?\d+)?', a)]
        if k == 'matrix': n = v
        elif k == 'translate': n = (1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0)
        elif k == 'scale': n = (v[0], 0, 0, v[-1], 0, 0)
        elif k == 'rotate':
            c, s = math.cos(math.radians(v[0])), math.sin(math.radians(v[0])); x, y = v[1:] or (0, 0)
            n = (c, s, -s, c, x-c*x+s*y, y-s*x-c*y)
        else: raise Problem('This export has a slanted piece the site can\'t copy.')
        m = times(m, n)
    return m
def outline(d, m):
    """Points on a path, close enough together to give its true edges."""
    out = []; x = y = sx = sy = 0.
    for c, a in re.findall(r'([a-df-zA-DF-Z])([^a-df-zA-DF-Z]*)', d):
        n = [float(v) for v in re.findall(r'-?\d*\.?\d+(?:[eE][-+]?\d+)?', a)]; u = c.upper(); rel = c != u
        if u == 'Z': x, y = sx, sy; continue
        k = {'M': 2, 'L': 2, 'H': 1, 'V': 1, 'C': 6, 'Q': 4}.get(u)
        if not k: raise Problem('The site could not read the shapes in this export.')
        for i in range(0, len(n), k):
            v = n[i:i+k]
            if u in 'HV': p = [(v[0]+(x if rel else 0), y) if u == 'H' else (x, v[0]+(y if rel else 0))]
            else: p = [(v[j]+(x if rel else 0), v[j+1]+(y if rel else 0)) for j in range(0, k, 2)]
            q = [(x, y)]+p
            for s in range(1, 13) if k > 2 else ():
                t = s/12; r = q
                while len(r) > 1: r = [(g[0]+(h[0]-g[0])*t, g[1]+(h[1]-g[1])*t) for g, h in zip(r, r[1:])]
                out.append(at(m, *r[0]))
            x, y = p[-1]; out.append(at(m, x, y))
            if u == 'M' and not i: sx, sy = x, y
    return out

def read(root):
    """Every named piece in an export: its corner, its size and, for typed text, the words."""
    found, page = {}, None
    name = lambda e: next((v for a, v in e.attrib.items() if a.endswith('}id')), None) or e.get('id') or ''
    def points(e, m, door=False):
        t = kind(e); out = []
        if t in ('defs', 'clipPath', 'mask', 'metadata', 'linearGradient', 'radialGradient', 'style', 'title', 'desc'): return out
        m = times(m, matrix(e.get('transform'))); v = lambda a: float(re.match(r'[-\d.]+', e.get(a) or '0')[0])
        if door:   # A doorway is measured by its arch, not by what spills out of it.
            if name(e).endswith('Frame') and t == 'path': return outline(e.get('d'), m)
        elif t == 'path': return outline(e.get('d') or '', m)
        elif t in ('rect', 'image', 'use') and (e.get('width') or t != 'use'): return [at(m, v('x')+i*v('width'), v('y')+j*v('height')) for i in (0, 1) for j in (0, 1)]
        elif t in ('circle', 'ellipse'):
            a, b = (v('r'),)*2 if t == 'circle' else (v('rx'), v('ry'))
            return [at(m, v('cx')+a*math.cos(k*math.pi/32), v('cy')+b*math.sin(k*math.pi/32)) for k in range(64)]
        for c in e: out += points(c, m, door)
        return out
    def words(e, m):
        for c in [e]+list(e.iter()):
            if kind(c) != 'text': continue
            up = {k: p for p in e.iter() for k in p}; chain = [c]
            while chain[-1] is not e: chain.append(up[chain[-1]])
            for k in reversed(chain): m = times(m, matrix(k.get('transform')))
            spot = next((s for s in c.iter() if s.get('x')), c); get = lambda s, a: float(re.split(r'[\s,a-z]', s.get(a) or '0')[0] or 0)
            size = next((float(z[1]) for s in (spot, c, *chain, *c.iter()) for z in [re.search(r'font-size:\s*([\d.]+)', s.get('style') or '') or re.match(r'([\d.]+)', s.get('font-size') or '')] if z), None)
            if not size: raise Problem('The site could not read the size of some text.')
            x, y = at(m, get(spot, 'x'), get(spot, 'y'))
            if abs(m[1])+abs(m[2]) > .02*abs(m[0]): raise Problem(f'"{name(e)}" is turned. The site can only move and resize pieces.')
            return dict(x=x, y=y, w=size*abs(m[0]), h=size*abs(m[3]), text=' '.join(''.join(c.itertext()).split()))
    def walk(e, m):
        nonlocal page
        for c in e:
            key = plain(name(c)); here = PIECES.get(key); t = kind(c)
            if t in ('defs', 'clipPath', 'mask', 'metadata'): continue
            if key == 'pagesizekeep' and t == 'rect': p = points(c, m); page = (min(a for a, _ in p), min(b for _, b in p), max(a for a, _ in p))
            if here and here not in found:
                one = words(c, m) if here != 'Music button' else None
                if not one:
                    p = 'portal' in SITE[here]['css'] and ' span' not in SITE[here]['css'] and points(c, m, True) or points(c, m)
                    if not p: continue
                    x, y = min(a for a, _ in p), min(b for _, b in p); one = dict(x=x, y=y, w=max(a for a, _ in p)-x, h=max(b for _, b in p)-y)
                found[here] = one
                continue
            walk(c, times(m, matrix(c.get('transform'))))
    SITE = read.site; PIECES = {plain(n): n for n in SITE}
    walk(root, (1, 0, 0, 1, 0, 0))
    if not page: raise Problem('The layer "Page size (keep)" is missing, so the site can\'t tell where things are.')
    k = read.wide/(page[2]-page[0])
    return {n: {**p, 'x': (p['x']-page[0])*k, 'y': (p['y']-page[1])*k, 'w': p['w']*k, 'h': p['h']*k} for n, p in found.items()}

# The window each page was measured in, how much page.css shrinks the page there, and how close to the edges pieces may go, are in css().
# How much page.css shrinks the page in taller and shorter windows.
STEPS = [(1, '(min-height:1080.02px)'), (.9, '(min-height:965.02px) and (max-height:1080px)'), (.8, '(min-height:855.02px) and (max-height:965px)'),
         (.75, '(min-height:800.02px) and (max-height:855px)'), (.68, '(min-height:690.02px) and (max-height:800px)'), (.6, '(max-height:690px)')]

# Phones show one arrangement, made for 440 x 772, and shrink or grow all of it together (--fit comes from page.js).
# These sizes are what page.css works out to on that screen.
PHONE = '''.lp.home{--v:772px}
.lp-music~.lp.home .lp-in{width:440px;max-width:none;padding-top:74px;zoom:var(--fit,1)}
.lp.home.script h1{font-size:54px}
.lp.home.bio-font .lp-bio{font-size:21.56px}
.lp.home.bio-font .lp-doors span{font-size:19px;margin-top:40.8px}
.lp.home .lp-art{max-height:304.3px}
.tiny .lp.home .lp-whose{margin:.32em 0 .24em}
.tiny .lp.home .lp-art{width:100%}
.tiny .lp.home .lp-about{font-size:15px}
'''

def css(root, site, phone=False):
    """Returns the CSS for an export and a note about it, or stops with a Problem if the new layout wouldn't work."""
    WIDE, HIGH, ZOOM, EDGE, LOW = (440, 772, 1, 4, 782) if phone else (1540, 740, .68, 24, 754)   # LOW: the Share button starts just below
    read.site, read.wide = site, WIDE; new = read(root); move, box, notes, changed = {}, {}, [], []
    for n, s in site.items():
        was, now = s['file'], new.get(n); move[n] = (1, 0, 0); box[n] = s['box']
        if not now: notes.append(f'"{n}" is hidden, renamed or deleted in the file, so it stays where it was.'); continue
        if was.get('text') != now.get('text'): notes.append(f'The words in "{n}" changed. Only moves and sizes come through, so ask Claude to change words.'); continue
        k = now['w']/was['w']
        if abs(now['h']/was['h']/k-1) > .04: notes.append(f'"{n}" was stretched, turned or redrawn, so it stays where it was.'); continue
        if abs(k-1) < .004: k = 1
        x, y = now['x']-k*was['x'], now['y']-k*was['y']
        if k == 1 and abs(x) < .4 and abs(y) < .4: continue
        if not .5 <= k <= 2.5: raise Problem(f'"{n}" is {"too small to read or tap" if k < 1 else "more than two and a half times its size"}.')
        move[n] = (k, x, y); b = s['box']; box[n] = [k*b[0]+x, k*b[1]+y, k*b[2], k*b[3]]; changed.append(n)
    for n in changed:
        x, y, w, h = box[n]; edge = min(12, EDGE) if n == 'Music button' else EDGE
        if x < edge or x+w > WIDE-edge or y < 4 or y+h > LOW: raise Problem(f'"{n}" is off the page or too close to its edge.')
    def over(a, b): return max(0, min(a[0]+a[2], b[0]+b[2])-max(a[0], b[0]))*max(0, min(a[1]+a[3], b[1]+b[3])-max(a[1], b[1]))/min(a[2]*a[3], b[2]*b[3])
    for n in changed:
        for o in site:
            if o == n or site[n].get('in') == o or site[o].get('in') == n: continue
            if over(box[n], box[o]) > over(site[n]['box'], site[o]['box'])+.15: raise Problem(f'"{n}" is on top of "{o}".')
    f = lambda v: re.sub(r'\.?0+$', '', f'{v:.3f}') if abs(v) >= .0005 else '0'
    rules, top = [], 'Music button'
    for n, s in site.items():
        if n == top: continue
        k, x, y = move[n]; pk, px, py = move.get(s.get('in'), (1, 0, 0))
        k, x, y = k/pk, (x-px)/pk, (y-py)/pk; ox, oy = s['at']
        x, y = (k*ox+x-ox)/ZOOM, (k*oy+y-oy)/ZOOM
        if k == 1 and abs(x) < .01 and abs(y) < .01: continue
        # The doorway names already use "translate" for their step down on hover.
        how = f'transform:translate({f(x)}px,{f(y)}px) scale({f(k)})' if s['css'].endswith(' span') else f'translate:{f(x)}px {f(y)}px;scale:{f(k)}'
        rules.append(f'.home {s["css"]}{{transform-origin:0 0;{how}}}')
    out = ''
    half = max(max(WIDE/2-b[0], b[0]+b[2]-WIDE/2) for n, b in box.items() if n != top)
    wide = lambda z: max(820, math.ceil(2*half*z/ZOOM+20))
    if rules and phone: out += '@media (max-width:599px){\n'+PHONE+'\n'.join(rules)+'\n}\n'
    elif rules: out += '@media '+','.join(f'(min-width:{wide(z)}px) and {h}' for z, h in STEPS)+'{\n'+'\n'.join(rules)+'\n}\n'
    if top in changed:
        # This button keeps its distance from the sides of the window it is nearest to, or from the middle.
        x, y, w, h = box[top]; k = move[top][0]; mid = x+w/2-WIDE/2; W, H = site[top]['box'][2:]
        side = f'right:{f(WIDE-x-w)}px;transform-origin:100%' if mid > WIDE/6 else f'right:auto;left:{f(x)}px;transform-origin:0' if mid < -WIDE/6 else f'right:auto;left:calc(50% + {f(mid-W/2)}px);transform-origin:50%'
        tall, up = (f'top:auto;bottom:{f(HIGH-y-h)}px', ' 100%') if y+h/2 > HIGH/2 else (f'top:{f(y)}px', ' 0')
        reach = WIDE/2-abs(mid)+w/2 if abs(mid) > WIDE/6 else 0
        if phone: out += f'@media (max-width:599px){{.lp-music:has(~.home){{zoom:var(--fit,1);{side}{up};{tall};scale:{f(k)}}}}}\n'
        need = 1100 if y < 60 else WIDE-60   # lower down it could meet the page in narrower windows
        if not phone: out += f'@media (min-width:{max(need, math.ceil(2*reach))}px){{.lp-music:has(~.home){{{side}{up};{tall};scale:{f(k)}}}}}\n'
    notes.insert(0, 'Moved or resized: '+', '.join(changed)+'.' if changed else 'Everything is in its original place.')
    return f'/* Made by art-tools/layout.py from the "Main page {"phone " if phone else ""}layout" export. Don\'t edit by hand. */\n'+out, ' '.join(notes)

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--base']; phone = 'phone' in args[0]; site = json.load(open(args[0])); root = E.parse(args[1]).getroot()
    if '--base' in sys.argv:
        read.site, read.wide = site, 440 if phone else 1540; new = read(root)
        missing = [n for n in site if n not in new]; assert not missing, missing
        for n in site: site[n]['file'] = {k: round(v, 3) if k != 'text' else v for k, v in new[n].items()}
        json.dump(site, open(args[0], 'w'), indent=1); print(len(site), 'pieces')
    else: print(*css(root, site, phone), sep='\n')
