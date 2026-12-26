/* The ride: scrolling moves the cart through the farm and the day from morning to night.
   One "unit" is 1/900 of the screen height on computers. The drawings come from art.js. */
window.Farm = (function () {
  'use strict';

  const A = window.Art, TAU = A.TAU;
  const canvas = document.getElementById('world'), g = canvas.getContext('2d', { alpha: false });
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let forced = false;
  try { forced = localStorage.getItem('farm-motion') === 'on'; } catch { /* storage can be blocked */ }
  const motionOn = () => forced || !reduce.matches;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  let W = 1600, H = 900, S = 1, K = 1, artK = 0, tall = false, base = 900;
  let stops = [], total = 0, trees = [], midTrees = [], animals = [];
  let y = 0, cam = 0, day = 0, walk = 0, openedAt = null, busyUntil = 0;
  let sprites = new Map(), scrolledAt = 0;

  /* Pictures are painted once, the first time they are needed */
  function art(name, make) {
    let s = sprites.get(name);
    if (!s) sprites.set(name, s = make(K));
    return s;
  }
  /* Pictures are painted at their final size and copied pixel for pixel, which keeps slow computers smooth */
  const put = (s, x, py) => {
    const c = s.c, px = Math.round(x * K), qy = Math.round(py * K);
    if (px > canvas.width || px + c.width < 0 || qy > canvas.height || qy + c.height < 0) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, px, qy); g.setTransform(K, 0, 0, K, 0, 0);
  };
  const strip = (s, shift, py) => { for (let x = -(((shift % s.w) + s.w) % s.w); x < W; x += s.w) put(s, x, py); };

  /* Each movement is a short loop of frames, painted once and reused, like cels in an animation */
  const BOX = { cow: [-175, -295, 385, 320], dog: [-85, -135, 190, 155], rabbit: [-52, -118, 118, 132], cart: [-160, -325, 640, 350], tractor: [-140, -245, 290, 262] };
  let painted = 0;
  function puppet(o, kind, look, x, py, k, flip, turn, count, paint) {
    const [bx, by, bw, bh] = BOX[kind], left = flip ? -bx - bw : bx;
    const i = Math.floor((((turn / TAU) % 1) + 1) % 1 * count) % count, name = ['cel', kind, look, k, flip ? 1 : 0, i].join('-');
    if (sprites.has(name) || !o.pic || o.look !== look || painted < 1) {
      if (!sprites.has(name)) painted++;
      o.pic = art(name, (q) => A.sprite(bw * k, bh * k, q, (c) => { c.scale(flip ? -k : k, k); c.translate(flip ? -bx - bw : -bx, -by); paint(c, (i + .5) / count * TAU); }));
      o.look = look;
    }
    put(o.pic, x + left * k, py + by * k);
  }

  const halo = (rgb) => art('halo-' + rgb, () => A.sprite(128, 128, 1, (c) => { const l = c.createRadialGradient(64, 64, 0, 64, 64, 64); l.addColorStop(0, `rgba(${rgb},1)`); l.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = l; c.fillRect(0, 0, 128, 128); }));

  /* ---------- Layout ---------- */
  const TRAVEL = { door: 260, welcome: 1150, fruit: 1800, life: 1900, view: 1700, home: 700 };

  function setStops(list) {
    const old = stops;
    stops = list.map((s, i) => ({ ...s, cut: 0, cutOn: false, byHand: null, cutAt: -1e9, ...(old[i] && old[i].kind === s.kind ? { cutOn: old[i].cutOn, cut: old[i].cut } : {}) }));
    stops.forEach((s) => s.onCut && s.onCut(s.cutOn));
    layout();
  }

  function layout() {
    const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight, s = Math.min(ch / 900, cw / 560), dpr = Math.min(2, window.devicePixelRatio || 1, 1.8 / s);
    S = s;
    W = cw / S; H = ch / S; K = S * dpr; tall = H > W * 1.15; base = H - (tall ? 84 : 0);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    if (K !== artK) { sprites = new Map(); artK = K; }
    sprites.delete('door'); sprites.delete('leaf');

    total = 0;
    const fruits = stops.filter((s) => s.kind === 'fruit').length;
    let n = 0;
    stops.forEach((s) => {
      s.top = s.el.offsetTop; s.height = s.el.offsetHeight; s.start = total; total += s.dist = TRAVEL[s.kind];
      s.day = { door: 0, welcome: .25, fruit: .6 + (n / Math.max(1, fruits)) * 1.3, life: 1.95, view: 2.65, home: 3.45 }[s.kind];
      if (s.kind === 'fruit') n++;
    });
    const last = stops[stops.length - 1];
    if (last) last.height = Math.max(1, last.height - innerHeight);
    plant();
    wake();
    prepare();
  }

  const stopAtCam = (c) => stops.find((s) => c < s.start + s.dist) || stops[stops.length - 1];

  function plant() {
    const R = A.rng(41);
    trees = []; midTrees = []; animals = [];
    if (!stops.length) return;
    const kindFor = (s) => (s.kind === 'fruit' ? (A.TREES[s.drawing] ? s.drawing : 'mango') : s.kind === 'door' || s.kind === 'welcome' ? 'mango' : 'apple');
    for (let x = -120, i = 0; x < total + W * .42; i++) {
      const s = stopAtCam(x - W * .5), kind = kindFor(s), gap = { door: 640, welcome: 560, fruit: 300, life: 560, view: 410, home: 520 }[s.kind];
      trees.push({ kind, x, y: base - (i % 2 ? 222 : 164) - R() * 12, k: (kind === 'pomegranate' ? 1.12 : .98) * (i % 2 ? .84 : 1), v: i % 2 });
      x += gap * (.86 + R() * .3);
    }
    for (let x = -200, i = 0; x < total * .6 + W + 300; x += 118 + R() * 60, i++) midTrees.push({ kind: kindFor(stopAtCam((x - W * .5) / .6)), x, y: base - 312 - (i % 2) * 16, k: i % 2 ? .41 : .48, v: i % 2 });

    const add = (kind, x, py, k, coat, flip) => animals.push({ kind, x, y: py, k, coat, flip, seed: R() * 10, hello: -1e9 });
    const at = (kind) => stops.find((s) => s.kind === kind);
    const w = at('welcome'), l = at('life'), v = at('view'), h = at('home');
    if (w) { add('cow', w.start + W * .5 - 40, base - 176, .86, 'kankrej', true); add('rabbit', w.start + W * .5 + 420, base - 20, 1.15, 'white'); }
    stops.filter((s) => s.kind === 'fruit').forEach((s, i) => { add('rabbit', s.start + W * .7 + 500, base - (i % 2 ? 150 : 22), i % 2 ? .85 : 1.1, i % 2 ? 'brown' : 'white', i % 2 === 0); });
    if (l) {
      const x = l.start + 330 + W * .4;
      add('cow', x - 150, base - 150, 1.18, 'gir', false); add('cow', x + 255, base - 176, 1.1, 'kankrej', true); add('cow', x + 1010, base - 148, 1.2, 'gir', true); add('cow', x + 44, base - 138, .66, 'gir', false);
      add('rabbit', x - 90, base - 16, 1.3, 'white'); add('rabbit', x + 40, base - 6, 1.15, 'brown', true); add('rabbit', x + 150, base - 14, 1.3, 'white', true); add('rabbit', x + 640, base - 10, 1.25, 'brown');
      add('dog', x - 330, base - 44, 1.12, 'white');
    }
    if (v) add('cow', v.start + W * .4 + 1250, base - 180, .95, 'kankrej', false);
    if (h && !tall) add('dog', total + W * .47, base - 138, 1, 'white', true);
    add('dog', 0, base - 34, tall ? .95 : 1.08, 'tan'); animals[animals.length - 1].friend = true;
    trees = trees.filter((q) => !animals.some((a) => a.kind === 'cow' && Math.abs(a.x - q.x) < 185 && q.y > a.y - 30));
    // On phones the tractor and the farmhouse stand further back, so no big tree goes in front of them
    if (tall && v) trees = trees.filter((q) => q.v || (q.x < v.start + 330 && q.x < total - 60));
  }

  /* ---------- Colours of the day: 0 morning, 1 noon, 2 afternoon, 3 sunset, 4 night ---------- */
  const DAY = [
    { top: [38, 116, 218], mid: [112, 186, 242], low: [255, 236, 200], tint: [255, 249, 238] },
    { top: [18, 88, 204], mid: [72, 164, 240], low: [205, 240, 253], tint: [255, 255, 255] },
    { top: [30, 92, 190], mid: [110, 176, 232], low: [255, 228, 164], tint: [255, 243, 212] },
    { top: [52, 52, 148], mid: [214, 92, 140], low: [255, 192, 92], tint: [255, 186, 158] },
    { top: [16, 24, 78], mid: [58, 52, 140], low: [214, 112, 160], tint: [122, 118, 200] },
  ];
  const tone = (key) => { const i = Math.min(3, Math.floor(day)), t = day - i; return DAY[i][key].map((c, j) => mix(c, DAY[i + 1][key][j], t)); };
  const css = (c, a) => `rgba(${c.map((v) => Math.round(clamp(v, 0, 255))).join(',')},${a === undefined ? 1 : a})`;

  /* ---------- Drawing ---------- */
  let effects = [];

  function sky(t) {
    // The whole picture is tinted at the end, so the sky colours are lightened first to come out right
    const tint = tone('tint'), un = (c) => css(c.map((v, i) => v * 255 / tint[i]));
    const hz = base - 400, c = g.createLinearGradient(0, 0, 0, hz);
    c.addColorStop(0, un(tone('top'))); c.addColorStop(.62, un(tone('mid'))); c.addColorStop(1, un(tone('low')));
    g.fillStyle = c; g.fillRect(0, 0, W, H);

    const night = smooth(3.25, 3.95, day);
    if (night > 0) {
      const R = A.rng(4);
      for (let i = 0; i < 130; i++) { const x = R() * W, sy = Math.pow(R(), 1.4) * hz * .86, r = .8 + R() * 1.7; g.globalAlpha = night * (.55 + .45 * Math.sin(t * (1 + R() * 2) + i)); g.fillStyle = '#ffffff'; A.dot(g, x, sy, r); }
      g.globalAlpha = night; g.fillStyle = '#ffffff'; A.dot(g, W * (tall ? .84 : .57), H * (tall ? .5 : .17), 34);
      g.globalAlpha = 1;
    }
    const sun = sunAt();
    if (sun.a > 0) { g.globalAlpha = sun.a; g.fillStyle = day > 2.3 ? '#fff3b0' : '#ffffff'; A.dot(g, sun.x, sun.y, sun.r); g.globalAlpha = 1; }

    const drift = motionOn() ? t * 5 : 0, slip = cam / Math.max(1, total) * 385;
    g.globalAlpha = .85;
    put(art('wisp1', (k) => A.wisp(k, 2)), W * .08 - slip * .5, H * .1); put(art('wisp2', (k) => A.wisp(k, 6)), W * .66 - slip * .4, H * .2);
    g.globalAlpha = 1;
    const big = art('cloud1', (k) => A.cloud(860, 470, 3, k)), two = art('cloud2', (k) => A.cloud(520, 230, 8, k)), three = art('cloud3', (k) => A.cloud(380, 160, 14, k));
    const lap = W + 1100, wrap = (x) => ((x + 900) % lap + lap) % lap - 900;
    put(three, wrap(W * .3 - slip * .7 + drift * .7), hz - 190); put(two, wrap(W * .02 - slip * .8 + drift * .8), hz - 170);
    put(big, wrap(W * (tall ? .95 : .57) - slip + drift), hz - (tall ? 440 : 420)); put(two, wrap(W * 1.12 - slip * .9 + drift * .9), hz - 200);
  }

  function sunAt() {
    if (day < 2.3) return { x: W * mix(.1, .4, day / 2.3), y: H * .09, r: 30, a: 1 };
    const q = smooth(2.3, 3.3, day);
    return { x: W * (tall ? .3 : .49), y: mix(H * .2, base - 470, q) + smooth(3.2, 3.8, day) * 130, r: mix(30, 66, q), a: 1 };
  }

  const fontReady = () => (document.fonts && document.fonts.check('800 20px "Baloo Bhai 2"') ? 'web' : 'plain');
  const treePic = (kind, v, q) => art(`tree-${kind}-${v}-${q}`, (k) => A.tree(kind, v + 1, k * q));

  const branchPic = (kind, q) => art('branch-' + kind, (k) => A.branch(kind, k * q));
  const wholePic = (kind, q) => art('whole-' + kind, (k) => A.sprite(250, 280, k * q, (c) => { c.translate(125, 135); A.fruit(c, kind, 6); }));
  const halfPic = (kind, q) => art('half-' + kind, (k) => A.sprite(250, 280, k * q, (c) => { c.translate(125, 135); A.cutFruit(c, kind); }));
  const housePic = (q) => art('house', (k) => A.house(k * q));

  /* Paint what comes later in the ride while nobody is scrolling */
  function prepare() {
    clearTimeout(prepare.timer);
    const jobs = [];
    trees.forEach((o) => jobs.push([`tree-${o.kind}-${o.v}-${o.k}`, () => treePic(o.kind, o.v, o.k)]));
    midTrees.forEach((o) => jobs.push([`tree-${o.kind}-${o.v}-${o.k}`, () => treePic(o.kind, o.v, o.k)]));
    stops.filter((s) => s.kind === 'fruit').forEach((s) => { const kind = A.TREES[s.drawing] ? s.drawing : 'mango', p = heroPlace(s); jobs.push(['branch-' + kind, () => branchPic(kind, p.bk)], ['whole-' + kind, () => wholePic(kind, p.fk)], ['half-' + kind, () => halfPic(kind, p.fk)]); });
    jobs.push(['house', () => housePic(housePlace().k)]);
    const next = () => {
      const job = jobs.find(([name]) => !sprites.has(name));
      if (!job) return;
      if (performance.now() - scrolledAt > 350 && !document.hidden) job[1]();
      prepare.timer = setTimeout(next, 180);
    };
    prepare.timer = setTimeout(next, 2300);
  }

  function land(t) {
    strip(art('hills', A.hills), cam * .1, base - 610);
    for (let i = 0; i < 4; i++) { // wind turbines on the hills
      const x = 300 + i * 620 - ((cam * .13) % 2480) + (i * 620 + 300 - (cam * .13) % 2480 < -100 ? 2480 : 0), ty = base - 470 - (i % 2) * 22, k = .8 + (i % 2) * .25;
      g.strokeStyle = '#f4f8ff'; g.lineCap = 'round'; g.lineWidth = 3.4 * k; g.beginPath(); g.moveTo(x, ty + 90); g.lineTo(x, ty - 26 * k); g.stroke();
      g.lineWidth = 3 * k;
      for (let b = 0; b < 3; b++) { const a = b * TAU / 3 + i + (motionOn() ? t * .7 : cam * .004); g.beginPath(); g.moveTo(x, ty - 26 * k); g.lineTo(x + Math.cos(a) * 40 * k, ty - 26 * k + Math.sin(a) * 40 * k); g.stroke(); }
    }
    strip(art('far', (k) => A.fields(k, 5, ['#bfe3a0', '#8fd07a', '#e9e98c', '#a6dc84', '#7cc47c'], 130, 46)), cam * .3, base - 452);
    strip(art('mid', (k) => A.fields(k, 17, ['#b9e070', '#83c653', '#f0dc74', '#9ad65c', '#69b852', '#dcec86'], 170, 26)), cam * .6, base - 412);
    midTrees.forEach((m) => { const x = m.x - cam * .6; if (x > -110 && x < W + 110) { const s = treePic(m.kind, m.v, m.k); shade(x, m.y, s.w * m.k * .4, 7); put(s, x - s.w * m.k / 2, m.y - s.h * m.k + 3); } });
    g.fillStyle = '#3d9242'; g.fillRect(0, base - 40, W, H);
    strip(art('ground', A.ground), cam, base - 330);
  }

  const shade = (x, py, rx, ry) => { g.fillStyle = 'rgba(18,58,84,.34)'; A.dot(g, x, py, rx, ry); };

  function mood(a, t) { // what one animal is doing right now
    const on = motionOn(), hi = (performance.now() - a.hello) / 1000, jump = on && hi < 1 ? Math.abs(Math.sin(hi * Math.PI * 2)) * (1 - hi) * 34 : 0;
    const s = a.seed;
    return { step: t * 3 + s, walk: 0, sway: on ? Math.sin(t * 1.7 + s) : 0, wag: on ? Math.sin(t * (hi < 2 ? 18 : 9) + s) : 0, nod: on ? Math.sin(t * .9 + s) : 0, twitch: on ? Math.max(0, Math.sin(t * 2.3 + s * 3)) ** 8 : 0, blink: hi < 1.4 || (on && (t + s) % 4.2 < .14), jump, hi, time: t, turn: 0 };
  }

  const HELLO = { en: { cow: 'Moo!', dog: 'Woof!', rabbit: 'Hop!', horse: 'Neigh!' }, gu: { cow: 'ભાં!', dog: 'ભાઉ!', rabbit: 'કૂદકો!', horse: 'હણહણ!' } };
  const words = () => HELLO[document.documentElement.lang] || HELLO.en;
  const TOP = { cow: 228, dog: 124, rabbit: 116, horse: 305 };
  let hits = [], bubbles = [];

  function drawAnimal(a, t) {
    let x = a.x - cam, py = a.y, m = mood(a, t);
    if (a.friend) { x = cartAt().x + (tall ? 330 : 520); m.walk = walk; m.step = cam * .06; x += motionOn() ? Math.sin(t * .8) * 12 : 0; }
    if (x < -260 || x > W + 260) return;
    if (a.kind === 'rabbit' && motionOn() && m.hi > 1) m.jump = Math.max(0, Math.sin(t * 2.2 + a.seed * 4)) ** 6 * 10;
    shade(x, py, { cow: 118, dog: 44, rabbit: 32 }[a.kind] * a.k, { cow: 15, dog: 7, rabbit: 6 }[a.kind] * a.k);
    const going = m.walk > .15, speed = { cow: 1.7, dog: m.hi < 2 ? 18 : 9, rabbit: 2.3 }[a.kind];
    puppet(a, a.kind, [a.coat, going ? 'go' : 'stay', m.blink ? 'blink' : ''].join('-'), x, py - m.jump, a.k, a.flip, going ? m.step : motionOn() ? t * speed + a.seed : a.seed, going ? 10 : 8, (c, q) => {
      const s = Math.sin(q);
      A[a.kind](c, { step: q, walk: going ? 1 : 0, sway: s, wag: s, nod: s, twitch: Math.max(0, s) ** 6, blink: m.blink }, a.coat);
    });
    const wide = { cow: 125, dog: 60, rabbit: 40 }[a.kind] * a.k, high = { cow: 215, dog: 105, rabbit: 95 }[a.kind] * a.k;
    hits.push({ x1: x - wide, x2: x + wide, y1: py - high, y2: py + 10, go: () => sayHello(a) });
    if (m.hi < 1.9) bubbles.push({ x: x + (a.flip ? -1 : 1) * (a.kind === 'cow' ? 110 : 30) * a.k, y: py - TOP[a.kind] * a.k - 12 - m.jump, text: words()[a.kind], age: m.hi });
  }

  const smallTractor = {}, bigTractor = {};
  const cartState = { kind: 'horse', hello: -1e9, seed: 2 };
  function cartAt() {
    const h = stops[stops.length - 1], q = h ? smooth(h.start - 250, total - 60, cam) : 0;
    return tall ? { x: 138, y: base - 62, k: .96 } : { x: mix(W * .57, 196, q), y: base - 62, k: 1.1 };
  }

  function drawCart(t) {
    const c = cartAt(), m = mood(cartState, t);
    m.walk = walk; m.step = cam * .036; m.turn = cam / 48; m.sway = motionOn() ? Math.sin(t * 2.1) * .8 : Math.sin(cam * .02) * .5;
    const load = stops.filter((s) => s.kind === 'fruit' && cam > s.start + s.dist * .42).map((s) => s.drawing);
    shade(c.x + 10, c.y + 2, 128 * c.k, 13); shade(c.x + 296 * c.k, c.y + 2, 104 * c.k, 11);
    const crates = load.length ? art('load-' + load.join('-'), (k) => A.sprite(170, 110, k * c.k, (q) => { q.translate(98, 200); A.crates(q, load); })) : null;
    const going = walk > .1, look = [load.join('+'), going ? 'go' : 'stay', m.blink ? 'blink' : ''].join('-');
    puppet(cartState, 'cart', look, c.x, c.y - m.jump * .5, c.k, false, going || !motionOn() ? m.step : t * 2.1, going ? 14 : 8, (q, u) => {
      // The wheel has ten spokes, so moving on six of them per step loops without a jump
      const w = { step: going ? u : 1, walk: going ? 1 : 0, turn: going ? u * .6 : .2, sway: Math.sin(u) * .8, blink: m.blink };
      q.save(); q.translate(296, 0); A.horse(q, w); q.restore(); A.cart(q, w, crates);
    });
    hits.push({ x1: c.x + 190 * c.k, x2: c.x + 460 * c.k, y1: c.y - 290 * c.k, y2: c.y, go: () => sayHello(cartState) });
    if (m.hi < 1.9) bubbles.push({ x: c.x + 420 * c.k, y: c.y - TOP.horse * c.k, text: words().horse, age: m.hi });
    if (motionOn() && walk > .3 && Math.random() < .35) puff(c.x - 30 + Math.random() * 40, c.y - 4, -30);
  }

  function puff(x, py, vx) { effects.push({ type: 'dust', x: x + cam, y: py, vx, r: 6 + Math.random() * 9, t0: performance.now(), life: 900 }); }

  function drawTractor(t, far) {
    const v = stops.find((s) => s.kind === 'view'), w = stops.find((s) => s.kind === 'welcome');
    const roll = (c, q) => A.tractor(c, { turn: q / 2, shake: Math.sin(q * 3), sway: Math.sin(q), blink: false });
    if (far) { // a small one, busy in the far field
      if (!w) return;
      const x = W * .95 - (cam - w.start) * .42;
      if (x > -100 && x < W + 100) { puppet(smallTractor, 'tractor', 'far', x, base - 296, .42, true, motionOn() ? t * 3 : -cam * .02, 8, roll); }
      return;
    }
    if (!v) return;
    const p = cam - v.start, py = base - (tall ? 236 : 141), k = tall ? .72 : 1.02;
    const X = W * .3 + (p - v.dist * .42) * .38 + Math.max(0, p - v.dist * .66) * 1.1;
    if (X < -260 || X > W + 260) return;
    shade(X, py + 2, 170 * k, 15);
    puppet(bigTractor, 'tractor', 'near', X, py, k, false, cam * .05 + (motionOn() ? t * 2 : 0), 10, roll);
    if (motionOn() && Math.random() < .14) effects.push({ type: 'smoke', x: X + 66 * k + cam, y: py - 172 * k, vx: -14, r: 7, t0: performance.now(), life: 1300 });
  }

  function housePlace() { const k = tall ? .6 : .92; return { k, x: total + (tall ? -6 : W * .43) - cam, y: base - (tall ? 226 : 132) - 470 * k }; }

  function drawHouse() {
    const p = housePlace();
    if (p.x > W || !stops.length) return;
    [['mango', -30, 1.15, 0], ['chiku', 700, 1.2, 1]].forEach(([kind, x, k, v]) => { const s = treePic(kind, v, k * p.k); put(s, p.x + x * p.k, p.y + (452 - s.h * k) * p.k); });
    shade(p.x + 470 * p.k, p.y + 472 * p.k, 500 * p.k, 16);
    put(housePic(p.k), p.x, p.y);
  }

  /* Big fruit on its branch, and the slice */
  function heroPlace(s) {
    const p = s.p, enter = smooth(-.24, .05, p), leave = smooth(.62, .84, p);
    const bk = tall ? .6 : 1, fk = tall ? .74 : 1.12;
    return { x: W - 500 * bk + (1 - enter) * W * .75, y: (tall ? H * .615 : 372) - leave * 760, bk, fk, seen: p > -.24 && p < .84 };
  }

  function drawHero(s, t, now) {
    const h = heroPlace(s);
    if (!h.seen) return;
    const kind = A.TREES[s.drawing] ? s.drawing : 'mango', swing = motionOn() ? Math.sin(t * 1.1) * .045 : 0, since = (now - s.cutAt) / 1000;
    const shine = art('shine', (k) => A.sprite(660 * h.fk, 660 * h.fk, k, (c) => { const r = 330 * h.fk, l = c.createRadialGradient(r, r, 10, r, r, r); l.addColorStop(0, 'rgba(255,250,205,.85)'); l.addColorStop(.4, 'rgba(255,246,190,.34)'); l.addColorStop(1, 'rgba(255,246,190,0)'); c.fillStyle = l; c.fillRect(0, 0, r * 2, r * 2); }));
    put(shine, h.x - 330 * h.fk, h.y - 330 * h.fk);

    if (s.cutOn && motionOn() && since < .75) { // speed lines
      const R = A.rng(Math.floor(since * 24) + 3);
      g.globalAlpha = 1 - since / .75; g.fillStyle = '#ffffff';
      for (let i = 0; i < 46; i++) { const a = R() * TAU, near = 170 + R() * 90, far = 420 + R() * 420, w = .008 + R() * .022; g.beginPath(); g.moveTo(h.x + Math.cos(a) * near, h.y + Math.sin(a) * near); g.lineTo(h.x + Math.cos(a - w) * far, h.y + Math.sin(a - w) * far); g.lineTo(h.x + Math.cos(a + w) * far, h.y + Math.sin(a + w) * far); g.fill(); }
      g.globalAlpha = 1;
    }

    put(branchPic(kind, h.bk), h.x - 260 * h.bk, h.y - 114 * h.fk - 246 * h.bk);

    const whole = wholePic(kind, h.fk), half = halfPic(kind, h.fk);
    const place = (pic, dx, dy, a, k) => { g.save(); g.translate(h.x + dx * h.fk, h.y + dy * h.fk); g.rotate(a); g.scale(h.fk * k, h.fk * k); g.drawImage(pic.c, -125, -135, 250, 280); g.restore(); };
    if (s.cut < .02) {
      g.save(); g.translate(h.x, h.y - 114 * h.fk); g.rotate(swing); g.translate(-h.x, -(h.y - 114 * h.fk)); place(whole, 0, 0, 0, 1); g.restore();
    } else {
      const e = 1 - Math.pow(1 - s.cut, 3), over = 1 + Math.sin(s.cut * Math.PI) * .12;
      place(whole, 78 * e, 14 * e, .3 * e + swing, .92 * over); place(half, -70 * e, 30 * e, -.24 * e + swing, over);
    }
    // Sparkles
    const R = A.rng(kind.length + 2);
    for (let i = 0; i < 7; i++) {
      const a = R() * TAU, d = (150 + R() * 70) * h.fk, q = motionOn() ? Math.max(0, Math.sin(t * (1.2 + R()) + i * 2)) : .8, r = (9 + R() * 12) * q;
      star(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * .9, r);
    }
    hits.unshift({ x1: h.x - 120 * h.fk, x2: h.x + 120 * h.fk, y1: h.y - 130 * h.fk, y2: h.y + 130 * h.fk, go: () => slice(stops.filter((q) => q.kind === 'fruit').indexOf(s)) });
  }

  function star(x, py, r) {
    if (r < .6) return;
    g.fillStyle = '#ffffff'; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8, q = i % 2 ? r * .22 : r; g.lineTo(x + Math.cos(a) * q, py + Math.sin(a) * q); }
    g.fill();
  }

  function drawSlash(s, now) {
    const q = (now - s.cutAt) / 330;
    if (!s.cutOn || q < 0 || q > 1 || !motionOn()) return;
    const h = heroPlace(s), len = 330 * h.fk, w = 17 * (1 - q) * h.fk, from = smooth(.25, 1, q), to = smooth(0, .5, q);
    g.save(); g.translate(h.x, h.y); g.rotate(-.95);
    g.fillStyle = '#ffffff'; g.shadowColor = '#ffe27a'; g.shadowBlur = 26 * K;
    const a = mix(-len, len, from), b = mix(-len, len, to);
    g.beginPath(); g.moveTo(a, 0); g.quadraticCurveTo((a + b) / 2, -w, b, 0); g.quadraticCurveTo((a + b) / 2, w, a, 0); g.fill();
    g.restore();
    if (q < .35) { g.globalAlpha = .5 * (1 - q / .35); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }

  function setCut(s, on) {
    if (s.cutOn === on) return;
    s.cutOn = on;
    if (on) {
      s.cutAt = performance.now();
      if (motionOn()) { const h = heroPlace(s), c = A.FRUIT[s.drawing] || A.FRUIT.mango; for (let i = 0; i < 22; i++) { const a = Math.random() * TAU, v = 160 + Math.random() * 380; effects.push({ type: 'juice', x: h.x + cam, y: h.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, r: 4 + Math.random() * 8, color: i % 3 ? c.skin : c.flesh, t0: s.cutAt + 90, life: 900 }); } }
    }
    if (!motionOn()) s.cut = on ? 1 : 0;
    if (s.onCut) s.onCut(on);
  }

  function slice(i) {
    const s = stops.filter((q) => q.kind === 'fruit')[i];
    if (!s) return;
    s.byHand = !s.cutOn; setCut(s, s.byHand); keepBusy(1300);
  }

  function drawEffects(now) {
    effects = effects.filter((e) => now - e.t0 < e.life);
    effects.forEach((e) => {
      const q = (now - e.t0) / e.life, sec = Math.max(0, now - e.t0) / 1000;
      if (q < 0) return;
      if (e.type === 'juice') { g.fillStyle = e.color; g.strokeStyle = A.INK; g.lineWidth = 2; A.dot(g, e.x - cam + e.vx * sec, e.y + e.vy * sec + 620 * sec * sec, e.r * (1 - q * .7)); g.stroke(); } else { g.globalAlpha = (1 - q) * .6; g.fillStyle = e.type === 'dust' ? '#fbe3b8' : '#ffffff'; A.dot(g, e.x - cam + e.vx * sec, e.y - sec * (e.type === 'dust' ? 18 : 46), e.r * (1 + q * 2)); g.globalAlpha = 1; }
    });
  }

  /* Leaves and petals by day, fireflies at night */
  function air(t, night) {
    const R = A.rng(99), on = motionOn();
    for (let i = 0; i < 26; i++) {
      const x0 = R() * (W + 200), y0 = R() * H, sp = 18 + R() * 34, ph = R() * 9, sz = 5 + R() * 6;
      const x = (((x0 - cam * (.5 + R() * .8) + (on ? t * sp : 0)) % (W + 200)) + W + 200) % (W + 200) - 100, py = ((y0 + (on ? t * sp * .55 : 0)) % (H + 40)) - 20;
      if (night > .6) continue;
      g.save(); g.translate(x, py + Math.sin(t + ph) * 12); g.rotate(ph + (on ? t * .9 : 0)); g.globalAlpha = .9 * (1 - night);
      g.fillStyle = ['#ffd1dc', '#fff4b8', '#b9e26a', '#ffffff'][i % 4]; g.beginPath(); g.moveTo(-sz, 0); g.quadraticCurveTo(0, -sz * .8, sz, 0); g.quadraticCurveTo(0, sz * .8, -sz, 0); g.fill();
      g.restore();
    }
  }

  function rays() { // sunlight falling across the orchard
    const a = (1 - smooth(2.6, 3.2, day)) * .15;
    if (a <= 0) return;
    g.save();
    for (let i = 0; i < 4; i++) {
      const x = ((i * 430 - cam * .22) % (W + 700) + W + 700) % (W + 700) - 350, w = 60 + (i % 3) * 46;
      const c = g.createLinearGradient(0, H * .05, 0, base - 90); c.addColorStop(0, `rgba(255,246,190,${a})`); c.addColorStop(1, 'rgba(255,246,190,0)');
      g.fillStyle = c; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w * 2.1 + 330, base - 60); g.lineTo(x + 260, base - 60); g.fill();
    }
    g.restore();
  }

  function light(t) { // tint everything for the hour, then add glow on top
    const tint = tone('tint');
    if (Math.min(...tint) < 248) { g.globalCompositeOperation = 'multiply'; g.fillStyle = css(tint); g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'screen';
    const sun = sunAt(), dusk = smooth(2.2, 3.1, day) * (1 - smooth(3.3, 3.9, day)), r = mix(420, 1150, dusk);
    const c = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, r), a = mix(.5, .8, dusk) * (1 - smooth(3.3, 3.9, day));
    c.addColorStop(0, `rgba(255,${Math.round(mix(248, 206, dusk))},${Math.round(mix(214, 120, dusk))},${a})`); c.addColorStop(.3, `rgba(255,${Math.round(mix(236, 130, dusk))},${Math.round(mix(180, 90, dusk))},${a * .36})`); c.addColorStop(1, 'rgba(255,120,90,0)');
    if (a > .01) { g.fillStyle = c; g.fillRect(sun.x - r, sun.y - r, r * 2, r * 2); }

    const night = smooth(3.2, 3.85, day);
    if (night > 0) {
      const glow = (x, py, rr, q, col) => { g.globalAlpha = q * night; g.drawImage(halo(col || '255,206,110').c, x - rr, py - rr, rr * 2, rr * 2); g.globalAlpha = 1; };
      const p = housePlace();
      if (p.x < W + 200) {
        A.HOUSE.windows.forEach(([x, wy, sz]) => { const px = p.x + x * p.k, py = p.y + wy * p.k; g.fillStyle = `rgba(255,190,84,${night * .85})`; if (sz === 34 && x < 600) g.fillRect(px - 24 * p.k, py - 28 * p.k, 48 * p.k, 52 * p.k); glow(px, py, sz * 5.4 * p.k, .62); });
        A.HOUSE.bulbs.forEach(([x, by], i) => { const px = p.x + x * p.k, py = p.y + (by + 4) * p.k; glow(px, py, 34 * p.k, .85); g.fillStyle = `rgba(255,246,206,${night * (motionOn() ? .8 + .2 * Math.sin(t * 3 + i) : 1)})`; A.dot(g, px, py, 5 * p.k); });
      }
      const mx = W * (tall ? .84 : .57), my = H * (tall ? .5 : .17); glow(mx, my, 190, .5, '190,206,255'); g.fillStyle = `rgba(255,250,232,${night * .8})`; A.dot(g, mx, my, 34);
      const R = A.rng(31), n = tall ? 22 : 38;
      for (let i = 0; i < n; i++) { const x = R() * W, py = base - 20 - R() * 330, q = motionOn() ? Math.max(0, Math.sin(t * (.8 + R()) + i * 1.7)) : .7; glow(x + (motionOn() ? Math.sin(t * .6 + i) * 24 : 0), py + (motionOn() ? Math.cos(t * .5 + i * 2) * 14 : 0), 15, q, '222,255,120'); }
    }
    g.globalCompositeOperation = 'source-over';
  }

  function drawBubbles() {
    bubbles.forEach((b) => {
      const k = motionOn() ? Math.min(1, b.age * 7) * (1 + Math.max(0, .2 - b.age) * 1.4) : 1, x = clamp(b.x, 80, W - 80), py = Math.max(60, b.y);
      g.save(); g.translate(x, py); g.scale(k, k); g.rotate(-.05);
      g.font = '800 34px "Baloo Bhai 2", "Nirmala UI", "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(b.text).width / 2 + 28;
      const p = new Path2D(); p.ellipse(0, 0, w, 32, 0, .72 * Math.PI, 2.6 * Math.PI); p.lineTo(-8, 58); p.closePath();
      g.fillStyle = '#ffffff'; g.fill(p); g.strokeStyle = A.INK; g.lineWidth = 4.5; g.lineJoin = 'round'; g.stroke(p);
      g.fillStyle = A.INK; g.fillText(b.text, 0, 4);
      g.restore();
    });
  }

  function drawDoor(now) {
    const s = stops[0];
    if (!s || s.kind !== 'door' || s.p > .72) return;
    const o = tall ? { x: W * .075, y: H * .115, w: W * .85 } : { x: W * .13, y: H * .125, w: W * .74 };
    const q = smooth(0, .66, s.p), z = 1 + q * q * 3.4, cy = H * .56;
    const swing = motionOn() && openedAt !== null ? smooth(250, 1900, now - openedAt) : 1, open = mix(0, 1.34, swing);
    g.save(); g.globalAlpha = 1 - smooth(.52, .7, s.p);
    g.translate(W / 2, cy); g.scale(z, z); g.translate(-W / 2, -cy);
    const lw = o.w / 2, lh = H - o.y + 40, leaf = art('leaf', (k) => A.doorLeaf(lw, lh, Math.min(k, 1.2)));
    [[o.x, 1], [o.x + o.w, -1]].forEach(([x, dir]) => {
      const c = Math.max(.03, Math.cos(open)), skew = Math.sin(open) * .09 * dir;
      g.save(); g.translate(x, o.y); g.transform(c * dir, skew * lw / Math.max(lw * c, 1) * c, 0, 1, 0, 0); g.drawImage(leaf.c, 0, 0, lw, lh);
      g.fillStyle = `rgba(24,10,56,${.42 * Math.sin(open)})`; g.fillRect(0, 0, lw, lh); g.restore();
    });
    const d = art('door', (k) => A.doorway(W, H, o, k));
    if (z < 1.002) put(d, 0, 0); else g.drawImage(d.c, 0, 0, W, H);
    g.restore();
  }

  function draw(now) {
    const t = now / 1000;
    g.setTransform(K, 0, 0, K, 0, 0);
    hits = []; bubbles = []; painted = 0;
    const night = smooth(3.2, 3.85, day);
    sky(t); land(t);
    const things = [...trees.map((o) => ({ y: o.y, go: () => {
      const x = o.x - cam; if (x < -260 || x > W + 260) return;
      const s = treePic(o.kind, o.v, o.k);
      shade(x + 26, o.y - 2, s.w * o.k * .46, 17); put(s, x - s.w * o.k / 2, o.y - s.h * o.k + 6);
    } })), ...animals.map((a) => ({ y: a.y, go: () => drawAnimal(a, t) })), { y: base - 296, go: () => drawTractor(t, true) }, { y: base - (tall ? 236 : 141), go: () => drawTractor(t) }, { y: base - (tall ? 226 : 150), go: drawHouse }, { y: base - 62, go: () => drawCart(t) }];
    stops.forEach((s, i) => {
      if (s.kind !== 'fruit' || !s.name) return;
      const q = tall ? .8 : 1, x = s.start + W * .3 - 130 - cam;
      if (x > W || x < -270) return;
      things.push({ y: base - 139, go: () => { shade(x + 130 * q, base - 140, 96 * q, 8); put(art(['board', s.drawing, s.name, s.local, fontReady()].join('-'), (k) => A.board(A.TREES[s.drawing] ? s.drawing : 'mango', s.name, s.local, k * q)), x, base - 140 - 230 * q); } });
    });
    things.sort((a, b) => a.y - b.y).forEach((o) => o.go());
    drawEffects(now); rays();
    strip(art('near', A.nearGrass), cam * 1.45, H - (tall ? 150 : 118));
    stops.forEach((s) => { if (s.kind === 'fruit') drawHero(s, t, now); });
    air(t, night); light(t);
    stops.forEach((s) => { if (s.kind === 'fruit') drawSlash(s, now); });
    drawBubbles(); drawDoor(now);
  }

  /* ---------- Movement ---------- */
  let frame = 0, before = 0;
  function tick(now) {
    frame = 0;
    if (!stops.length) return;
    const dt = Math.min(.05, (now - before) / 1000 || .016); before = now;
    if (openedAt === null) openedAt = now;
    const want = window.scrollY, on = motionOn(), old = cam;
    y = on && Math.abs(want - y) < innerHeight * 2.5 ? mix(y, want, 1 - Math.exp(-dt * 9)) : want;
    if (Math.abs(want - y) < .3) y = want;
    stops.forEach((s) => { s.p = (y - s.top) / s.height; });
    const s = [...stops].reverse().find((q) => q.p >= 0) || stops[0], i = stops.indexOf(s), p = clamp(s.p, 0, 1);
    cam = s.start + p * s.dist;
    day = mix(s.day, stops[i + 1] ? stops[i + 1].day : 4, p);
    walk = on ? mix(walk, Math.min(1, Math.abs(cam - old) / dt / 170), 1 - Math.exp(-dt * 8)) : .8;
    stops.forEach((q) => {
      if (q.kind !== 'fruit') return;
      if (q.p < -.2 || q.p > .84) q.byHand = null;
      setCut(q, q.byHand === null ? q.p > .34 && q.p < .84 : q.byHand);
      q.cut = on ? clamp(q.cut + (q.cutOn ? (now - q.cutAt > 110 ? dt * 3.4 : 0) : -dt * 5), 0, 1) : q.cutOn ? 1 : 0;
    });
    document.documentElement.classList.toggle('at-door', stops[0].p < .5);
    draw(now);
    if (!document.hidden && (on || now < busyUntil)) wake();
  }
  function wake() { if (!frame) frame = requestAnimationFrame(tick); }
  function keepBusy(ms) { busyUntil = performance.now() + ms; wake(); }

  function sayHello(a) { a.hello = performance.now(); keepBusy(2100); }

  function hello(kind) {
    if (kind === 'horse') { sayHello(cartState); return; }
    const c = cam + W / 2, all = animals.filter((a) => a.kind === kind).sort((a, b) => (a.friend ? 0 : Math.abs(a.x - c)) - (b.friend ? 0 : Math.abs(b.x - c)));
    all.slice(0, kind === 'dog' ? 1 : 3).forEach((a, i) => { if (motionOn()) setTimeout(() => sayHello(a), i * 160); else sayHello(a); });
  }

  /* Where to stop scrolling so that a chapter is nicely in view */
  function restAt(el) {
    const s = stops.find((q) => q.el === el);
    if (!s || s.kind === 'door') return 0;
    if (s.kind === 'home') return document.documentElement.scrollHeight - innerHeight;
    return s.top + s.height * (s.kind === 'fruit' ? .2 : s.kind === 'view' ? .42 : .24);
  }

  const unit = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / S, (e.clientY - r.top) / S]; };
  const hitAt = (e) => { const [x, py] = unit(e); return hits.find((h) => x > h.x1 && x < h.x2 && py > h.y1 && py < h.y2); };
  canvas.addEventListener('click', (e) => { const h = hitAt(e); if (h) h.go(); });
  canvas.addEventListener('pointermove', (e) => { canvas.style.cursor = hitAt(e) ? 'pointer' : ''; });
  window.addEventListener('scroll', () => { scrolledAt = performance.now(); wake(); }, { passive: true });
  window.addEventListener('resize', () => { clearTimeout(layout.timer); layout.timer = setTimeout(layout, 120); });
  document.addEventListener('visibilitychange', wake);
  reduce.addEventListener('change', wake);

  return { setStops, slice, hello, restAt, motionOn, wake, allowMotion() { forced = true; try { localStorage.setItem('farm-motion', 'on'); } catch { /* works until the page closes */ } wake(); } };
})();
