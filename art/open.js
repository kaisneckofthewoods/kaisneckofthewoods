// Opens the artist's own art on the locked pages. The helper on the artist's computer encrypts each drawing with the pages' password
// before it is uploaded, so the .locked files here show nothing without it. art.json lists them: { key: { v, kind } }.
// Returns { key: { src, text, box, spots } } for the keys asked for (names, or a start like "grove-"). Anything that doesn't open is left out, and the page draws its own.
// A file is: 16 bytes IV, AES-256-CBC of the gzipped SVG, 32 bytes HMAC-SHA-256 over key name + IV + cipher.
export default async function openArt(want) {
  const out = {}, text = s => new TextEncoder().encode(s);
  try {
    const r = await fetch('/art/art.json', { cache: 'no-cache', signal: AbortSignal.timeout(6000) }), list = r.ok ? await r.json() : {};
    const keys = Object.keys(list).filter(k => want.some(w => w.endsWith('-') ? k.startsWith(w) : k === w)); if (!keys.length) return out;
    const hmac = (raw, use) => crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, use);
    const base = await hmac(window.BLOG_KEY, ['sign']), sub = n => crypto.subtle.sign('HMAC', base, text(n));
    const mac = await hmac(await sub('art-mac'), ['verify']), enc = await crypto.subtle.importKey('raw', await sub('art-enc'), 'AES-CBC', false, ['decrypt']);
    await Promise.all(keys.map(async k => {
      try {
        const f = await fetch(`/art/${k}.locked?v=${list[k].v}`, { signal: AbortSignal.timeout(20000) }); if (!f.ok) return;
        const all = new Uint8Array(await f.arrayBuffer()), body = all.slice(0, -32), name = text(k), signed = new Uint8Array(name.length + body.length); signed.set(name); signed.set(body, name.length);
        if (!await crypto.subtle.verify('HMAC', mac, all.slice(-32), signed)) return;
        const zip = await crypto.subtle.decrypt({ name: 'AES-CBC', iv: body.slice(0, 16) }, enc, body.slice(16));
        out[k] = ready(await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))).text(), list[k].kind);
      } catch (e) { console.warn('This art did not open:', k, e); }
    }));
  } catch (e) { console.warn('The art list did not load.', e); }
  return out;
}
// Finds where the painting goes in a frame, and where a mushroom's spots are, as fractions of the page.
function ready(svg, kind) {
  svg = svg.replace(/^[^]*?(?=<svg[\s>])/, ''); const art = { text: svg };
  // The willow's ground runs on past the page, all the way to the window's edges. An Affinity slice cuts it at the page, so take that cut off.
  if (kind === 'willow') {
    const d = new DOMParser().parseFromString(svg, 'image/svg+xml'), g = d.querySelector('[id^="Willow-Ground"]');
    if (g && !d.querySelector('parsererror')) { for (let e = g.parentElement; e; e = e.parentElement) e.removeAttribute('clip-path'); art.text = svg = new XMLSerializer().serializeToString(d.documentElement); }
  }
  const layer = kind === 'frame' ? 'Painting-goes-here' : kind === 'spots' ? 'Spots' : '';
  if (layer) {
    const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:-9999px;top:0;width:900px;height:900px;visibility:hidden'; d.innerHTML = svg; document.body.append(d);
    const s = d.querySelector('svg'), g = s.querySelector(`[id^="${layer}"]`), v = s.viewBox.baseVal;
    const at = e => { const b = e.getBBox(), m = s.getCTM().inverse().multiply(e.getCTM()), q = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => new DOMPoint(b.x + b.width * i, b.y + b.height * j).matrixTransform(m)), X = q.map(p => p.x), Y = q.map(p => p.y), x = Math.min(...X), y = Math.min(...Y);
      return [(x - v.x) / v.width, (y - v.y) / v.height, (Math.max(...X) - x) / v.width, (Math.max(...Y) - y) / v.height]; };
    if (g && kind === 'frame') { const b = at(g); hole(s, g); if (b[2] > .1 && b[3] > .1) { art.box = b; g.remove(); art.text = svg = new XMLSerializer().serializeToString(s); } }
    if (g && kind === 'spots') art.spots = [...g.querySelectorAll('path,circle,ellipse,rect')].slice(0, 12).map(at);
    d.remove();
  }
  art.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  return art;
}
// The starter frames have a solid outline and shadow behind the opening. The site puts the painting behind the frame, so cut the painting's shape out of both.
function hole(s, g) {
  [...s.querySelectorAll('[id^="Outline"],[id^="Shadow"]')].forEach((e, i) => {
    const m = e.getCTM().inverse().multiply(g.getCTM()), mask = document.createElementNS(s.namespaceURI, 'mask'), cut = g.cloneNode(true);
    mask.id = 'opening-' + i; mask.setAttribute('maskUnits', 'userSpaceOnUse'); for (const [k, v] of [['x', -1e5], ['y', -1e5], ['width', 2e5], ['height', 2e5]]) mask.setAttribute(k, v);
    mask.innerHTML = '<rect x="-100000" y="-100000" width="200000" height="200000" fill="#fff"/>'; cut.removeAttribute('id');
    for (const c of [cut, ...cut.querySelectorAll('*')]) c.style.cssText = 'fill:#000;stroke:none;opacity:1;fill-opacity:1';
    cut.setAttribute('transform', `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f]})`); mask.append(cut); s.prepend(mask); e.setAttribute('mask', `url(#${mask.id})`);
  });
}
