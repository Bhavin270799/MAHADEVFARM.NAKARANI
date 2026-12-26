/* The drawings: trees, clouds, fruit, animals, cart, tractor and farmhouse.
   Everything is painted in code, so there are no picture files to load. */
window.Art = (function () {
  'use strict';

  const TAU = Math.PI * 2, INK = '#2b2140';

  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function sprite(w, h, k, draw) {
    const pw = Math.max(1, Math.ceil(w * k)), ph = Math.max(1, Math.ceil(h * k));
    const off = window.OffscreenCanvas && OffscreenCanvas.prototype.transferToImageBitmap;
    const c = off ? new OffscreenCanvas(pw, ph) : Object.assign(document.createElement('canvas'), { width: pw, height: ph });
    // Detailed painting is quicker on the processor; the finished picture is then handed to the graphics chip
    const g = c.getContext('2d', { willReadFrequently: true });
    g.scale(k, k);
    draw(g);
    return { c: off ? c.transferToImageBitmap() : c, w, h };
  }

  const cache = new Map();
  const P = (d) => { let p = cache.get(d); if (!p) cache.set(d, p = new Path2D(d)); return p; };

  /* Cel shading: the light shape sits slightly up and left of its own shadow, inside an ink outline */
  function cel(g, p, light, o = {}) {
    if (typeof p === 'string') p = P(p);
    if (o.shade) {
      g.save(); g.clip(p);
      g.fillStyle = o.shade; g.fill(p);
      g.save(); g.translate(o.dx === undefined ? -5 : o.dx, o.dy === undefined ? -8 : o.dy); g.fillStyle = light; g.fill(p); g.restore();
      if (o.inside) o.inside(g);
      g.restore();
    } else {
      g.fillStyle = light; g.fill(p);
      if (o.inside) { g.save(); g.clip(p); o.inside(g); g.restore(); }
    }
    if (o.lw !== 0) { g.strokeStyle = o.ink || INK; g.lineWidth = o.lw || 3; g.lineJoin = g.lineCap = 'round'; g.stroke(p); }
  }

  const dot = (g, x, y, rx, ry, a) => { g.beginPath(); g.ellipse(x, y, rx, ry === undefined ? rx : ry, a || 0, 0, TAU); g.fill(); };
  const line = (g, d, color, lw) => { g.strokeStyle = color; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.stroke(P(d)); };

  function tube(g, d, w, color) {
    const p = typeof d === 'string' ? P(d) : d;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = INK; g.lineWidth = w + 5; g.stroke(p);
    g.strokeStyle = color; g.lineWidth = w; g.stroke(p);
  }

  /* Upper leg, lower leg and hoof or paw. Angles are measured from straight down. */
  function limb(g, x, y, a1, l1, a2, l2, w, color, foot, footSize) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const fx = kx + Math.sin(a2) * l2, fy = ky + Math.cos(a2) * l2;
    g.lineCap = g.lineJoin = 'round';
    const pass = (c, extra) => {
      g.strokeStyle = c;
      g.lineWidth = w + extra; g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.stroke();
      g.lineWidth = w * .66 + extra; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    };
    pass(INK, 5); pass(color, 0);
    if (foot) {
      const s = footSize || w * .62;
      g.save(); g.translate(fx, fy); g.rotate(-a2 * .6);
      const p = new Path2D(); p.moveTo(-s * .7, -s * .5); p.lineTo(s * .6, -s * .5); p.lineTo(s * 1.15, s * .55); p.lineTo(-s * .85, s * .55); p.closePath();
      cel(g, p, foot, { lw: 2.5 });
      g.restore();
    }
  }

  /* Big glossy eyes */
  function eye(g, x, y, r, blink, iris) {
    if (blink) { g.strokeStyle = INK; g.lineWidth = r * .42; g.lineCap = 'round'; g.beginPath(); g.arc(x, y - r * .3, r, .35, Math.PI - .35); g.stroke(); return; }
    g.fillStyle = '#221530'; dot(g, x, y, r, r * 1.25);
    g.fillStyle = iris || '#8a4b2c'; dot(g, x, y + r * .5, r * .66, r * .55);
    g.fillStyle = '#ffffff'; dot(g, x - r * .3, y - r * .5, r * .42, r * .46); dot(g, x + r * .38, y + r * .4, r * .2);
    g.strokeStyle = INK; g.lineWidth = r * .36; g.lineCap = 'round';
    g.beginPath(); g.ellipse(x, y, r * 1.12, r * 1.35, 0, Math.PI * 1.08, Math.PI * 1.95); g.stroke();
  }

  /* ---------- Fruit. Radius is about 100, stem at the top, centre at 0,0 ---------- */
  const FRUIT = {
    mango: {
      path: 'M4,-98 C54,-102 86,-54 82,0 C78,54 44,102 6,108 C-30,108 -44,92 -56,74 C-76,50 -84,24 -82,2 C-80,-52 -46,-94 4,-98 Z',
      base: [[0, '#a9c23c'], [.24, '#ffc531'], [.62, '#ffa31f'], [1, '#ff7f1f']], shade: '#e2571c', rim: '#fff0a6', leaf: ['#1f6b3a', '#3f9a3c', '#8fd04a'], tree: ['#17513a', '#23703c', '#3f963d', '#7cc142', '#c3e35c'],
      blush: 'rgba(255,92,52,.38)', skin: '#ff9d20', flesh: '#ffc23e',
    },
    pomegranate: {
      path: 'M0,-92 C58,-96 98,-50 96,2 C94,52 56,86 24,93 L36,128 L14,112 L0,132 L-14,112 L-36,128 L-24,93 C-58,86 -96,52 -96,2 C-96,-50 -56,-92 0,-92 Z',
      base: [[0, '#ff9a5a'], [.3, '#f2503f'], [1, '#d92b3d']], shade: '#96184a', rim: '#ffd2a8', leaf: ['#2a6a35', '#5a9f36', '#b2d94e'], tree: ['#1d4f38', '#2f7439', '#569a36', '#93c640', '#d3e868'],
      blush: 'rgba(255,190,90,.35)', skin: '#d5313f', flesh: '#ffeccb',
    },
    chiku: {
      path: 'M0,-86 C50,-90 88,-48 86,4 C84,56 46,92 0,92 C-46,92 -84,56 -86,4 C-88,-48 -50,-88 0,-86 Z',
      base: [[0, '#d9ab6b'], [.5, '#c18a4c'], [1, '#a86f3a']], shade: '#74452e', rim: '#ffe2ae', leaf: ['#17583f', '#2f8748', '#7cc65b'], tree: ['#123f39', '#1b5f40', '#2f8347', '#5cab4c', '#a5d666'],
      blush: 'rgba(255,205,120,.3)', skin: '#9a6237', flesh: '#e8b06c',
    },
    orange: {
      path: 'M0,-88 C52,-92 94,-50 92,2 C90,56 50,92 0,92 C-50,92 -90,56 -92,2 C-94,-50 -52,-92 0,-88 Z',
      base: [[0, '#ffc247'], [.45, '#ff9416'], [1, '#fb7310']], shade: '#c94a16', rim: '#ffe9a0', leaf: ['#1c6341', '#358f42', '#8bcf52'], tree: ['#114439', '#1a6340', '#2f8a42', '#62b347', '#b0da5c'],
      blush: 'rgba(255,214,84,.42)', skin: '#ff8d14', flesh: '#fff0c8',
    },
    apple: {
      path: 'M0,-68 C22,-92 80,-88 88,-28 C92,32 52,92 18,90 C8,87 -8,87 -18,90 C-52,92 -92,32 -88,-28 C-80,-88 -22,-92 0,-68 Z',
      base: [[0, '#ff8b57'], [.35, '#ef3b36'], [1, '#d3223a']], shade: '#8f1445', rim: '#ffd9b8', leaf: ['#25693a', '#4c9f3e', '#a3d650'], tree: ['#1b5038', '#2c783b', '#4fa03c', '#8acb45', '#cfea6a'],
      blush: 'rgba(255,214,96,.4)', skin: '#e02f38', flesh: '#fff3cf',
    },
  };
  const kindOf = (k) => FRUIT[k] || FRUIT.mango;

  function fruit(g, kind, lw) {
    const f = kindOf(kind);
    const base = g.createLinearGradient(-30, -100, 30, 110);
    f.base.forEach(([at, c]) => base.addColorStop(at, c));
    cel(g, f.path, base, { shade: f.shade, dx: -15, dy: -13, lw: lw || 6, inside: (c) => {
      const bl = c.createRadialGradient(32, 34, 4, 32, 34, 66); bl.addColorStop(0, f.blush); bl.addColorStop(1, f.blush.replace(/[\d.]+\)$/, '0)')); c.fillStyle = bl; c.fillRect(-110, -110, 220, 240);
      if (kind === 'chiku') { const R = rng(5); c.fillStyle = 'rgba(90,50,30,.35)'; for (let i = 0; i < 70; i++) dot(c, (R() - .5) * 165, (R() - .5) * 170, 1.6 + R() * 1.6); }
      if (kind === 'orange') { const R = rng(13); c.fillStyle = 'rgba(176,66,14,.38)'; for (let i = 0; i < 90; i++) dot(c, (R() - .5) * 176, (R() - .5) * 180, 2); }
      if (kind === 'mango') { const R = rng(9); c.fillStyle = 'rgba(255,246,190,.6)'; for (let i = 0; i < 46; i++) dot(c, (R() - .5) * 150, (R() - .4) * 170, 1.6); }
      if (kind === 'pomegranate') { c.strokeStyle = 'rgba(120,16,60,.35)'; c.lineWidth = 5; c.stroke(P('M-30,-88 C-66,-30 -62,40 -22,92')); c.stroke(P('M36,-84 C62,-30 60,40 22,92')); }
      c.save(); c.translate(6, 5); c.strokeStyle = f.rim; c.globalAlpha = .75; c.lineWidth = 9; c.stroke(P(f.path)); c.restore();
    } });
    g.fillStyle = 'rgba(255,255,255,.92)';
    const m = kind === 'chiku' ? .6 : 1;
    g.globalAlpha = m;
    dot(g, -36, -44, 13, 27, .5); dot(g, -53, -6, 6, 10, .2);
    g.globalAlpha = 1;
    line(g, kind === 'apple' ? 'M0,-66 C2,-84 6,-96 14,-108' : 'M2,-92 C2,-100 4,-108 2,-118', INK, 13);
    line(g, kind === 'apple' ? 'M0,-66 C2,-84 6,-96 14,-108' : 'M2,-92 C2,-100 4,-108 2,-118', '#8a5a33', 7);
  }

  function cutFruit(g, kind) {
    const f = kindOf(kind), R = rng(21);
    cel(g, f.path, f.skin, { lw: 6, inside: (c) => {
      c.save(); c.scale(.88, .88); c.fillStyle = f.flesh; c.fill(P(f.path)); c.clip(P(f.path));
      if (kind === 'mango') {
        c.fillStyle = '#ffd766'; dot(c, -16, -20, 52, 70, .15);
        c.strokeStyle = '#ee8a16'; c.lineWidth = 6;
        for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * 27 - 70, -120); c.quadraticCurveTo(i * 30 + 6, 0, i * 27 + 60, 120); c.stroke(); c.beginPath(); c.moveTo(-110, i * 27 + 34); c.quadraticCurveTo(0, i * 30 + 4, 110, i * 27 - 34); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,.75)';
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) dot(c, i * 29 - 5, j * 29 - 10 - i * 4, 5, 3, -.5);
      } else if (kind === 'pomegranate') {
        for (let s = 0; s < 6; s++) {
          c.save(); c.rotate(s * TAU / 6 + .2);
          c.fillStyle = '#a30f38'; c.beginPath(); c.moveTo(12, 0); c.quadraticCurveTo(52, -44, 88, -30); c.quadraticCurveTo(98, 0, 88, 30); c.quadraticCurveTo(52, 44, 12, 0); c.fill();
          for (let i = 0; i < 17; i++) {
            const d = 27 + R() * 56, spread = Math.min(d * .42, 31), y = (R() - .5) * 2 * spread * .84;
            c.fillStyle = R() > .5 ? '#e8204a' : '#ff4763'; dot(c, d, y, 10, 7.5, R() * 2);
            c.strokeStyle = '#7d0c33'; c.lineWidth = 1.6; c.stroke();
            c.fillStyle = 'rgba(255,255,255,.85)'; dot(c, d - 3, y - 2, 2.4, 1.7);
          }
          c.restore();
        }
      } else if (kind === 'orange') {
        for (let i = 0; i < 10; i++) {
          c.save(); c.rotate(i * TAU / 10 + .15);
          c.beginPath(); c.moveTo(9, 0); c.lineTo(76, -21); c.quadraticCurveTo(92, 0, 76, 21); c.closePath();
          c.fillStyle = '#ff9d1c'; c.fill(); c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = '#ff9d1c'; c.stroke();
          c.strokeStyle = '#ffca5c'; c.lineWidth = 3; c.lineCap = 'round';
          for (let j = -2; j <= 2; j++) { c.beginPath(); c.moveTo(34 + Math.abs(j) * 7, j * 4); c.lineTo(70, j * 8); c.stroke(); }
          c.fillStyle = 'rgba(255,255,255,.7)'; dot(c, 62, -9, 6, 2.6, -.3);
          c.restore();
        }
      } else if (kind === 'chiku') {
        c.fillStyle = '#f4c98a'; dot(c, 0, 2, 62, 66);
        c.strokeStyle = 'rgba(178,112,56,.55)'; c.lineWidth = 3;
        for (let i = 0; i < 22; i++) { const a = i * TAU / 22; c.beginPath(); c.moveTo(Math.cos(a) * 26, Math.sin(a) * 26); c.lineTo(Math.cos(a) * 64, Math.sin(a) * 64); c.stroke(); }
        [[-17, -4, .35], [18, 2, -.3]].forEach(([x, y, a]) => { c.save(); c.translate(x, y); c.rotate(a); cel(c, 'M0,-34 C13,-24 15,12 0,34 C-15,12 -13,-24 0,-34 Z', '#2a1a22', { lw: 3 }); c.fillStyle = 'rgba(255,255,255,.8)'; dot(c, -4, -10, 2.6, 9, .1); c.restore(); });
      } else {
        c.fillStyle = '#ffe6a3'; dot(c, 0, 6, 32, 42);
        [[-10, 6, .3], [10, 6, -.3]].forEach(([x, y, a]) => { c.fillStyle = '#5b2b22'; dot(c, x, y, 6, 14, a); });
      }
      c.restore();
    } });
    g.fillStyle = 'rgba(255,255,255,.55)'; dot(g, -46, -40, 8, 22, .55);
  }

  /* One large shiny leaf with a midrib */
  function bigLeaf(g, x, y, len, wid, a, tones) {
    g.save(); g.translate(x, y); g.rotate(a);
    const p = new Path2D(); p.moveTo(0, 0); p.bezierCurveTo(len * .25, -wid, len * .7, -wid * .9, len, 0); p.bezierCurveTo(len * .7, wid * .75, len * .25, wid * .8, 0, 0);
    cel(g, p, tones[1], { lw: 3.5, inside: (c) => {
      c.fillStyle = Math.cos(a) > 0 ? tones[0] : tones[2]; c.fillRect(0, 0, len, wid);
      if (Math.cos(a) <= 0) { c.fillStyle = tones[0]; c.globalAlpha = .55; c.fillRect(0, -wid, len, wid * .6); c.globalAlpha = 1; } else { c.fillStyle = tones[2]; dot(c, len * .5, -wid * .5, len * .3, wid * .17, .02); }
    } });
    g.strokeStyle = tones[2]; g.lineWidth = 2.4; g.beginPath(); g.moveTo(4, 0); g.lineTo(len * .92, 0); g.stroke();
    g.restore();
  }

  /* The close-up branch. The hero fruit hangs from 260,250 inside a 760 x 460 picture. */
  function branch(kind, k) {
    const f = kindOf(kind), R = rng(kind.length * 31 + 3);
    return sprite(760, 460, k, (g) => {
      const [len, wid] = { mango: [170, 21], pomegranate: [84, 17], chiku: [118, 25], orange: [112, 27], apple: [104, 33] }[kind] || [140, 24];
      const leafAt = (x, y, n, down) => { for (let i = 0; i < n; i++) bigLeaf(g, x + (R() - .5) * 24, y + (R() - .5) * 16, len * (.75 + R() * .45), wid * (.85 + R() * .4), down + (i / Math.max(1, n - 1) - .5) * 2.7 + (R() - .5) * .35, f.leaf); };
      leafAt(620, 86, 6, 1.7); leafAt(470, 100, 6, 1.8); leafAt(340, 116, 5, 2);
      tube(g, 'M770,18 C640,40 520,66 430,96 C360,118 300,130 262,150', 17, '#6d4630');
      line(g, 'M770,12 C640,34 520,60 430,90 C370,110 320,120 290,132', '#a87850', 4);
      tube(g, 'M262,150 C256,180 262,210 260,246', 6, '#7f8f3c');
      [[430, 98, 392, 250, .5], [560, 62, 584, 236, .56]].forEach(([x, y, fx, fy, s]) => {
        tube(g, `M${x},${y} C${x - 4},${y + 60} ${fx + 6},${fy - 90} ${fx},${fy - 90 * s}`, 5, '#7f8f3c');
        g.save(); g.translate(fx, fy + 20 * s); g.scale(s, s); fruit(g, kind, 8); g.restore();
      });
      leafAt(700, 40, 5, 1.6); leafAt(520, 74, 5, 1.5); leafAt(400, 104, 4, 1.4); leafAt(270, 146, 6, 2.2);
    });
  }

  /* ---------- Painted foliage: many small dabs, dark first, sunlit last ---------- */
  function cluster(g, R, cx, cy, r, tones, dab, ratio, lean, dens) {
    g.fillStyle = tones[0]; dot(g, cx, cy, r * .9, r * .78);
    tones.forEach((tone, t) => {
      const q = t / (tones.length - 1), rr = r * (1.04 - .6 * q), ox = cx - r * .3 * q, oy = cy - r * .46 * q;
      g.fillStyle = tone;
      const n = Math.round(dens * r * (t === 0 ? .5 : 1 - .55 * q));
      for (let i = 0; i < n; i++) {
        const a = R() * TAU, d = Math.sqrt(R()) * rr;
        dot(g, ox + Math.cos(a) * d, oy + Math.sin(a) * d * .82, dab * (.65 + R() * .7), dab * ratio * (.65 + R() * .7), lean === null ? R() * TAU : lean + (R() - .5) * 1.3);
      }
    });
  }

  const TREES = {
    mango: { w: 400, h: 380, trunk: 22, crown: [200, 142, 168, 108], n: 17, r: [48, 68], dab: 9, ratio: .32, lean: 1.75, fruit: 26, size: .1, stem: 24 },
    pomegranate: { w: 300, h: 260, trunk: 11, crown: [150, 108, 116, 78], n: 15, r: [32, 48], dab: 5.4, ratio: .42, lean: null, fruit: 24, size: .115, stem: 7 },
    chiku: { w: 360, h: 360, trunk: 19, crown: [180, 138, 142, 110], n: 17, r: [42, 60], dab: 7.4, ratio: .42, lean: null, fruit: 30, size: .092, stem: 7 },
    orange: { w: 330, h: 330, trunk: 15, crown: [165, 126, 126, 98], n: 16, r: [38, 55], dab: 6.6, ratio: .46, lean: null, fruit: 34, size: .112, stem: 6 },
    apple: { w: 340, h: 320, trunk: 17, crown: [170, 122, 134, 90], n: 15, r: [40, 58], dab: 6.4, ratio: .6, lean: null, fruit: 28, size: .108, stem: 6 },
  };

  function tree(kind, seed, k) {
    const T = TREES[kind] || TREES.mango, f = kindOf(kind), R = rng(seed * 97 + kind.length);
    return sprite(T.w, T.h, k, (g) => {
      const [cx, cy, cw, ch] = T.crown, b = T.h - 6, t = T.trunk;
      const trunk = new Path2D(`M${cx - t * 1.5},${b} C${cx - t * .7},${b - 30} ${cx - t * .8},${b - 80} ${cx - t * 1.6},${cy + 20} L${cx + t * 1.6},${cy + 20} C${cx + t * .7},${b - 80} ${cx + t * .8},${b - 30} ${cx + t * 1.7},${b} Z`);
      cel(g, trunk, '#a3714b', { shade: '#5f3c38', dx: -t * .7, dy: 0, lw: 2.6, inside: (c) => { c.strokeStyle = 'rgba(60,34,44,.5)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const x = cx - t + i * t * .42; c.beginPath(); c.moveTo(x, b); c.quadraticCurveTo(x + 5, b - 50, x - 4, cy + 40); c.stroke(); } } });
      line(g, `M${cx},${cy + ch + 6} C${cx - 20},${cy + 50} ${cx - 60},${cy + 40} ${cx - cw * .55},${cy + 10}`, '#5f3c38', t * .7);
      line(g, `M${cx},${cy + ch + 6} C${cx + 20},${cy + 50} ${cx + 60},${cy + 40} ${cx + cw * .55},${cy + 10}`, '#5f3c38', t * .7);

      const cl = [];
      for (let i = 0; i < T.n; i++) {
        const a = i * 2.39996, d = Math.sqrt((i + .5) / T.n);
        cl.push([cx + Math.cos(a) * d * cw * .8, cy + Math.sin(a) * d * ch * .82, T.r[0] + R() * (T.r[1] - T.r[0])]);
      }
      cl.sort((p, q) => p[1] - q[1]);
      cl.forEach(([x, y, r], i) => {
        const low = i / cl.length;
        cluster(g, R, x, y, r, low > .72 ? f.tree.slice(0, 4) : f.tree, T.dab, T.ratio, T.lean, 1.75);
        if (i % 2 === 0 || low > .5) {
          for (let j = 0; j < T.fruit / T.n + .6; j++) {
            const fx = x + (R() - .5) * r * 1.2, fy = y + r * (.1 + R() * .65), s = T.size * (.85 + R() * .3);
            g.strokeStyle = '#5b6b35'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(fx, fy - T.stem); g.lineTo(fx, fy); g.stroke();
            g.save(); g.translate(fx, fy + 90 * s); g.scale(s, s); fruit(g, kind, 17); g.restore();
          }
        }
      });
      g.globalCompositeOperation = 'source-atop';
      const sh = g.createLinearGradient(cx - cw * .6, cy - ch, cx + cw * .8, cy + ch * 1.4);
      sh.addColorStop(0, 'rgba(255,246,150,.2)'); sh.addColorStop(.45, 'rgba(255,246,150,0)'); sh.addColorStop(1, 'rgba(20,30,96,.38)');
      g.fillStyle = sh; g.fillRect(0, 0, T.w, T.h);
    });
  }

  /* ---------- Summer clouds ---------- */
  function cloud(w, h, seed, k) {
    const R = rng(seed);
    return sprite(w, h, k, (g) => {
      const puffs = [];
      const tower = (x) => { const u = x / w; return Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), .8) * (.6 + .4 * Math.sin(u * 7 + seed)) ; };
      for (let row = 0; row < 8; row++) {
        for (let i = 0; i < 24; i++) {
          const x = w * (.1 + .8 * (i + R() * .8) / 24), top = h * (.94 - .8 * tower(x));
          const y = top + (h * .92 - top) * (row / 7) + (R() - .5) * h * .09;
          const r = h * (.026 + .05 * (row / 7) + R() * R() * .075);
          puffs.push([x, Math.max(y, r + 4), Math.min(r, x - 3, w - x - 3)]);
        }
      }
      puffs.sort((a, b) => a[1] - b[1]);
      puffs.forEach(([x, y, r]) => {
        if (r < 4) return;
        const q = y / h;
        const c = g.createLinearGradient(x - r * .5, y - r, x + r * .4, y + r);
        c.addColorStop(0, '#ffffff'); c.addColorStop(.34, q > .7 ? '#eaf3ff' : '#fdfeff'); c.addColorStop(.62, q > .6 ? '#bcd3f4' : '#d5e5fb'); c.addColorStop(1, q > .6 ? '#a5c1ec' : '#bed4f6');
        g.fillStyle = c; dot(g, x, y, r * 1.12, r);
        for (let j = 0; j < 4; j++) { const a = Math.PI * (1.05 + R() * .85); g.fillStyle = '#ffffff'; dot(g, x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .84, r * (.14 + R() * .16)); }
      });
      g.globalCompositeOperation = 'destination-out';
      const fade = g.createLinearGradient(0, h * .74, 0, h); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
      g.fillStyle = fade; g.fillRect(0, h * .7, w, h * .3);
    });
  }

  function wisp(k, seed) {
    const R = rng(seed);
    return sprite(620, 120, k, (g) => {
      for (let i = 0; i < 90; i++) { const u = R(); g.fillStyle = `rgba(255,255,255,${.06 + R() * .14})`; dot(g, 40 + u * 540, 60 + Math.sin(u * 5 + seed) * 22 + (R() - .5) * 20, 26 + R() * 58, 2 + R() * 6, -.06); }
    });
  }

  /* ---------- Land. Each strip repeats, so its left and right edges must match ---------- */
  function hills(k) {
    return sprite(2400, 220, k, (g) => {
      const ridge = (base, amp, f1, f2, ph, top, bottom, shade) => {
        const y = (x) => base - amp * (.55 + .45 * Math.sin(x / 2400 * TAU * f1 + ph)) - amp * .3 * Math.sin(x / 2400 * TAU * f2 + ph * 2) - amp * .08 * Math.sin(x / 2400 * TAU * 23);
        const p = new Path2D(); p.moveTo(0, 220);
        for (let x = 0; x <= 2400; x += 8) p.lineTo(x, y(x));
        p.lineTo(2400, 220); p.closePath();
        const c = g.createLinearGradient(0, base - amp, 0, 220); c.addColorStop(0, top); c.addColorStop(1, bottom);
        g.fillStyle = c; g.fill(p);
        g.save(); g.clip(p); g.fillStyle = shade;
        const R = rng(f2 * 7);
        for (let i = 0; i < 34; i++) { const x = i * 2400 / 34, w = 26 + R() * 46, t = y(x); g.beginPath(); g.moveTo(x, t - 4); g.lineTo(x + w, t + 50 + R() * 50); g.lineTo(x + w * .3, t + 60 + R() * 40); g.lineTo(x - 6, t + 22); g.fill(); }
        g.restore();
      };
      ridge(150, 118, 2, 5, .6, '#6f9fe0', '#a9d0f1', 'rgba(74,116,196,.32)');
      ridge(192, 86, 3, 7, 2.2, '#4f9a9a', '#9ed6b4', 'rgba(38,98,130,.28)');
    });
  }

  function fields(k, seed, tones, height, trees) {
    return sprite(1600, height, k, (g) => {
      const R = rng(seed);
      const both = (x, w, fn) => { fn(x); if (x + w > 1600) fn(x - 1600); if (x - w < 0) fn(x + 1600); };
      const c = g.createLinearGradient(0, 40, 0, height); c.addColorStop(0, tones[0]); c.addColorStop(1, tones[1]);
      g.fillStyle = c; g.fillRect(0, 44, 1600, height - 44);
      for (let i = 0; i < 15; i++) {
        const y = 50 + (i / 15) * (height - 60), x = R() * 1600, w = 160 + R() * 330;
        g.fillStyle = tones[2 + (i % (tones.length - 2))];
        both(x, w, (px) => dot(g, px, y, w, 5 + i * .8));
      }
      g.lineWidth = 2;
      for (let i = 0; i < 420; i++) { const y = 56 + R() * (height - 60), x = R() * 1600; g.strokeStyle = R() > .5 ? 'rgba(255,255,170,.35)' : 'rgba(26,92,70,.28)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 7 + R() * 20, y); g.stroke(); }
      for (let i = 0; i < trees; i++) {
        const x = i * 1600 / trees + R() * 30, r = 13 + R() * 17;
        both(x, r * 2, (px) => cluster(g, rng(i * 13 + seed), px, 48 - r * .35, r, ['#2c6e62', '#3f8d5e', '#6cb562', '#abd873'], 3.6, .6, null, 1.5));
      }
    });
  }

  function ground(k) {
    return sprite(1600, 380, k, (g) => {
      const R = rng(77);
      const c = g.createLinearGradient(0, 0, 0, 380); c.addColorStop(0, '#b5df62'); c.addColorStop(.35, '#7cc248'); c.addColorStop(1, '#3d9242');
      g.fillStyle = c; g.beginPath(); g.moveTo(0, 380);
      for (let x = 0; x <= 1600; x += 20) g.lineTo(x, 14 + 8 * Math.sin(x / 1600 * TAU * 2));
      g.lineTo(1600, 380); g.fill();
      const both = (x, w, fn) => { fn(x); if (x + w > 1600) fn(x - 1600); if (x - w < 0) fn(x + 1600); };
      for (let i = 0; i < 26; i++) { const x = R() * 1600, y = 40 + R() * 130, w = 90 + R() * 210; g.fillStyle = i % 2 ? 'rgba(244,250,140,.32)' : 'rgba(26,112,84,.22)'; both(x, w, (px) => dot(g, px, y, w, 6 + y * .06)); }
      // Cart track
      const track = new Path2D(); track.moveTo(0, 204);
      for (let x = 0; x <= 1600; x += 20) track.lineTo(x, 204 + 5 * Math.sin(x / 1600 * TAU * 3));
      for (let x = 1600; x >= 0; x -= 20) track.lineTo(x, 306 + 6 * Math.sin(x / 1600 * TAU * 2 + 1));
      track.closePath();
      const d = g.createLinearGradient(0, 200, 0, 306); d.addColorStop(0, '#f3cf93'); d.addColorStop(1, '#d99a5f');
      g.fillStyle = d; g.fill(track);
      g.save(); g.clip(track);
      for (let i = 0; i < 70; i++) { const x = R() * 1600, y = 206 + R() * 96, w = 24 + R() * 90; g.fillStyle = i % 2 ? 'rgba(255,236,186,.5)' : 'rgba(150,84,66,.2)'; both(x, w, (px) => dot(g, px, y, w, 2.4 + R() * 2)); }
      g.fillStyle = 'rgba(150,84,66,.3)'; g.fillRect(0, 236, 1600, 9); g.fillRect(0, 278, 1600, 11);
      for (let i = 0; i < 46; i++) { const x = R() * 1600, y = 210 + R() * 90, r = 2 + R() * 4; g.fillStyle = '#b4775a'; dot(g, x, y, r * 1.3, r); g.fillStyle = '#ffe9c4'; dot(g, x - 1, y - r * .4, r * .8, r * .4); }
      g.restore();
      // Grass blades, small and pale far away, tall and rich up close
      const blade = (x, y, h, lean, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x - h * .1, y); g.quadraticCurveTo(x, y - h * .6, x + lean, y - h); g.quadraticCurveTo(x + h * .16, y - h * .5, x + h * .12, y); g.fill(); };
      const tones = [['#8fce4f', '#c9ea6d', '#5cae45'], ['#4ea444', '#93d24e', '#2f8443', '#d3ee75']];
      const tuft = (x, y, h, set) => { for (let i = 0; i < 5; i++) { const px = x + (R() - .5) * h, hh = h * (.6 + R() * .6), l = (R() - .5) * h * .9, col = set[Math.floor(R() * set.length)]; both(px, h, (q) => blade(q, y, hh, l, col)); } };
      for (let i = 0; i < 620; i++) { const y = 22 + Math.pow(R(), .8) * 176; tuft(R() * 1600, y, 6 + y * .07, tones[0]); }
      for (let i = 0; i < 130; i++) tuft(i * 1600 / 130, 208 + R() * 6, 15, tones[1]);
      for (let i = 0; i < 420; i++) { const y = 312 + R() * 72; tuft(R() * 1600, y, 18 + (y - 300) * .16, tones[1]); }
      for (let i = 0; i < 95; i++) {
        const x = R() * 1600, back = R() > .4, y = back ? 40 + R() * 150 : 322 + R() * 50, s = back ? 2 + y * .008 : 4.4, col = ['#ffffff', '#ffd84a', '#ff8fb0', '#ffffff'][i % 4];
        g.fillStyle = col; for (let j = 0; j < 5; j++) dot(g, x + Math.cos(j * TAU / 5) * s, y + Math.sin(j * TAU / 5) * s, s * .72);
        g.fillStyle = '#f08c1c'; dot(g, x, y, s * .6);
      }
    });
  }

  function nearGrass(k) {
    const sharp = sprite(1500, 190, k, (g) => {
      const R = rng(55);
      for (let i = 0; i < 230; i++) {
        const bump = .5 + .5 * Math.sin(i / 230 * TAU * 3 + 1), x = i * 1500 / 230, h = (34 + bump * 84) * (.6 + R() * .5), l = (R() - .4) * h * .7;
        g.fillStyle = ['#144a4b', '#1c6350', '#2a7f52', '#0f3a45'][i % 4];
        [x, x - 1500, x + 1500].forEach((q) => { if (q < -90 || q > 1590) return; g.beginPath(); g.moveTo(q - 7, 192); g.quadraticCurveTo(q - 2, 190 - h * .6, q + l, 190 - h); g.quadraticCurveTo(q + 9, 190 - h * .5, q + 8, 192); g.fill(); });
      }
      for (let i = 0; i < 11; i++) { const x = 70 + i * 128 + R() * 40, y = 82 + R() * 50, s = 7; g.fillStyle = i % 2 ? '#ffd44d' : '#ff9ab5'; for (let j = 0; j < 6; j++) dot(g, x + Math.cos(j * TAU / 6) * s, y + Math.sin(j * TAU / 6) * s, s * .7); g.fillStyle = '#c4631a'; dot(g, x, y, s * .6); }
    });
    // Out of focus, because it is close to the camera
    return sprite(1500, 190, k, (g) => { if ('filter' in g) g.filter = `blur(${1.6 * k}px)`; g.drawImage(sharp.c, 0, 0, 1500, 190); });
  }

  /* ---------- Animals. Feet at 0,0, all facing right ---------- */
  function horse(g, m) {
    const s = m.step, w = m.walk, lift = (p) => Math.max(0, Math.sin(p)) * .75 * w;
    const leg = (x, y, p, c, back) => { const a = Math.sin(p) * .42 * w; limb(g, x, y, a, 50, a - lift(p + 1.4) * (back ? .8 : 1) + (back ? .1 * w : 0), 52, back ? 25 : 20, c, '#5a4152', 9); };
    g.save(); g.translate(0, Math.sin(s * 2) * 2.4 * w);
    tube(g, new Path2D(`M-88,-140 C-116,-142 -${120 + m.sway * 8},-104 -${112 + m.sway * 16},-62`), 17, '#4b3350');
    line(g, `M-92,-138 C-112,-138 -114,-108 -110,-84`, '#8a6a86', 4);
    leg(66, -106, s + Math.PI, '#c5b7cf'); leg(-58, -106, s + Math.PI * 1.45, '#c5b7cf', true);
    leg(54, -106, s, '#fff6ec'); leg(-68, -108, s + Math.PI * .45, '#fff6ec', true);
    // Far ear and mane behind the neck
    cel(g, 'M108,-238 C110,-256 120,-266 128,-268 C130,-254 126,-242 120,-234 Z', '#d9c6d6');
    cel(g, 'M-88,-146 C-84,-170 -52,-174 -28,-166 C0,-157 20,-160 42,-170 C58,-184 72,-214 88,-238 C96,-250 114,-250 122,-236 C132,-216 144,-200 151,-188 C157,-176 150,-164 138,-166 C130,-168 124,-176 116,-182 C108,-184 104,-184 102,-180 C98,-160 94,-146 88,-130 C84,-108 70,-96 54,-92 C20,-82 -20,-80 -48,-90 C-68,-96 -82,-102 -90,-112 C-98,-124 -94,-138 -88,-146 Z', '#fffaf2', { shade: '#cbbcd8', dx: -4, dy: -17, lw: 3.4, inside: (c) => { c.fillStyle = '#eab9b6'; dot(c, 148, -172, 13, 12); } });
    // Flowing mane
    const f = m.sway * 7;
    cel(g, new Path2D(`M92,-248 C74,-240 60,-214 48,-192 C40,-180 32,-172 ${22 - f},-160 C${40 - f},-158 50,-166 56,-172 C52,-160 ${48 - f},-152 ${40 - f},-144 C58,-150 68,-164 74,-178 C76,-170 74,-160 70,-152 C86,-168 88,-190 92,-206 C98,-218 104,-226 108,-240 C104,-248 98,-250 92,-248 Z`), '#5d3f62', { shade: '#3b2648', dx: -4, dy: -5 });
    cel(g, 'M94,-238 C88,-256 92,-270 99,-276 C108,-266 112,-250 109,-238 Z', '#fffaf2', { inside: (c) => { c.fillStyle = '#eab9b6'; dot(c, 101, -252, 4, 13, -.1); } }); cel(g, 'M102,-246 C114,-246 122,-236 124,-222 C116,-226 112,-230 110,-236 C108,-230 104,-226 100,-226 C98,-234 98,-242 102,-246 Z', '#5d3f62');
    eye(g, 118, -208, 8.4, m.blink, '#7a4a2e');
    line(g, 'M150,-179 L151,-176', INK, 5); line(g, 'M134,-170 C138,-172 142,-173 146,-171', INK, 2.6);
    // Bridle, mirror-work harness and red tassels
    line(g, 'M98,-234 C101,-218 103,-204 106,-188 C116,-186 126,-186 134,-190', '#c22b3a', 5.5); line(g, 'M139,-207 C134,-200 131,-190 131,-177', '#c22b3a', 5.5); g.fillStyle = '#ffc93c'; dot(g, 106, -188, 5);
    cel(g, 'M62,-178 C76,-158 82,-128 80,-104 L66,-98 C68,-126 62,-152 46,-170 Z', '#d8344a', { inside: (c) => { c.fillStyle = '#ffd34d'; [[58, -164], [66, -146], [71, -126], [72, -108]].forEach(([x, y]) => dot(c, x, y, 4)); } });
    cel(g, 'M-40,-168 C-20,-164 6,-160 26,-162 L30,-124 C6,-114 -24,-114 -44,-124 Z', '#e23f4c', { inside: (c) => { c.fillStyle = '#1f8f9a'; c.fillRect(-60, -138, 110, 9); c.fillStyle = '#ffd34d'; for (let i = 0; i < 6; i++) dot(c, -34 + i * 12, -150, 4); c.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) dot(c, -34 + i * 12, -150, 1.8); } });
    for (let i = 0; i < 6; i++) { g.strokeStyle = '#ffb42e'; g.lineWidth = 4; g.beginPath(); g.moveTo(-38 + i * 13, -120); g.lineTo(-38 + i * 13 - m.sway * 2, -109); g.stroke(); }
    g.restore();
  }

  const COATS = {
    gir: { light: '#c9643a', shade: '#8a3b36', spot: '#fff0dd', ear: '#a94c33', muzzle: '#5b3440', long: true },
    kankrej: { light: '#f1ecef', shade: '#a9a2c2', spot: '#8f8aa8', ear: '#c9c2d3', muzzle: '#4a3d55', long: false },
  };
  function cow(g, m, coat) {
    const c0 = COATS[coat] || COATS.gir;
    tube(g, new Path2D(`M-114,-132 C-132,-128 ${-136 - m.sway * 10},-92 ${-128 - m.sway * 18},-58`), 6, c0.light);
    g.fillStyle = INK; dot(g, -128 - m.sway * 18, -50, 9, 14, m.sway * .3);
    limb(g, 78, -72, 0, 34, 0, 32, 20, c0.shade, '#4a3340', 10); limb(g, -76, -76, 0, 38, 0, 32, 21, c0.shade, '#4a3340', 10);
    g.fillStyle = '#ffb3ae'; dot(g, -54, -56, 24, 15); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    limb(g, 58, -72, 0, 38, 0, 32, 22, c0.light, '#4a3340', 10); limb(g, -94, -78, 0, 42, 0, 32, 23, c0.light, '#4a3340', 10);
    cel(g, 'M-122,-126 C-120,-148 -98,-154 -70,-151 C-30,-146 0,-144 20,-150 C28,-184 62,-192 78,-160 C92,-154 104,-156 118,-166 C128,-134 122,-108 110,-94 C108,-66 92,-46 78,-54 C70,-60 64,-60 56,-60 C10,-48 -40,-50 -80,-60 C-106,-66 -124,-88 -122,-126 Z', c0.light, { shade: c0.shade, dx: -4, dy: -20, lw: 3.4, inside: (c) => {
      c.fillStyle = c0.spot;
      if (coat === 'gir') { dot(c, -64, -120, 30, 21, .3); dot(c, -10, -96, 20, 14, -.2); dot(c, -104, -88, 14, 18); } else { c.globalAlpha = .55; dot(c, 50, -178, 36, 26); dot(c, 100, -96, 20, 50); dot(c, -118, -90, 18, 46); }
    } });
    line(g, 'M104,-112 C98,-96 94,-84 86,-74', c0.shade, 3); line(g, 'M114,-120 C110,-104 106,-94 100,-84', c0.shade, 3);
    g.save(); g.translate(112, -160); g.rotate(m.nod * .05); g.scale(1.14, 1.14); g.translate(-112, 160);
    cel(g, 'M128,-186 C132,-216 150,-236 172,-238 C156,-226 146,-206 142,-182 Z', '#8d7f88');
    cel(g, 'M104,-180 C116,-193 136,-189 142,-174 C150,-158 160,-142 168,-128 C174,-113 162,-101 147,-105 C130,-109 112,-130 106,-146 C99,-158 97,-171 104,-180 Z', c0.light, { shade: c0.shade, dx: -3, dy: -9, lw: 3, inside: (c) => { c.fillStyle = c0.muzzle; dot(c, 164, -112, 18, 15, .3); if (coat === 'gir') { c.fillStyle = c0.spot; dot(c, 138, -178, 8, 13, -.4); } } });
    cel(g, 'M104,-182 C86,-212 98,-248 126,-258 C112,-240 110,-214 121,-186 Z', '#e9d3b0', { shade: '#9b8290', dx: -3, dy: -4 });
    cel(g, 'M112,-243 C116,-250 120,-255 126,-258 C120,-250 117,-243 116,-236 Z', '#ff5a4d', { lw: 2.5 });
    if (c0.long) cel(g, new Path2D(`M108,-172 C92,-178 74,-160 ${70 - m.sway * 5},-128 C84,-126 104,-144 112,-160 Z`), c0.ear, { shade: '#7b3040', dx: -3, dy: -4 });
    else cel(g, new Path2D(`M106,-172 C92,-184 70,-178 ${60 - m.sway * 4},-162 C76,-150 98,-152 110,-160 Z`), c0.ear, { shade: '#d99aa5', dx: -2, dy: -5 });
    eye(g, 131, -157, 7.4, m.blink, '#6b3b2a');
    g.fillStyle = '#ffd9cf'; g.globalAlpha = .7; dot(g, 164, -118, 3.4, 4); g.globalAlpha = 1;
    line(g, 'M150,-106 C156,-104 160,-105 164,-108', INK, 2.6);
    g.restore();
    line(g, 'M96,-158 C104,-136 108,-112 104,-92', INK, 9); line(g, 'M96,-158 C104,-136 108,-112 104,-92', '#2aa7c9', 5);
    cel(g, 'M94,-92 C94,-104 114,-104 114,-92 L118,-76 L90,-76 Z', '#ffc93c', { shade: '#d9822b', dx: -3, dy: -2, lw: 2.6 });
    g.fillStyle = INK; dot(g, 104, -73, 4);
  }

  function dog(g, m, coat) {
    const [li, sh, wh] = coat === 'white' ? ['#fff5ea', '#c9b6cc', '#ffffff'] : ['#e8a35a', '#aa623f', '#fff3df'];
    const s = m.step, w = m.walk, leg = (x, p, c) => { const a = Math.sin(p) * .75 * w; limb(g, x, -32, a, 15, a - Math.max(0, Math.cos(p)) * .8 * w, 14, 10, c, wh, 5); };
    g.save(); g.translate(0, -Math.abs(Math.sin(s)) * 5 * w);
    tube(g, new Path2D(`M-42,-50 C-62,-58 ${-66 + m.wag * 8},-88 ${-48 + m.wag * 10},-90 C${-38 + m.wag * 10},-90 ${-38 + m.wag * 8},-78 ${-46 + m.wag * 8},-77`), 9, li);
    leg(36, s + 2.6, sh); leg(-28, s + 3.6, sh); leg(28, s, li); leg(-36, s + 1, li);
    cel(g, 'M-48,-50 C-46,-64 -24,-63 0,-59 C14,-57 24,-62 34,-74 L60,-62 C56,-44 48,-30 36,-27 C10,-23 -16,-29 -30,-26 C-46,-28 -50,-40 -48,-50 Z', li, { shade: sh, dx: -2, dy: -9, inside: (c) => { c.fillStyle = wh; dot(c, 46, -42, 14, 20, .3); } });
    cel(g, 'M56,-98 L64,-122 L72,-94 Z', sh);
    cel(g, 'M28,-82 C30,-104 58,-108 70,-94 C78,-90 88,-84 92,-77 C94,-66 82,-61 70,-61 C54,-55 30,-60 28,-82 Z', li, { shade: sh, dx: -2, dy: -8, inside: (c) => { c.fillStyle = wh; dot(c, 82, -66, 22, 11, .1); } });
    cel(g, 'M34,-94 L32,-122 L54,-102 Z', li, { inside: (c) => { c.fillStyle = '#f5a7a0'; c.fill(P('M38,-98 L37,-113 L48,-101 Z')); } });
    g.fillStyle = INK; dot(g, 90, -78, 6, 4.6);
    cel(g, 'M70,-66 C74,-56 84,-54 85,-66 Z', '#ff6f7d', { lw: 2.4 });
    eye(g, 62, -84, 5.4, m.blink, '#7a4526');
    g.fillStyle = 'rgba(255,120,110,.5)'; dot(g, 54, -72, 6, 3.6);
    line(g, 'M34,-66 C38,-58 46,-54 54,-54', INK, 9); line(g, 'M34,-66 C38,-58 46,-54 54,-54', '#e23f4c', 5.5);
    g.restore();
  }

  function rabbit(g, m, coat) {
    const [li, sh, inn] = coat === 'brown' ? ['#c48a5c', '#805046', '#f3b3a6'] : ['#ffffff', '#c3bfe0', '#ffb6c0'];
    const t = m.twitch * 5;
    cel(g, new Path2D(`M22,-56 C${20 - t},-84 ${28 - t},-104 ${36 - t},-102 C42,-98 38,-74 32,-56 Z`), sh);
    g.fillStyle = '#ffffff'; dot(g, -34, -16, 9); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    cel(g, 'M-34,-10 C-40,-38 -14,-52 8,-42 C24,-36 32,-18 30,-2 L-26,0 C-32,0 -34,-4 -34,-10 Z', li, { shade: sh, dx: -3, dy: -8 });
    line(g, 'M-22,-4 C-26,-20 -12,-28 0,-20', sh, 3);
    cel(g, 'M-20,0 C-22,-8 4,-9 6,0 Z', li, { lw: 2.6 }); cel(g, 'M18,0 C18,-8 36,-8 36,0 Z', li, { lw: 2.6 });
    cel(g, 'M2,-46 C2,-66 26,-70 38,-58 C48,-48 46,-32 32,-28 C14,-24 2,-30 2,-46 Z', li, { shade: sh, dx: -2, dy: -6 });
    cel(g, new Path2D(`M8,-60 C${-2 - t},-84 ${2 - t},-108 ${12 - t},-108 C22,-104 22,-78 20,-62 Z`), li, { inside: (c) => { c.fillStyle = inn; dot(c, 10 - t * .7, -83, 3.6, 17, -.05); } });
    eye(g, 29, -48, 5.6, m.blink, '#b0405a');
    g.fillStyle = '#ff7f92'; dot(g, 43, -42, 3, 2.3); g.fillStyle = 'rgba(255,120,140,.5)'; dot(g, 24, -37, 5, 3);
  }

  /* ---------- People on the cart ---------- */
  function driver(g, m) { // hip at 0,0
    limb(g, 4, -6, 1.35, 34, .15, 32, 17, '#fff6e6', '#7a4a3a', 9);
    cel(g, 'M-20,2 C-26,-24 -20,-54 -6,-60 L14,-60 C26,-50 26,-22 22,4 Z', '#fffaf0', { shade: '#c9c0de', dx: -5, dy: -5, inside: (c) => { c.fillStyle = '#d8344a'; c.fillRect(-30, -10, 60, 8); } });
    cel(g, 'M-6,-74 L10,-74 L10,-56 L-6,-56 Z', '#a5643f', { lw: 2.6 });
    cel(g, 'M-15,-92 C-16,-110 20,-112 22,-94 C24,-80 16,-68 6,-68 C-6,-68 -14,-78 -15,-92 Z', '#c98253', { shade: '#965539', dx: -4, dy: -5 });
    line(g, 'M8,-78 C12,-82 18,-82 22,-77', INK, 6);
    eye(g, 13, -90, 3.6, m.blink); line(g, 'M8,-98 C11,-100 15,-100 18,-98', INK, 3);
    cel(g, 'M-20,-96 C-26,-118 -4,-128 10,-124 C28,-122 30,-106 25,-98 C10,-106 -8,-104 -20,-96 Z', '#f0403f', { shade: '#a51f4a', dx: -3, dy: -6, inside: (c) => { c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; c.stroke(P('M-22,-104 C-6,-116 14,-116 28,-106')); c.stroke(P('M-14,-116 C0,-124 14,-122 26,-114')); } });
    cel(g, new Path2D(`M-18,-100 C-30,-94 ${-36 - m.sway * 5},-80 ${-32 - m.sway * 7},-68 C-24,-74 -18,-86 -14,-96 Z`), '#f0403f', { shade: '#a51f4a', dx: -2, dy: -4, lw: 2.6 });
    limb(g, 4, -48, .75, 24, 1.45, 24, 12, '#fffaf0'); g.fillStyle = '#c98253'; dot(g, 45, -28, 6); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
  }

  function child(g, m) { // seated on the back edge, facing us and waving
    const sw = m.sway;
    limb(g, -7, -4, -.1 + sw * .15, 17, -.2 + sw * .3, 16, 9, '#d5925f', '#d8344a', 6); limb(g, 9, -4, .1 - sw * .15, 17, .1 - sw * .3, 16, 9, '#d5925f', '#d8344a', 6);
    cel(g, new Path2D(`M-14,-62 C-26,-50 ${-28 - sw * 3},-34 ${-24 - sw * 5},-24 C-16,-28 -10,-44 -8,-58 Z`), '#2f2140'); cel(g, new Path2D(`M16,-62 C28,-50 ${30 - sw * 3},-34 ${26 - sw * 5},-24 C18,-28 12,-44 10,-58 Z`), '#2f2140');
    cel(g, 'M-22,2 C-18,-18 -14,-34 -8,-40 L10,-40 C16,-34 20,-18 24,2 Z', '#ffcc3d', { shade: '#e98a2a', dx: -4, dy: -3, inside: (c) => { c.fillStyle = '#e23f4c'; c.fillRect(-30, -6, 60, 5); } });
    limb(g, -10, -34, -1.75, 22, -2.75 + sw * .4, 25, 8, '#d5925f'); limb(g, 12, -34, .5, 14, .1, 13, 8, '#d5925f');
    cel(g, 'M-22,-66 C-24,-92 26,-94 24,-66 C24,-48 12,-42 1,-42 C-10,-42 -22,-48 -22,-66 Z', '#e0a06c', { shade: '#b87148', dx: -3, dy: -5 });
    cel(g, 'M-26,-60 C-32,-98 34,-100 28,-60 C24,-66 22,-74 18,-79 C14,-72 6,-72 2,-80 C-4,-70 -14,-70 -17,-76 C-20,-72 -24,-66 -26,-60 Z', '#3c2a52', { inside: (c) => { c.strokeStyle = '#7d63a6'; c.lineWidth = 4; c.stroke(P('M-14,-85 C-6,-91 8,-91 16,-85')); } });
    eye(g, -9, -62, 5, m.blink, '#8a4b2c'); eye(g, 11, -62, 5, m.blink, '#8a4b2c');
    cel(g, 'M-5,-53 C-2,-45 6,-45 8,-53 Z', '#c2334a', { lw: 2.2 });
    g.fillStyle = 'rgba(255,100,90,.45)'; dot(g, -16, -54, 4.5, 3); dot(g, 18, -54, 4.5, 3);
    g.fillStyle = '#e23f4c'; dot(g, -24 - sw * 5, -27, 5); dot(g, 26 - sw * 5, -27, 5);
  }

  function wheel(g, x, y, r, turn, rim, spoke) {
    g.save(); g.translate(x, y);
    g.lineWidth = r * .2 + 5; g.strokeStyle = INK; g.beginPath(); g.arc(0, 0, r * .9, 0, TAU); g.stroke();
    g.lineWidth = r * .2; g.strokeStyle = rim; g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(0, 0, r * .93, 3.5, 5); g.stroke();
    g.rotate(turn); g.lineCap = 'round';
    for (let i = 0; i < 10; i++) { g.rotate(TAU / 10); g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.moveTo(r * .2, 0); g.lineTo(r * .78, 0); g.stroke(); g.strokeStyle = spoke; g.lineWidth = 5.5; g.stroke(); }
    g.fillStyle = '#ffc93c'; dot(g, 0, 0, r * .24); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.fillStyle = '#d8344a'; dot(g, 0, 0, r * .1);
    g.restore();
  }

  /* Name board. The post stands at 130,230 in a 260 x 236 picture. */
  function board(kind, name, local, k) {
    return sprite(260, 236, k, (g) => {
      [62, 198].forEach((x) => cel(g, new Path2D(`M${x - 7},60 L${x + 7},60 L${x + 8},230 L${x - 8},230 Z`), '#a8703f', { shade: '#6b3d38', dx: -5, dy: 0 }));
      cel(g, 'M18,34 L240,26 L246,136 L12,142 Z', '#e9b56c', { shade: '#a9683f', dx: -3, dy: -7, lw: 4, inside: (c) => { c.strokeStyle = 'rgba(120,66,44,.4)'; c.lineWidth = 3; c.stroke(P('M10,72 L250,64')); c.stroke(P('M10,106 L250,100')); } });
      g.save(); g.translate(129, 86); g.rotate(-.03); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const word = (text, y, size, color) => { do { g.font = `800 ${size}px "Baloo Bhai 2", "Nirmala UI", "Trebuchet MS", sans-serif`; size -= 2; } while (g.measureText(text).width > 196 && size > 12); g.strokeStyle = INK; g.lineWidth = 7; g.strokeText(text, 0, y); g.fillStyle = color; g.fillText(text, 0, y); };
      if (local) { word(name, -20, 40, '#fffdf6'); word(local, 26, 34, '#ffd257'); } else word(name, 3, 46, '#fffdf6');
      g.restore();
      g.save(); g.translate(236, 34); g.rotate(.25); g.scale(.27, .27); fruit(g, kind, 12); g.restore();
    });
  }

  /* The crates picked up so far. load = list of fruit kinds. */
  function crates(g, load) {
    load.slice(0, 5).forEach((kind, i) => {
      const x = i < 3 ? -68 + i * 50 : -43 + (i - 3) * 50;
      g.save(); g.translate(0, i < 3 ? 0 : -40);
      for (let j = 0; j < 7; j++) { g.save(); g.translate(x - 17 + (j % 4) * 12 + (j > 3 ? 6 : 0), -127 - (j > 3 ? 10 : 0)); g.scale(.1, .1); g.rotate(j * .7 - 1.6); fruit(g, kind, 22); g.restore(); }
      cel(g, new Path2D(`M${x - 25},-126 L${x + 25},-126 L${x + 22},-92 L${x - 22},-92 Z`), '#e2ad6a', { shade: '#a86a45', dx: -3, dy: -3, inside: (c) => { c.strokeStyle = 'rgba(94,50,44,.6)'; c.lineWidth = 2.5; c.strokeRect(x - 30, -114, 60, 11); } });
      g.restore();
    });
  }

  /* Ground below the axle is 0,0. load = the painted crates, or nothing. */
  function cart(g, m, load) {
    wheel(g, 8, -54, 48, m.turn + .3, '#7f4430', '#b06a3f');
    tube(g, 'M70,-72 C130,-78 180,-104 292,-128', 9, '#8d5733');
    g.save(); g.translate(0, Math.sin(m.step * 2 + 1) * 1.6 * m.walk);
    if (load) g.drawImage(load.c, -98, -200, load.w, load.h);
    g.save(); g.translate(-94, -92); child(g, m); g.restore();
    g.save(); g.translate(84, -98); driver(g, m); g.restore();
    line(g, 'M129,-128 C180,-136 240,-168 330,-190', INK, 2.6);
    cel(g, 'M-116,-98 L104,-98 L116,-74 L-108,-74 Z', '#2b8fb5', { shade: '#1c5b88', dx: 0, dy: -7, lw: 3.4, inside: (c) => {
      for (let i = 0; i < 11; i++) { const x = -98 + i * 20; c.fillStyle = i % 2 ? '#ffc93c' : '#ff5a4d'; c.beginPath(); c.moveTo(x - 8, -77); c.lineTo(x, -93); c.lineTo(x + 8, -77); c.fill(); c.fillStyle = '#ffffff'; dot(c, x + 10, -90, 2.6); }
    } });
    cel(g, 'M56,-74 L116,-74 L104,-58 L68,-58 Z', '#8d5733');
    g.restore();
    wheel(g, -8, -48, 48, m.turn, '#c2482f', '#f29c3b');
  }

  function tractor(g, m) { // facing right
    const j = m.shake * .8;
    const tyre = (x, r, hub, turn) => { g.save(); g.translate(x, -r); g.rotate(turn); cel(g, new Path2D(`M${r},0 A${r},${r} 0 1 1 ${-r},0 A${r},${r} 0 1 1 ${r},0 Z`), '#4a4260', { lw: 4 }); g.strokeStyle = '#2f2748'; g.lineWidth = r * .13; for (let i = 0; i < 14; i++) { g.rotate(TAU / 14); g.beginPath(); g.moveTo(r * .76, 0); g.lineTo(r * .95, r * .1); g.stroke(); } g.fillStyle = hub; dot(g, 0, 0, r * .56); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke(); g.fillStyle = '#fff2c4'; dot(g, 0, 0, r * .2); g.stroke(); g.fillStyle = INK; for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); dot(g, r * .39, 0, r * .05); } g.restore(); };
    g.save(); g.translate(0, j);
    tube(g, 'M-92,-120 L-88,-222', 6, '#4a4260'); tube(g, 'M16,-112 L6,-222', 6, '#4a4260');
    g.save(); g.translate(-42, -112); driver(g, m); g.restore();
    line(g, 'M14,-116 L2,-142', INK, 6); line(g, 'M-10,-146 L12,-138', INK, 7);
    cel(g, 'M-118,-224 C-114,-236 26,-236 34,-222 L30,-214 L-112,-214 Z', '#ffc93c', { shade: '#e0812b', dx: 0, dy: -8, lw: 3.4 });
    tube(g, 'M66,-120 L66,-166', 7, '#6c6488');
    cel(g, 'M4,-72 L8,-118 C40,-128 90,-128 116,-120 C126,-114 128,-88 124,-66 L4,-58 Z', '#ee3f38', { shade: '#a01c44', dx: -3, dy: -20, lw: 3.6, inside: (c) => { c.fillStyle = '#ffffff'; c.fillRect(20, -104, 74, 7); c.fillStyle = '#5a1532'; for (let i = 0; i < 4; i++) c.fillRect(102, -108 + i * 10, 30, 5); c.fillStyle = 'rgba(255,255,255,.65)'; c.fillRect(20, -120, 70, 5); } });
    g.fillStyle = '#fff6c9'; dot(g, 122, -110, 9, 10); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    cel(g, 'M-128,-84 C-122,-128 -40,-134 -8,-92 L-8,-66 L-24,-66 C-34,-104 -96,-104 -112,-78 Z', '#ee3f38', { shade: '#a01c44', dx: -3, dy: -7, lw: 3.6 });
    g.restore();
    tyre(-66, 54, '#ffc93c', m.turn); tyre(98, 31, '#ffc93c', m.turn * 2);
  }

  /* ---------- Farmhouse with a round Kutchi bhunga beside it. Ground at y = 470, picture 940 x 480 ---------- */
  const HOUSE = { w: 940, h: 480, windows: [[128, 344, 34], [492, 344, 34], [310, 360, 44], [832, 372, 20], [704, 384, 34]], bulbs: [] };
  for (let i = 0; i <= 12; i++) { const u = i / 12; HOUSE.bulbs.push([20 + u * 580, 292 + Math.sin(u * Math.PI * 3) ** 2 * 14]); }
  for (let i = 1; i <= 6; i++) { const u = i / 7; HOUSE.bulbs.push([598 + u * 150, 270 + u * -30 + Math.sin(u * Math.PI) * 44]); }

  function house(k) {
    const R = rng(8);
    return sprite(HOUSE.w, HOUSE.h, k, (g) => {
      const roof = (x1, x2, x3, x4, y1, y2, rows) => { // tiled slope, x1..x2 along the top, x3..x4 along the bottom
        const p = new Path2D(`M${x1},${y1} L${x2},${y1} L${x4},${y2} L${x3},${y2} Z`);
        cel(g, p, '#d9583a', { lw: 4, inside: (c) => {
          for (let r = 0; r < rows; r++) {
            const u = r / rows, y = y1 + (y2 - y1) * u, l = x1 + (x3 - x1) * u, rr = x2 + (x4 - x2) * u, n = 34;
            for (let i = 0; i <= n; i++) { const x = l + (rr - l) * i / n, w = (rr - l) / n, hh = (y2 - y1) / rows; c.fillStyle = ['#ee7a48', '#e2633f', '#d44f38', '#f59158'][Math.floor(R() * 4)]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + hh * .7); c.arc(x + w / 2, y + hh * .7, w / 2, 0, Math.PI); c.fill(); c.strokeStyle = 'rgba(96,24,54,.42)'; c.lineWidth = 1.6; c.stroke(); }
          }
          const s = c.createLinearGradient(x1, 0, x4, 0); s.addColorStop(0, 'rgba(255,226,130,.25)'); s.addColorStop(.5, 'rgba(255,226,130,0)'); s.addColorStop(1, 'rgba(60,16,80,.32)'); c.fillStyle = s; c.fillRect(0, y1, 700, y2 - y1);
        } });
      };
      // Walls
      cel(g, 'M56,196 L566,196 L566,452 L56,452 Z', '#fff1d8', { lw: 4, inside: (c) => { c.fillStyle = '#cdbbd9'; c.fillRect(50, 270, 530, 56); c.fillStyle = '#e8d6dc'; c.fillRect(50, 326, 530, 24); c.fillStyle = '#c4573f'; c.fillRect(50, 418, 530, 40); c.fillStyle = '#fff1d8'; for (let i = 0; i < 26; i++) { const x = 60 + i * 20; c.beginPath(); c.moveTo(x, 450); c.lineTo(x + 9, 426); c.lineTo(x + 18, 450); c.fill(); } } });
      const win = (x, y) => { cel(g, new Path2D(`M${x - 34},${y - 38} L${x + 34},${y - 38} L${x + 34},${y + 32} L${x - 34},${y + 32} Z`), '#2b8fb5', { lw: 3.4 }); cel(g, new Path2D(`M${x - 24},${y - 28} L${x + 24},${y - 28} L${x + 24},${y + 24} L${x - 24},${y + 24} Z`), '#31406e', { lw: 2.6 }); g.strokeStyle = '#8fd0e2'; g.lineWidth = 4; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 13, y - 26); g.lineTo(x + i * 13, y + 22); g.stroke(); } };
      win(128, 344); win(492, 344);
      cel(g, 'M262,304 L358,304 L358,452 L262,452 Z', '#8d4a2e', { lw: 3.6 });
      cel(g, 'M272,314 L309,314 L309,450 L272,450 Z', '#2497ad', { shade: '#17607f', dx: -4, dy: 0, lw: 3 }); cel(g, 'M311,314 L348,314 L348,450 L311,450 Z', '#2497ad', { shade: '#17607f', dx: -4, dy: 0, lw: 3 });
      g.strokeStyle = '#0f4c68'; g.lineWidth = 2.6; [[279, 324], [318, 324]].forEach(([x]) => { g.strokeRect(x, 324, 23, 50); g.strokeRect(x, 384, 23, 56); });
      g.fillStyle = '#ffc93c'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(258 + i * 11.6, 304); g.lineTo(264 + i * 11.6, 322); g.lineTo(269.6 + i * 11.6, 304); g.fill(); }
      // Lippan mirror work
      const lippan = (x, y, r) => { g.strokeStyle = '#c4573f'; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.fillStyle = i % 2 ? '#c4573f' : '#2b8fb5'; dot(g, x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72, r * .12); } g.fillStyle = '#9ed9ee'; dot(g, x, y, r * .3); g.strokeStyle = '#c4573f'; g.stroke(); };
      lippan(214, 366, 27); lippan(406, 366, 27);
      roof(84, 536, 20, 600, 84, 208, 7);
      cel(g, 'M78,78 L542,78 L548,94 L72,94 Z', '#b13e38', { lw: 3.6 });
      roof(30, 590, 2, 620, 208, 284, 4);
      // Veranda
      [26, 164, 246, 374, 456, 594].forEach((x) => { cel(g, new Path2D(`M${x - 8},284 L${x + 8},284 L${x + 6},300 L${x + 7},440 L${x + 11},456 L${x - 11},456 L${x - 7},440 L${x - 6},300 Z`), '#b87345', { shade: '#6f3c38', dx: -5, dy: 0, lw: 3 }); g.fillStyle = '#ffc93c'; g.fillRect(x - 7, 306, 14, 5); });
      cel(g, 'M0,454 L620,454 L626,472 L-6,472 Z', '#e6c9a8', { shade: '#a98292', dx: 0, dy: -7, lw: 3.6 });
      // Clay pots
      [[86, 454, 1], [112, 456, .8], [548, 455, .95]].forEach(([x, y, s]) => { g.save(); g.translate(x, y); g.scale(s, s); cel(g, 'M-8,-34 C-24,-26 -24,-2 -8,0 L8,0 C24,-2 24,-26 8,-34 L10,-40 L-10,-40 Z', '#e07a45', { shade: '#9b3f3f', dx: -5, dy: -4 }); g.strokeStyle = '#fff1d8'; g.lineWidth = 2.4; g.stroke(P('M-17,-20 C-6,-15 6,-15 17,-20')); g.restore(); });
      // Bhunga
      cel(g, 'M652,276 L870,276 L880,470 L642,470 Z', '#c2583d', { shade: '#7c2c42', dx: -46, dy: 0, lw: 4, inside: (c) => {
        c.fillStyle = '#fff1d8'; c.fillRect(630, 306, 270, 6); c.fillRect(630, 336, 270, 6); c.fillRect(630, 440, 270, 5);
        for (let i = 0; i < 16; i++) { const x = 646 + i * 16; c.beginPath(); c.moveTo(x, 334); c.lineTo(x + 7, 315); c.lineTo(x + 14, 334); c.fill(); c.beginPath(); c.arc(x + 7, 454, 6, 0, TAU); c.fill(); }
        c.fillStyle = '#9ed9ee'; for (let i = 0; i < 16; i++) { dot(c, 645 + i * 16, 321, 2.8); dot(c, 653 + i * 16, 454, 3); }
      } });
      cel(g, 'M676,470 L676,372 C676,346 732,346 732,372 L732,470 Z', '#fff1d8', { lw: 3.4 }); cel(g, 'M683,470 L683,376 C683,356 725,356 725,376 L725,470 Z', '#3b2648', { lw: 3 });
      cel(g, 'M812,352 L852,352 L852,392 L812,392 Z', '#fff1d8', { lw: 3 }); cel(g, 'M819,359 L845,359 L845,385 L819,385 Z', '#31406e', { lw: 2.6 });
      lippan(772, 390, 24);
      cel(g, 'M612,300 C660,232 712,150 754,98 L770,98 C812,150 862,232 912,300 C860,318 664,318 612,300 Z', '#e8b45c', { shade: '#9c6148', dx: -42, dy: -4, lw: 4, inside: (c) => { for (let i = 0; i < 150; i++) { const u = R(), a = (R() - .5) * 2; const y = 110 + u * 196, x = 762 + a * (8 + u * 146); c.strokeStyle = R() > .5 ? 'rgba(255,240,170,.6)' : 'rgba(110,60,50,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + a * 13, y + 18); c.stroke(); } c.strokeStyle = 'rgba(110,60,50,.55)'; c.lineWidth = 4; c.stroke(P('M700,176 C730,186 794,186 826,176')); c.stroke(P('M656,240 C710,256 814,256 868,240')); } });
      cel(g, 'M750,102 C748,82 776,82 774,102 Z', '#d8344a', { lw: 3 });
      // Tulsi planter and a cot
      cel(g, 'M908,470 L908,430 L936,430 L936,470 Z', '#fff1d8', { shade: '#c9b6cc', dx: -6, dy: 0, lw: 3 }); cluster(g, rng(3), 921, 414, 20, ['#1b5f40', '#2f8347', '#5cab4c', '#a5d666'], 4.4, .5, null, 1.6);
      tube(g, 'M396,456 L396,428 M478,456 L478,428', 5, '#8d5733'); tube(g, 'M388,430 L486,430', 7, '#8d5733'); g.strokeStyle = '#ff5a4d'; g.lineWidth = 3; for (let i = 0; i < 11; i++) { g.beginPath(); g.moveTo(394 + i * 8, 427); g.lineTo(400 + i * 8, 433); g.stroke(); }
      // Wire for the lamps
      g.strokeStyle = 'rgba(43,33,64,.7)'; g.lineWidth = 2; g.beginPath(); HOUSE.bulbs.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      HOUSE.bulbs.forEach(([x, y]) => { g.fillStyle = '#ffe9a6'; dot(g, x, y + 4, 4.4, 5.4); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(); });
    });
  }

  /* ---------- The farmhouse door you look through at the start ---------- */
  function doorway(W, H, o, k) { // o = opening {x, y, w, h}
    return sprite(W, H, k, (g) => {
      const c = g.createLinearGradient(0, 0, W, H); c.addColorStop(0, '#a83f2e'); c.addColorStop(.5, '#8c2c2c'); c.addColorStop(1, '#5c1c33');
      g.fillStyle = c; g.fillRect(0, 0, W, H);
      const R = rng(12), white = '#ffeeda';
      const mirror = (x, y, r) => { g.fillStyle = white; dot(g, x, y, r * 1.45); const m = g.createLinearGradient(x - r, y - r, x + r, y + r); m.addColorStop(0, '#ffffff'); m.addColorStop(.45, '#9fd4ee'); m.addColorStop(1, '#4f7fc0'); g.fillStyle = m; dot(g, x, y, r); g.strokeStyle = 'rgba(70,20,50,.55)'; g.lineWidth = 1.6; g.stroke(); };
      const flower = (x, y, r) => { g.strokeStyle = white; g.lineWidth = r * .07; [1, .8].forEach((q) => { g.beginPath(); g.arc(x, y, r * q, 0, TAU); g.stroke(); }); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; mirror(x + Math.cos(a) * r * .9, y + Math.sin(a) * r * .9, r * .045); } for (let i = 0; i < 8; i++) { g.save(); g.translate(x, y); g.rotate(i * TAU / 8); g.strokeStyle = white; g.lineWidth = r * .06; g.beginPath(); g.moveTo(r * .18, 0); g.quadraticCurveTo(r * .44, -r * .22, r * .72, 0); g.quadraticCurveTo(r * .44, r * .22, r * .18, 0); g.stroke(); g.restore(); const a = i * TAU / 8; mirror(x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .45, r * .06); } mirror(x, y, r * .13); };
      const side = o.x, unit = Math.max(64, Math.min(130, side * .4));
      if (side > 110) { for (let y = unit * 1.15, i = 0; y < H + unit; y += unit * 2.3, i++) { flower(side * .46, y, unit * .92); flower(W - side * .46, y, unit * .92); for (let j = 0; j < 5; j++) { mirror(side * .46 + (j - 2) * unit * .36, y + unit * 1.15, unit * .05); mirror(W - side * .46 + (j - 2) * unit * .36, y + unit * 1.15, unit * .05); } } }
      if (o.y > 90) for (let x = W / 2 % (o.y * .84) - o.y; x < W + o.y; x += o.y * .84) if (side <= 110 || (x > side && x < W - side)) flower(x, o.y * .4, o.y * .3);
      // Raised zigzag border round the opening
      const b = 20, saw = (x, y, dx, dy, n) => { g.fillStyle = white; for (let i = 0; i < n; i++) { const px = x + dx * i, py = y + dy * i; g.beginPath(); if (dx) { g.moveTo(px, py); g.lineTo(px + dx / 2, py - 16); g.lineTo(px + dx, py); } else { g.moveTo(px, py); g.lineTo(px - 16 * Math.sign(W / 2 - x), py + dy / 2); g.lineTo(px, py + dy); } g.fill(); } };
      saw(o.x - 34, o.y - 38, 22, 0, Math.ceil((o.w + 68) / 22)); saw(o.x - 38, o.y - 30, 0, 22, 60); saw(o.x + o.w + 38, o.y - 30, 0, 22, 60);
      // Carved wooden frame
      const frame = new Path2D(); frame.rect(o.x - b - 10, o.y - b - 12, o.w + b * 2 + 20, H); frame.rect(o.x, o.y, o.w, H);
      const wood = g.createLinearGradient(o.x - b, 0, o.x + o.w + b, 0); wood.addColorStop(0, '#c57b45'); wood.addColorStop(.06, '#8f4f34'); wood.addColorStop(.94, '#7c3f35'); wood.addColorStop(1, '#4e2438');
      g.fillStyle = wood; g.fill(frame, 'evenodd'); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(frame);
      g.fillStyle = '#ffc05a'; for (let x = o.x + 16; x < o.x + o.w; x += 34) dot(g, x, o.y - 16, 7); for (let y = o.y + 20; y < H; y += 34) { dot(g, o.x - 15, y, 7); dot(g, o.x + o.w + 15, y, 7); }
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(o.x, o.y, o.w, H); g.globalCompositeOperation = 'source-over';
      g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(o.x, o.y, o.w, H);
      // Toran: marigolds and mango leaves over the door
      const n = Math.max(7, Math.round(o.w / 62)), leaf = FRUIT.mango.leaf;
      for (let i = 0; i <= n; i++) { const x = o.x + o.w * i / n, dip = Math.sin(i / n * Math.PI * 4) ** 2 * 8; bigLeaf(g, x, o.y + dip, 60 + R() * 12, 13, Math.PI / 2 + (R() - .5) * .24, leaf); }
      for (let i = 0; i <= n * 4; i++) { const x = o.x + o.w * i / (n * 4), y = o.y + 7 + Math.abs(Math.sin(i / 4 * Math.PI)) * 9; g.fillStyle = i % 2 ? '#ff8a1c' : '#ffc42e'; dot(g, x, y, 10); g.strokeStyle = '#a63f1e'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(255,255,255,.4)'; dot(g, x - 3, y - 3, 3); }
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); v.addColorStop(0, 'rgba(30,8,50,0)'); v.addColorStop(1, 'rgba(30,8,50,.62)');
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = v; g.fillRect(0, 0, W, H);
    });
  }

  function doorLeaf(w, h, k) {
    return sprite(w, h, k, (g) => {
      const c = g.createLinearGradient(0, 0, w, 0); c.addColorStop(0, '#1b7f95'); c.addColorStop(1, '#2fa9b8');
      g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
      const n = 4, ph = (h - 40) / n;
      for (let i = 0; i < n; i++) { const y = 24 + i * ph; g.fillStyle = '#14647f'; g.fillRect(30, y, w - 60, ph - 22); g.lineWidth = 4; g.strokeRect(30, y, w - 60, ph - 22); g.fillStyle = '#ffc05a'; for (let a = 0; a < 8; a++) dot(g, w / 2 + Math.cos(a * TAU / 8) * ph * .22, y + ph / 2 - 11 + Math.sin(a * TAU / 8) * ph * .22, ph * .07); g.fillStyle = '#ff6a4d'; dot(g, w / 2, y + ph / 2 - 11, ph * .1); }
    });
  }

  return { TAU, INK, FRUIT, HOUSE, rng, sprite, P, cel, dot, line, tube, eye, fruit, cutFruit, branch, tree, TREES, cloud, wisp, hills, fields, ground, nearGrass, horse, cow, dog, rabbit, board, crates, cart, tractor, house, doorway, doorLeaf };
})();
