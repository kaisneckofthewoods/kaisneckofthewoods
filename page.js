// Draws the links page from the settings in config.js. Used by index.html and edit.html.
// GitHub Pages serves mossy-den.html at /mossy-den too, so show the short address.
if (/^http/.test(location.protocol) && /\.html$/.test(location.pathname)) {
  history.replaceState(null, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash);
}

// The main page's arrangement comes from Affinity (art-tools/layout.py). The newest export shows at the address ending in /?try; visitors see layout.css.
if (/[?&]try\b/.test(location.search)) for (const k of ['layout', 'layout-phone']) document.getElementById(k)?.setAttribute('href', `${k}-try.css?${Date.now()}`);

window.LinkPage = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const hex = (c, d) => /^#[0-9a-f]{6}$/i.test(c) ? c : d;

  const FONTS = ['Lato', 'Outfit', 'Fredoka', 'Figtree', 'Space Grotesk', 'Fraunces', 'Playfair Display'];
  const NAME_FONTS = ['Pinyon Script', ...FONTS];
  const BIO_FONTS = ['Cormorant Garamond'];
  const WEIGHTS = { 'Pinyon Script': '', 'Cormorant Garamond': ':ital,wght@1,500;1,700', Lato: ':wght@400;700' };
  const SHAPES = { round: '18px', pill: '42px', square: '0px' };
  const OWN = {
    mail: 'M2 5h20v14H2zm2 3.2V17h16V8.200l-8 5.300zM5.200 7l6.800 4.500L18.800 7z',
    phone: 'M6.600 2 10 7.5 7.800 9.800a13 13 0 0 0 6.400 6.400l2.300-2.200L22 17.400 19.5 22C10 22 2 14 2 4.5z',
    link: 'M14 3h7v7h-2V6.400l-8.300 8.300-1.400-1.400L17.600 5H14zM4 5h6v2H5v12h12v-5h2v7H3V5z'
  };
  const HOSTS = { 'twitter.com': 'x', 'x.com': 'x', 'youtu.be': 'youtube', 'fb.com': 'facebook', 'wa.me': 'whatsapp', 'discord.gg': 'discord', 'bsky.app': 'bluesky', 'pin.it': 'pinterest', 'threads.net': 'threads', 'twitch.tv': 'twitch' };

  // Turns what someone typed into a safe address, or '' if it isn't one.
  function url(raw) {
    let s = String(raw ?? '').trim();
    if (!s) return '';
    if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(s)) s = 'mailto:' + s;
    else if (/^\+?[\d\s().-]{7,}$/.test(s)) s = 'tel:' + s.replace(/[^\d+]/g, '');
    else if (!/^(https?:|mailto:|tel:|sms:)/i.test(s)) s = 'https://' + s;
    try {
      const u = new URL(s);
      if (/^https?:$/.test(u.protocol) && !u.hostname.includes('.')) return '';
      return u.href;
    } catch { return ''; }
  }
  function kind(href) {
    if (href.startsWith('mailto:')) return 'mail';
    if (/^(tel|sms):/.test(href)) return 'phone';
    try {
      const h = new URL(href).hostname.replace(/^www\./, '');
      for (const k in HOSTS) if (h === k || h.endsWith('.' + k)) return HOSTS[k];
      const base = h.split('.').slice(-2)[0];
      if (base.length > 1 && Object.hasOwn(window.ICONS, base)) return base;
    } catch {}
    return 'link';
  }
  const icon = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${OWN[k] || window.ICONS[k]}"/></svg>`;

  // Black or white, whichever is easier to read on the given colour.
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  function lum(c) {
    const [r, g, b] = rgb(c).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  }
  const on = c => lum(c) > .19 ? '#10151c' : '#ffffff';
  const contrast = (a, b) => { const [l, m] = [lum(a), lum(b)]; return (Math.max(l, m) + .05) / (Math.min(l, m) + .05); };
  // The chosen text colour, unless it would be hard to read on the given colour.
  const inkOn = (text, c) => text && contrast(text, c) >= 4.5 ? text : on(c);
  // The same colour, moved towards black or white only as far as it takes to read on the background.
  function readable(c, bg) {
    const to = rgb(on(bg)), from = rgb(c), b = lum(bg);
    for (let t = 0; t <= 1; t += .05) {
      const m = '#' + from.map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, '0')).join(''), l = lum(m);
      if ((Math.max(l, b) + .05) / (Math.min(l, b) + .05) >= 5) return m;
    }
    return on(bg);
  }

  const mix = p => `fill="color-mix(in oklab,var(--land) ${p}%,var(--bg))"`;
  const pine = (x, y, h) => `<path d="M${x} ${y - h}l${h * .2} ${h * .42}h${-h * .09}l${h * .17} ${h * .36}h${-h * .23}v${h * .22}h${-h * .1}v${-h * .22}h${-h * .23}l${h * .17} ${-h * .36}h${-h * .09}z"/>`;
  // Each scene is [behind, land, in front]. The land repeats, mirrored, to fill any screen width.
  // Each line of land is one layer, drawn across every repeat before the next, so no joins show.
  const spread = ([back, land = '', front = '']) => back + land.split('\n').map(layer => [-2, -1, 1, 2, 0].map(i => `<g transform="${i % 2 ? `translate(${(i + 1) * 1440 + 1.5} 0) scale(-1.002 1)` : `translate(${i * 1440 - 1.5} 0) scale(1.002 1)`}">${layer}</g>`).join('')).join('') + front;
  const SCENES = {
    none: () => [],
    woods: () => {
      const row = (n, y, h, s) => Array.from({ length: n }, (_, i) => pine((i + .5) * 1440 / n + (i * 37 % 23) - 11, y + (i * 53 % 19), h + (i * 61 + s) % 80)).join('');
      return ['', `<g ${mix(28)}>${row(17, 360, 210, 5)}<path d="M0 330H1440V500H0z"/></g>
      <g ${mix(52)}>${row(13, 420, 190, 31)}<path d="M0 390H1440V500H0z"/></g>
      <g ${mix(76)}>${row(9, 460, 170, 17)}<path d="M0 436H1440V500H0z"/></g>
      <path fill="var(--land)" d="M0 462C260 440 520 446 760 456S1230 440 1440 452V500H0z"/>`];
    },
    paint: () => ['', `<path fill="none" stroke-width="86" ${mix(40).replace('fill', 'stroke')} d="M0 220C240 220 420 150 640 240S1200 210 1440 210"/>
      <path fill="none" stroke-width="96" ${mix(80).replace('fill', 'stroke')} d="M0 320C260 320 470 390 720 350S1180 310 1440 310"/>
      <path fill="none" stroke-width="30" stroke="var(--accent)" d="M0 380C240 380 500 440 760 396S1220 372 1440 372"/>
      <path fill="none" stroke-width="7" stroke="var(--accent)" d="M0 410C240 410 500 470 760 426S1220 402 1440 402"/>
      <path fill="var(--land)" d="M0 428C240 428 500 480 760 444S1220 420 1440 420V500H0z"/>`],
    moss: () => {
      const cap = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path ${mix(60)} d="M-13 0C-9-30-9-60-12-86H12C9-60 9-30 13 0z"/><path fill="var(--accent)" d="M-62-78C-58-134-26-156 0-156S58-134 62-78C40-68-40-68-62-78z"/><g fill="var(--bg)" fill-opacity=".55"><circle cx="-26" cy="-108" r="9"/><circle cx="8" cy="-130" r="7"/><circle cx="30" cy="-100" r="10"/></g></g>`;
      return ['', `<path ${mix(38)} d="M0 300C130 210 270 210 390 290S640 340 780 260 1060 190 1200 270 1380 320 1440 290V500H0z"/>
      <path ${mix(68)} d="M0 370C150 300 300 330 440 380S720 400 860 350 1180 310 1440 370V500H0z"/>
      ${cap(250, 452, 1)}${cap(338, 462, .62)}${cap(1010, 450, .86)}${cap(1090, 462, 1.15)}${cap(1190, 460, .6)}
      <path fill="var(--land)" d="M0 448C180 420 400 420 620 446S1140 430 1440 448V500H0z"/>`];
    },
    music: () => {
      const bars = (n, w, h, s, p) => Array.from({ length: n }, (_, i) => { const x = (i + .5) * 1440 / n, t = h * (.35 + .65 * Math.abs(Math.sin(i * p + s) * Math.cos(i * .31 + s))); return `<rect x="${(x - w / 2).toFixed(1)}" y="${(470 - t).toFixed(1)}" width="${w}" height="${(t + 30).toFixed(1)}" rx="${w / 2}"/>`; }).join('');
      return ['', `<g ${mix(55)}>${bars(24, 40, 380, 1, .9)}</g>
      <g fill="var(--accent)">${bars(36, 16, 250, 2, .7)}</g>
      <path fill="var(--land)" d="M0 446C260 424 520 430 760 442S1230 424 1440 436V500H0z"/>`];
    },
    hills: () => [`<circle cx="850" cy="130" r="72" fill="var(--accent)"/>`, `<path ${mix(22)} d="M0 300 190 150 300 215 470 70 640 230 730 175 905 300 1080 120 1250 245 1440 130V500H0z"/>
      <path fill="#fff" fill-opacity=".75" d="M470 70 566 160 520 150 484 176 452 140 405 126zM1080 120 1152 173 1108 170 1076 192 1010 192z"/>
      <path ${mix(48)} d="M0 320C180 230 330 250 520 310S880 370 1040 290 1330 220 1440 270V500H0z"/>
      <path ${mix(74)} d="M0 400C220 300 420 330 640 385S1090 410 1440 320V500H0z"/>
      <g ${mix(88)}>${[[60, 390, 96], [118, 372, 74], [470, 372, 70], [520, 388, 104], [580, 390, 78], [905, 410, 82], [960, 412, 112], [1210, 384, 90], [1270, 372, 120], [1335, 362, 84]].map(t => pine(...t)).join('')}</g>
      <path fill="var(--land)" d="M0 440C260 370 520 440 760 440S1230 380 1440 420V500H0z"/>`],
    sea: () => [`<circle cx="780" cy="230" r="120" fill="var(--accent)"/>`, `<path ${mix(24)} d="M0 232C90 190 200 176 300 200S430 232 480 232zM1040 232C1120 160 1240 150 1330 190S1420 226 1440 232z"/>
      <path ${mix(55)} d="M0 230H1440V500H0z"/>
      <path ${mix(78)} d="M0 360C120 330 240 330 360 356S600 384 720 356 960 330 1080 356 1320 384 1440 350V500H0z"/>
      <path fill="var(--land)" d="M0 432C120 456 240 456 360 430S600 404 720 430 960 456 1080 430 1320 404 1440 436V500H0z"/>`,
      `<g fill="var(--accent)" fill-opacity=".8"><rect x="680" y="248" width="200" height="9" rx="4"/><rect x="715" y="272" width="150" height="8" rx="4"/><rect x="700" y="296" width="110" height="8" rx="4"/><rect x="765" y="318" width="70" height="7" rx="3"/></g>
      <path fill="#fff" d="M566 168V268H506C520 230 540 196 566 168z"/><path fill="#fff" fill-opacity=".7" d="M574 186C596 212 608 240 612 268H574z"/><path fill="var(--land)" d="M494 276H628C618 296 604 304 588 304H532C514 304 502 294 494 276z"/>`],
    city: () => {
      const row = (list, base) => list.map(([x, w, h]) => `<rect x="${x}" y="${base - h}" width="${w}" height="${h + 60}"/>`).join('');
      const near = [[0, 120, 190], [130, 90, 260], [232, 130, 150], [374, 84, 230], [470, 110, 170], [592, 76, 290], [680, 130, 200], [822, 90, 250], [924, 130, 160], [1066, 86, 280], [1164, 120, 190], [1296, 144, 240]];
      let lit = '';
      near.forEach(([x, w, h], n) => { for (let i = 0; i < Math.floor((w - 14) / 22); i++) for (let j = 0; j < Math.floor((h - 60) / 28); j++) if ((i * 7 + j * 5 + n * 3) % 4 < 1) lit += `<rect x="${x + 14 + i * 22}" y="${460 - h + 18 + j * 28}" width="10" height="14"/>`; });
      return [`<circle cx="880" cy="90" r="54" fill="var(--accent)"/>`, `<g ${mix(38)}>${row([[40, 110, 300], [190, 80, 360], [310, 120, 280], [450, 70, 390], [540, 120, 310], [740, 80, 350], [860, 130, 270], [1010, 90, 370], [1130, 100, 300], [1250, 80, 380], [1350, 90, 310]], 440)}</g>
      <g fill="var(--land)">${row(near, 460)}<path d="M627 170h6v-52h-6zM1106 180h6v-46h-6z"/></g><g fill="var(--accent)">${lit}</g><path fill="var(--land)" d="M0 455H1440V500H0z"/>`];
    }
  };

  // Portal drawings come straight from the SVG files in img/portals, as exported from Affinity.
  // Each is on a 1040 x 1600 canvas: the arch is 800 wide, from x 120, with its step at y 1400.
  // Layer names matter: "...Spill" is what pours out of the doorway, "...Floating" are the bits that drift,
  // and "...World" and "...Frame" are the arch, which phones stretch taller.
  const phone = matchMedia('(max-width:599px)'), art = {};
  // Returns a function that makes the arch taller by t (the doorway is 200 wide and 339 tall), or null if the file can't stretch.
  function stretcher(svg) {
    const part = n => svg.querySelector(`[id$="${n}"]`);
    const clip = svg.querySelector('[id$="World"] clipPath path'), frame = part('Frame'), sky = svg.querySelector('[id$="World"] rect');
    const plain = p => p?.getAttribute('d') && !/[^MLCZ\d\s,.e-]/.test(p.getAttribute('d'));
    if (!plain(clip) || !plain(frame) || !sky) return null;
    const paths = [clip, frame].map(p => [p, p.getAttribute('d')]), y0 = +sky.getAttribute('y'), h0 = +sky.getAttribute('height');
    return t => {
      for (const [p, d] of paths) p.setAttribute('d', d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (m, x, y) => +y < 300 ? `${x},${y - t}` : m));
      sky.setAttribute('y', y0 - t);
      sky.setAttribute('height', h0 + t);
      svg.setAttribute('viewBox', `0 ${-4 * t} 1040 ${1600 + 4 * t}`);
      svg.style.bottom = `${-5000 / (339 + t)}%`;
    };
  }
  // On phones the doorways take whatever height is left on the screen, and each drawing follows its doorway.
  const sizes = new ResizeObserver(list => list.forEach(({ target }) => target.fit?.()));
  const wrap = (el, cls) => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', cls); el.replaceWith(g); g.append(el); return g; };
  // A soft light on each mushroom's spots, slowly breathing. Spots are the pale gold shapes that are slightly
  // see-through, which tells them apart from the moon and the sparkles. Each mushroom keeps its own time.
  const NS = 'http://www.w3.org/2000/svg';
  function glow(svg, key) {
    const shrooms = new Map();
    for (const s of svg.querySelectorAll('circle, ellipse, path')) {
      const o = +s.style.fillOpacity, [r, g, b] = (s.style.fill.match(/\d+/g) || []).map(Number);
      if (!(o > .5 && o < 1 && r > 215 && g > 185 && r - b > 30)) continue;
      let top = s;
      while (top.parentNode !== svg && ![...top.parentNode.children].some(c => c !== s && c.tagName === 'path')) top = top.parentNode;
      shrooms.set(top, [...(shrooms.get(top) || []), s]);
    }
    if (!shrooms.size) return;
    svg.insertAdjacentHTML('afterbegin', `<defs><radialGradient id="${key}-glow"><stop stop-color="#fff3d6"/><stop offset=".38" stop-color="#ffe3b0" stop-opacity=".6"/><stop offset="1" stop-color="#ffb0dc" stop-opacity="0"/></radialGradient></defs>`);
    let n = 0;
    for (const [top, spots] of shrooms) {
      const g = document.createElementNS(NS, 'g'), home = top.parentNode.getScreenCTM().inverse();
      g.setAttribute('class', 'spot-glow');
      g.style.animationDuration = `${5 + n * 7 % 5 * .5}s`;
      g.style.animationDelay = `${-(n++ * 2.3 % 10)}s`;
      for (const s of spots) {
        const b = s.getBBox(), m = home.multiply(s.getScreenCTM()), e = document.createElementNS(NS, 'ellipse');
        const at = { cx: b.x + b.width / 2, cy: b.y + b.height / 2, rx: b.width * 1.3, ry: b.height * 1.3, fill: `url(#${key}-glow)`, transform: `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f]})` };
        for (const k in at) e.setAttribute(k, at[k]);
        g.append(e);
      }
      top.after(g);
    }
  }
  // The small loose pieces inside each doorway drift all the time, not only the ones that spill out. They are found by
  // how they are drawn, so new exports need no special layer: small solid gold shapes that share a group only with
  // other gold shapes (sparkles and music notes).
  function float(svg) {
    const world = svg.querySelector('[id$="World"]'), all = svg.getScreenCTM().inverse();
    const gold = s => { const [r, g, b] = (s.style.fill.match(/\d+/g) || []).map(Number); return r > 215 && g > 185 && r - b > 30 && +(s.style.fillOpacity || 1) === 1; };
    const found = [...world?.querySelectorAll('circle, ellipse, path') || []].filter(s => {
      const b = s.getBoundingClientRect();
      return !s.closest('clipPath') && gold(s) && b.width * all.a < 90 && b.height * all.d < 130 && [...s.parentNode.children].every(c => c.tagName === 'g' || gold(c));
    });
    found.forEach((el, i) => {
      while (el.parentNode !== world && el.parentNode.children.length === 1 && !el.parentNode.hasAttribute('clip-path')) el = el.parentNode;
      // Pieces can sit in groups of any scale, so this makes them all drift as far as the ones that spill out.
      const m = el.parentNode.getScreenCTM(), far = 4 / all.a / Math.hypot(m.c, m.d);
      wrap(el, `drift d${i % 4}`).style.setProperty('--far', far.toFixed(3));
    });
  }
  // Marks the bristles of every paintbrush, so music.js can flick paint off them: a small group with a solid gold band and a see-through white shine.
  function brushes(svg) {
    const tint = s => (s.style.fill.match(/\d+/g) || []).map(Number), clear = s => +(s.style.fillOpacity || 1) < 1;
    for (const g of svg.querySelectorAll('g')) {
      const kin = [...g.children].filter(c => c.tagName !== 'g');
      if (kin.length < 4 || kin.length > 8 || !kin.some(c => clear(c) && Math.min(...tint(c)) > 240) || !kin.some(c => { const [r, , b] = tint(c); return !clear(c) && r > 215 && r - b > 30; })) continue;
      const top = c => c.getBoundingClientRect().top;
      kin.filter(c => !clear(c)).reduce((a, c) => top(c) < top(a) ? c : a).classList.add('bristles');
    }
  }
  // Sylvan Studio's sound bars, which music.js moves to the notes being played: tall narrow shapes in groups of their own kind.
  function soundBars(svg) {
    const all = svg.getScreenCTM().inverse();
    const tall = s => { const b = s.getBoundingClientRect(), w = b.width * all.a, h = b.height * all.d; return /^(path|rect)$/.test(s.tagName) && s.style.fill !== 'none' && w > 25 && w < 70 && h > 150 && h > 3 * w; };
    const found = [...svg.querySelectorAll('path, rect')].filter(s => !s.closest('clipPath') && s.parentNode.children.length > 1 && [...s.parentNode.children].every(tall));
    const door = svg.parentNode.getBoundingClientRect();
    for (const el of found) { const b = el.getBoundingClientRect(); wrap(el, 'sound-bar').dataset.x = ((b.left + b.width / 2 - door.left) / door.width).toFixed(3); }
  }
  async function portal(box) {
    const src = box.dataset.art, key = src.replace(/\W+/g, '-');
    try {
      const text = await (art[src] ??= fetch(src).then(r => r.ok ? r.text() : Promise.reject(r.status)));
      // The three files reuse the same ids for colours and masks, so each gets its own prefix.
      const own = text.replace(/\bid="/g, `id="${key}-`).replace(/url\(#/g, `url(#${key}-`).replace(/href="#/g, `href="#${key}-`);
      const svg = document.importNode(new DOMParser().parseFromString(own, 'image/svg+xml').querySelector('svg'), true);
      svg.removeAttribute('width'); svg.removeAttribute('height');
      // Round off the arch's bottom left corner like the right one.
      svg.querySelectorAll('[id$="Frame"], [id$="World"] clipPath path').forEach(p => p.setAttribute('d', (p.getAttribute('d') || '').replace(/^M0,500L/, 'M0,494L').replace(/L0,500Z$/, 'Z')));
      const stretch = stretcher(svg);
      box.classList.toggle('fixed', !stretch);
      box.fit = stretch && (() => stretch(phone.matches && box.clientWidth ? Math.max(0, box.clientHeight / box.clientWidth * 200 - 339) : 0));
      box.fit?.();
      sizes.observe(box);
      const spill = svg.querySelector('[id$="Spill"]');
      [...svg.querySelectorAll('[id$="Floating"] > *')].forEach((el, i) => wrap(el, `drift d${i % 4}`));
      box.replaceChildren(svg);
      try { float(svg); } catch {}
      if (/easel/.test(src)) try { brushes(svg); } catch {}
      if (/sylvan/.test(src)) try { soundBars(svg); } catch {}
      // Last, because computers squash the spill while it is hidden, which would spoil the measuring above.
      if (spill) wrap(spill, 'lp-spill');
      if (/mossy/.test(src)) try { glow(svg, key); } catch {}
    } catch { delete art[src]; }
  }
  phone.addEventListener('change', () => document.querySelectorAll('[data-art]').forEach(box => box.fit?.()));
  // The part of the screen you can see between the browser's bars, for browsers that count the space behind them.
  let seenWidth = 0;
  const see = () => {
    if (innerWidth === seenWidth) return;
    seenWidth = innerWidth;
    const root = document.documentElement;
    root.style.setProperty('--seen', innerHeight + 'px');
    root.style.setProperty('--fit', Math.min(innerWidth / 440, innerHeight / 772).toFixed(4));   // for a phone layout from Affinity
    root.classList.toggle('tiny', innerHeight <= 620);
  };
  see();
  addEventListener('resize', see);

  const loaded = new Set();
  function font(f) {
    if (loaded.has(f)) return;
    loaded.add(f);
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}${WEIGHTS[f] ?? ':wght@400;600;700'}&display=swap`;
    document.head.append(l);
  }

  // pages is everything in config.js; key says which page to draw. "index" shows a doorway to each other page.
  const isImage = p => /^(data:image\/|https?:\/\/|[\w./-]+$)/.test(p || '');
  function render(el, pages, key) {
    const c = pages[key], home = key === 'index';
    const k = c.look || {}, f = FONTS.includes(k.font) ? k.font : FONTS[0];
    const nf = NAME_FONTS.includes(k.nameFont) ? k.nameFont : f, script = nf === 'Pinyon Script';
    const bf = BIO_FONTS.includes(k.bioFont) ? k.bioFont : '', text = hex(k.text, '');
    font(f); font(nf); if (bf) font(bf);
    const bg = hex(k.bg, '#7cc8ee'), land = hex(k.land, '#0f5a43'), button = hex(k.button, '#ffffff'), accent = hex(k.accent, '#ffe45c');
    const scene = Object.hasOwn(SCENES, k.scene) ? k.scene : 'none';
    const ground = scene === 'none' ? bg : land;
    const vars = { bg, land, button, accent, ground, ink: inkOn(text, bg), title: readable(accent, bg), 'name-font': `"${nf}"`, 'on-button': inkOn(text, button), 'on-accent': on(accent), 'on-ground': inkOn(text, ground), r: SHAPES[k.shape] || SHAPES.round, font: `"${f}"`, 'bio-font': `"${bf || f}"` };
    el.className = `lp${home ? ' home' : ''}${script ? ' script' : ''}${bf ? ' bio-font' : ''}`;
    for (const v in vars) el.style.setProperty('--' + v, vars[v]);
    const initials = String(c.name || '').trim().split(/\s+/).slice(0, script ? 1 : 2).map(w => [...w][0] || '').join('').toUpperCase();
    const photo = isImage(c.photo) ? `<img class="lp-photo" src="${esc(c.photo)}" alt="">` : `<div class="lp-photo" aria-hidden="true">${esc(initials)}</div>`;
    const go = h => `href="${esc(h)}"${/^http/.test(h) ? ' target="_blank" rel="noopener"' : ''}`;
    const socials = (c.socials || []).map(url).filter(Boolean).map(h => {
      const n = kind(h), label = n === 'link' ? new URL(h).hostname : n === 'mail' ? 'Email' : n[0].toUpperCase() + n.slice(1);
      return `<a ${go(h)} aria-label="${esc(label)}" title="${esc(label)}">${icon(n)}</a>`;
    }).join('');
    const links = (c.links || []).filter(l => l.on !== false && l.title && url(l.url)).map(l => {
      const h = url(l.url);
      return `<li><a class="${l.highlight ? 'hot' : ''}" ${go(h)}><span>${esc(l.title)}${l.note ? `<small>${esc(l.note)}</small>` : ''}</span>${icon(kind(h))}</a></li>`;
    }).join('');
    const doors = !home ? '' : Object.keys(pages).filter(p => p !== 'index').map(p => {
      const d = pages[p], q = d.look || {}, b = hex(q.bg, '#222222'), t = hex(q.land, '#444444'), a = hex(q.accent, '#cccccc');
      if (isImage(d.portal)) return `<li><a class="portal" href="${esc(p)}" data-page="${esc(p)}" style="--d1:${t};--d2:${b};--d3:${a};--d5:${inkOn(hex(q.text, ''), hex(k.bg, '#222222'))};--d6:${readable(a, b)}"><i class="lp-art" data-art="${esc(d.portal)}" aria-hidden="true"></i><span>${esc(d.name)}</span></a></li>`;
      return `<li><a href="${esc(p)}" data-page="${esc(p)}" style="--d1:${t};--d2:${b};--d3:${a};--d4:${readable(a, t)};--d5:${inkOn(hex(q.text, ''), b)}">${isImage(d.photo) ? `<img src="${esc(d.photo)}" alt="">` : `<b aria-hidden="true">${esc([...String(d.name || '')][0])}</b>`}<span>${esc(d.name)}</span></a></li>`;
    }).join('');
    const back = home ? '' : `<a class="lp-back" href="./" data-page="index"><span aria-hidden="true">←</span> ${esc(pages.index.name)}</a>`;
    el.innerHTML = `${isImage(c.backdrop) ? `<div class="lp-backdrop" style="background-image:url('${esc(c.backdrop)}')"></div>` : scene === 'none' ? '' : `<svg class="lp-scene" viewBox="0 0 1440 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${spread(SCENES[scene]())}</svg>`}
      ${home && c.blog ? `<a class="lp-blog" href="blog"><svg viewBox="2130 1010 620 950" aria-hidden="true"><path d="M2157,1445C2168,1255 2267,1201 2337,1106C2365,1068 2416,1063 2394,1026C2469,1117 2369,1149 2382,1190C2383,1192 2389,1192 2393,1189C2402,1183 2405,1164 2405,1161C2430,1211 2402,1279 2441,1327C2445,1312 2444,1313 2442,1297C2482,1372 2475,1438 2545,1467C2542,1449 2541,1449 2538,1441C2588,1490 2570,1502 2607,1562C2610,1551 2610,1552 2610,1540C2623,1555 2740,1720 2590,1850C2500,1925 2400,1950 2326,1900C2230,1800 2160,1650 2157,1445Z"/></svg>${esc(c.blog)}</a>` : ''}
      <div class="lp-in">${back}<header class="lp-who"><span class="lp-halo">${photo}</span><h1>${home ? esc(c.name).replace(/^(\S+?&#39;s) /, '<span class="lp-whose">$1</span> ') : esc(c.name)}</h1>${c.bio ? `<p class="lp-bio">${esc(c.bio)}</p>` : ''}${c.about ? `<p class="lp-about">${esc(c.about)}</p>` : ''}${socials ? `<nav class="lp-social" aria-label="Social profiles">${socials}</nav>` : ''}</header>
      ${doors ? `<ul class="lp-doors">${doors}</ul>` : ''}${links ? `<ul class="lp-links">${links}</ul>` : ''}${c.tagline ? `<p class="lp-tag">${esc(c.tagline)}</p>` : ''}<footer class="lp-foot"><button type="button">Share this page</button></footer></div>`;
    el.querySelectorAll('[data-art]').forEach(portal);
    const b = el.querySelector('.lp-foot button');
    b.onclick = async () => {
      try {
        if (navigator.share) return await navigator.share({ title: c.name, url: location.href });
        await navigator.clipboard.writeText(location.href);
        b.textContent = 'Link copied';
      } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Copy the address from your browser'; }
      setTimeout(() => b.textContent = 'Share this page', 2500);
    };
  }
  return { render, url, FONTS, NAME_FONTS, BIO_FONTS, SHAPES, SCENES: Object.keys(SCENES) };
})();
