// Draws the links page from the settings in config.js. Used by index.html and edit.html.
// GitHub Pages serves mossy-den.html at /mossy-den too, so show the short address.
if (/^http/.test(location.protocol) && /\.html$/.test(location.pathname)) {
  history.replaceState(null, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash);
}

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

  // The little world inside each doorway, chosen by that page's scenery, as [inside the arch, spilling out over the step].
  // Inside is 200 wide with the step at y 500. The spill uses the same width, with the step at y 0.
  const tint = p => `color-mix(in oklab,var(--d3) ${p}%,var(--d2))`, GLOW = 'var(--d6)', GOLD = '#ebd3a0';
  const note = (x, y, s, n) => `<g class="drift d${n}"><g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="7" ry="5" transform="rotate(-20)"/><path d="M5-2V-30h2.5C8-22 18-22 15-10 14-16 9-17 7.5-17V-2z"/></g></g>`;
  const shroom = (x, y, s, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path fill="${tint(45)}" d="M-13 2C-9-30-9-60-12-86H12C9-60 9-30 13 2z"/><path fill="var(--d3)" d="M-62-78C-58-134-26-156 0-156S58-134 62-78C40-68-40-68-62-78z"/><path fill="${GLOW}" fill-opacity=".5" d="M-50-94C-44-130-22-146-4-148-28-136-38-116-42-92z"/><path fill="var(--d2)" fill-opacity=".45" d="M-62-78C-40-68 40-68 62-78 40-84-40-84-62-78z"/><g fill="${GOLD}" fill-opacity=".85"><circle cx="-24" cy="-106" r="8"/><circle cx="10" cy="-130" r="6"/><circle cx="32" cy="-100" r="9"/></g></g>`;
  const spores = list => list.map(([x, y, q], i) => `<circle class="drift d${i % 4}" cx="${x}" cy="${y}" r="${q}"/>`).join('');
  const WORLDS = {
    paint: () => {
      // A giant brush, bristles up and loaded with paint: x and y are the foot of the handle, h its length.
      const brush = (x, y, h, s, c, wood = tint(60), turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path fill="${wood}" d="M-4 0-7 ${-h}H7L4 0z"/><path fill="${GOLD}" d="M-8 ${-h - 22}H8L7 ${-h}H-7z"/><path fill="var(--d2)" fill-opacity=".35" d="M-8 ${-h - 9}H8V${-h - 13}H-8z"/><path fill="${c}" d="M-8 ${-h - 21}C-22 ${-h - 44}-12 ${-h - 62} 3 ${-h - 84} 6 ${-h - 66} 21 ${-h - 46} 8 ${-h - 21}z"/><path fill="#fff" fill-opacity=".28" d="M-9 ${-h - 30}C-15 ${-h - 46}-8 ${-h - 56} 0 ${-h - 68}-3 ${-h - 52}-6 ${-h - 44}-5 ${-h - 28}z"/></g>`;
      // One ribbon of the paint river, from the middle of the horizon to the step. l and r are its edges at the step, measured from the centre.
      const river = (l, r, c) => {
        const at = (e, t) => `${(100 + 13 * Math.sin(t * 6.283) * (1 - t) + e * (.05 + .95 * (2.6 * t * t - 1.6 * t ** 3))).toFixed(1)} ${(363 + 129 * t).toFixed(1)}`, ts = Array.from({ length: 19 }, (_, i) => i / 18);
        return `<path fill="${c}" d="M${[...ts.map(t => at(l, t)), `${100 + l} 502`, `${100 + r} 502`, ...ts.reverse().map(t => at(r, t))].join('L')}z"/>`;
      };
      const swirl = (x, y, q) => `<g transform="translate(${x} ${y}) scale(${q})"><circle r="44" stroke="var(--d3)" stroke-width="13" stroke-dasharray="62 14"/><circle r="28" stroke="${GLOW}" stroke-width="8" stroke-dasharray="38 12"/></g>`;
      return [`<g fill="none" stroke-linecap="round"><path stroke="var(--d3)" stroke-width="15" d="M-10 74C30 10 170 10 210 74M-10 158C20 92 180 92 210 158"/><path stroke="${GLOW}" stroke-opacity=".7" stroke-width="8" d="M-10 116C28 50 172 50 210 116M-10 204C10 176 24 166 34 160M210 204C190 176 176 166 166 160"/><path stroke="var(--d3)" stroke-width="13" d="M-10 250C8 226 22 220 32 216M210 250C192 226 178 220 168 216"/>${swirl(100, 236, 1.05)}</g><circle cx="100" cy="236" r="19" fill="${GOLD}"/>
      <path fill="${tint(26)}" d="M0 316C40 300 70 330 100 332S160 300 200 316V500H0z"/>
      ${[[70, 398, 46, .52, 'var(--d3)'], [130, 398, 46, .52, 'var(--d3)'], [50, 404, 80, .68, GOLD], [150, 404, 80, .68, GLOW], [18, 420, 126, .88, GLOW], [182, 420, 126, .88, 'var(--d3)']].map(([x, y, h, q, c]) => brush(x, y, h, q, c, 'var(--d3)')).join('')}
      <path fill="${tint(48)}" d="M0 376C40 356 70 364 100 364S160 356 200 376V500H0z"/>
      ${river(-74, 74, GLOW)}${river(-46, -22, 'var(--d3)')}${river(22, 46, 'var(--d3)')}${river(-10, 10, GOLD)}
      <path fill="${tint(30)}" d="M0 432C26 422 42 440 38 462S28 490 26 500H0zM200 432C174 422 158 440 162 462S172 490 174 500H200z"/>
      ${brush(172, 500, 92, .98, GOLD, 'var(--d3)', 6)}
      <g stroke="${GOLD}" stroke-width="5" stroke-linecap="round"><path d="M34 380 12 484M52 380 76 484M43 372V474"/></g><rect x="5" y="370" width="78" height="64" rx="3" fill="${GOLD}"/><rect x="10" y="375" width="68" height="54" fill="var(--d2)"/><path fill="var(--d3)" d="M10 408C26 392 42 412 78 396V429H10z"/><path fill="${GLOW}" d="M10 418C30 406 50 424 78 412V429H10z"/><circle cx="60" cy="390" r="7" fill="${GOLD}"/><rect x="0" y="433" width="88" height="6" rx="3" fill="${GOLD}"/>`,
      `<g fill="var(--d3)"><path d="M-7-8V-92C-7-101 5-101 5-92V-66C5-60 11-60 11-54V-8zM207-8V-62C207-70 197-70 197-62V-8z"/></g><g fill="${GLOW}"><path d="M-9-8V-52C-9-60 1-60 1-52V-8zM210-8V-34C210-41 202-41 202-34V-8z"/></g>
      ${brush(6, 10, 62, .62, GOLD, tint(80), -16)}${brush(16, 12, 74, .66, GLOW, tint(80), -3)}${brush(26, 12, 50, .6, 'var(--d3)', tint(90), 11)}
      <path fill="${GLOW}" d="M26-8H174C176 5 190 7 202 9 220 12 220 27 200 27 188 27 186 35 174 35S160 29 146 30 124 33 116 36 106 44 100 44 92 39 84 36 68 31 54 30 38 35 26 35 12 27 0 27C-20 27-20 12-2 9 10 7 24 5 26-8z"/>
      <path fill="var(--d3)" d="M54-8H78C78 10 62 15 44 17S14 22 4 17 30 10 40 8 54 4 54-8zM146-8H122C122 10 138 15 156 17S186 22 196 17 170 10 160 8 146 4 146-8z"/><path fill="${GOLD}" d="M90-8H110C110 6 118 12 124 19S114 27 109 28 104 36 100 36 96 29 91 28 70 26 76 19 90 6 90-8z"/>
      <path fill="${tint(35)}" d="M-2-24H34L31 14C30 21 2 21 1 14z"/><path fill="${tint(60)}" d="M-2-24H34L33.4-15H-1.4z"/><path fill="${GOLD}" d="M2-9H30L29 5H3z"/><ellipse cx="16" cy="-24" rx="18" ry="3.5" fill="var(--d2)"/>
      <g transform="translate(180 14) rotate(-20)"><path fill="${GOLD}" d="M-44-13H8L12 0 8 13H-44z"/><path fill="var(--d3)" d="M-32-13H-6V13H-32z"/><path fill="${tint(40)}" d="M-50-15H-43V15H-50z"/><path fill="${tint(40)}" d="M12-6H22V6H12z"/></g><path fill="${GLOW}" d="M199-1C208-6 216 2 214 10 212 17 202 14 200 9z"/>
      <g fill="${GLOW}"><circle class="drift d0" cx="-9" cy="-120" r="4.5"/><circle class="drift d2" cx="209" cy="-150" r="5"/><circle class="drift d1" cx="214" cy="-104" r="3"/></g><g fill="${GOLD}"><circle class="drift d3" cx="-12" cy="-104" r="2.5"/><circle class="drift d1" cx="203" cy="-166" r="2.5"/></g>`];
    },
    moss: () => [`<circle cx="104" cy="300" r="82" fill="${GLOW}" fill-opacity=".16"/><circle cx="104" cy="300" r="54" fill="${GLOW}" fill-opacity=".2"/>
      <g fill="none" stroke="${tint(38)}" stroke-width="4" stroke-linecap="round"><path d="M28-10C36 60 18 120 30 214M62-10C56 50 70 90 60 158M150-10C142 60 160 110 148 190M180-10C186 70 170 150 180 236"/></g><g fill="${tint(60)}">${[[30, 214], [24, 150], [60, 158], [64, 96], [148, 190], [152, 128], [180, 236], [177, 170]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="10"/>`).join('')}</g>
      <path fill="${tint(22)}" d="M0 330C30 290 60 316 90 322S160 288 200 318V500H0z"/>${shroom(104, 366, .42)}${shroom(70, 374, .26)}
      <path fill="${tint(34)}" d="M0 372C40 346 76 366 110 366S170 350 200 364V500H0z"/>${shroom(152, 446, .82)}${shroom(38, 440, .56)}
      <path fill="${tint(20)}" d="M0 430C30 414 60 428 84 440S70 480 64 500H0zM200 424C170 420 142 434 130 452S140 484 142 500H200z"/>${shroom(96, 474, .2)}${shroom(112, 480, .28)}
      <g fill="${GOLD}">${spores([[54, 270, 2.5], [120, 236, 2], [88, 210, 3], [168, 290, 2.5], [128, 400, 2], [24, 320, 2]])}</g>`,
      `<g fill="${tint(36)}">${[[0, -4, 15], [-3, -26, 12], [2, -46, 10], [-2, -64, 9], [1, -82, 7], [-1, -97, 6], [1, -110, 4], [200, -4, 16], [203, -26, 11], [199, -42, 8], [201, -56, 6]].map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}"/>`).join('')}</g><g fill="${tint(62)}">${[[-4, -10, 7], [1, -34, 6], [-3, -56, 5], [2, -74, 4], [204, -12, 7], [199, -32, 5]].map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}"/>`).join('')}</g>
      ${shroom(-2, -112, .15, -48)}${shroom(202, -128, .2, 44)}${shroom(203, -104, .13, 58)}
      ${shroom(20, 14, .44, -5)}${shroom(182, 16, .56, 5)}
      <path fill="${tint(36)}" d="M-14 14C-16-4-2-12 8-6 14-16 34-16 40-7 50-14 66-13 70-6 82-13 98-12 104-5 116-13 134-13 140-6 150-16 170-16 176-7 188-16 216-10 214 14 214 30 180 24 160 30S110 26 92 31 44 26 24 29-14 28-16 14z"/>
      <path fill="${tint(62)}" d="M-8 10C-6 0 4 2 10 6 18-2 32 0 36 7 48 0 60 2 66 9 48 14 8 18-8 10zM112 10C120 2 132 2 138 8 150 0 166 0 172 7 186-2 206 2 206 10 186 18 136 16 112 10z"/>${shroom(46, 24, .2, -8)}${shroom(150, 26, .24, 6)}${shroom(94, 28, .14)}
      <g fill="${GOLD}">${spores([[-6, -140, 2.5], [206, -60, 2.5], [70, -8, 2], [120, -14, 2.5]])}</g>`],
    music: () => {
      const bars = (list, y, w) => list.map(([x, h]) => `<rect x="${x - w / 2}" y="${y - h}" width="${w}" height="${h + 60}" rx="${w / 2}"/>`).join('');
      const staff = (f, w) => [0, 1, 2, 3, 4].map(i => `<path d="${f(i)}" stroke-width="${w}"/>`).join('');
      return [`<g fill="none" stroke="${GLOW}">${[30, 48, 68, 90, 114].map((q, i) => `<circle cx="100" cy="262" r="${q}" stroke-width="2.5" stroke-opacity="${.75 - i * .14}"/>`).join('')}</g><circle cx="100" cy="262" r="19" fill="${GOLD}"/>
      <g fill="${tint(42)}">${bars([[8, 200], [24, 150], [40, 176], [56, 120], [72, 84], [88, 54], [104, 40], [120, 62], [136, 96], [152, 150], [168, 128], [184, 190], [198, 160]], 372, 11)}</g><path fill="${tint(42)}" d="M0 368H200V500H0z"/>
      <g fill="var(--d3)">${bars([[2, 190], [22, 128], [42, 156], [62, 70], [140, 78], [160, 164], [180, 118], [199, 196]], 416, 13)}</g><path fill="var(--d3)" d="M0 414C60 400 140 400 200 414V500H0z"/>
      <g fill="${GLOW}">${bars([[10, 96], [30, 52], [172, 60], [192, 108]], 470, 12)}</g><path fill="${tint(28)}" d="M0 462C50 446 150 446 200 462V500H0z"/>
      <g fill="none" stroke="${GOLD}">${staff(i => `M${97 + i * 1.5} 372C${70 + i * 6} 400 ${110 + i * 9} 424 ${84 + i * 14} 452S${52 + i * 24} 484 ${52 + i * 24} 502`, 2)}</g><g fill="${GOLD}">${note(70, 330, .7, 0)}${note(134, 316, .8, 2)}${note(108, 440, .8, 1)}</g>`,
      `<g fill="${GLOW}"><rect x="-10" y="-32" width="9" height="46" rx="4.5"/><rect x="202" y="-46" width="9" height="60" rx="4.5"/></g><g fill="var(--d3)"><rect x="0" y="-64" width="10" height="80" rx="5"/><rect x="190" y="-88" width="10" height="104" rx="5"/></g>
      <path fill="${tint(28)}" d="M-14 14C-16 2 0-8 20-8H180C202-8 218 2 214 16 210 32 176 26 154 33S108 28 84 35 40 28 18 31-12 28-14 14z"/><path fill="var(--d3)" fill-opacity=".55" d="M4 10C10 0 34-8 52-8H150C176-6 200 4 200 14 180 24 140 18 104 24S0 26 4 10z"/>
      <g fill="none" stroke="${GOLD}" stroke-linecap="round">${staff(i => `M${52 + i * 24}-8C${52 + i * 24} ${20 - i * 5} ${96 + i * 18} ${33 - i * 7} ${211 - Math.abs(i - 2) * 2} ${27 - i * 5}`, 1.8)}</g>
      <g fill="${GOLD}">${note(28, 18, .8, 1)}${note(150, 14, .8, 3)}${note(-6, -86, .8, 0)}${note(205, -120, 1, 2)}${note(212, -64, .65, 1)}</g>`];
    }
  };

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
      const world = Object.hasOwn(WORLDS, q.scene) && WORLDS[q.scene]();
      if (world) return `<li><a class="portal" href="${esc(p)}" data-page="${esc(p)}" style="--d1:${t};--d2:${b};--d3:${a};--d5:${inkOn(hex(q.text, ''), hex(k.bg, '#222222'))};--d6:${readable(a, b)}"><i class="lp-world" aria-hidden="true"><svg viewBox="0 0 200 500" preserveAspectRatio="xMidYMax slice">${world[0]}</svg></i><svg class="lp-spill" viewBox="0 -300 200 340" aria-hidden="true">${world[1]}</svg><span>${esc(d.name)}</span></a></li>`;
      return `<li><a href="${esc(p)}" data-page="${esc(p)}" style="--d1:${t};--d2:${b};--d3:${a};--d4:${readable(a, t)};--d5:${inkOn(hex(q.text, ''), b)}">${isImage(d.photo) ? `<img src="${esc(d.photo)}" alt="">` : `<b aria-hidden="true">${esc([...String(d.name || '')][0])}</b>`}<span>${esc(d.name)}</span></a></li>`;
    }).join('');
    const back = home ? '' : `<a class="lp-back" href="./" data-page="index"><span aria-hidden="true">←</span> ${esc(pages.index.name)}</a>`;
    el.innerHTML = `${scene === 'none' ? '' : `<svg class="lp-scene" viewBox="0 0 1440 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${spread(SCENES[scene]())}</svg>`}
      <div class="lp-in">${back}<header class="lp-who">${photo}<h1>${esc(c.name)}</h1>${c.bio ? `<p class="lp-bio">${esc(c.bio)}</p>` : ''}${c.about ? `<p class="lp-about">${esc(c.about)}</p>` : ''}${socials ? `<nav class="lp-social" aria-label="Social profiles">${socials}</nav>` : ''}</header>
      ${doors ? `<ul class="lp-doors">${doors}</ul>` : ''}${links ? `<ul class="lp-links">${links}</ul>` : ''}${c.tagline ? `<p class="lp-tag">${esc(c.tagline)}</p>` : ''}<footer class="lp-foot"><button type="button">Share this page</button></footer></div>`;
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
