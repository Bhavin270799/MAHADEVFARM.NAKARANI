/* Builds the page from content.js. The farm behind it is drawn by farm.js. */
(function () {
  'use strict';

  let data = window.FARM || {};
  let assets = {}; // pictures picked in the editor but not saved yet
  const preview = new URLSearchParams(location.search).has('preview');
  const $ = (id) => document.getElementById(id);
  const src = (path) => assets[path] || path;

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid) el.append(kid);
    return el;
  }

  /* ---------- English and Gujarati. Farm texts are in content.js (the Gujarati ones end in _gu); buttons are here ---------- */
  const WORDS = {
    en: { start: 'Start the ride', fruits: 'Fruits', animals: 'Animals', call: 'Call us', cut: 'Slice it open', whole: 'Make it whole', cow: 'Cows', dog: 'Dogs', rabbit: 'Rabbits', horse: 'Horse', hello: 'Say hello to: ', motion: 'Play with motion', whatsapp: 'WhatsApp us', map: 'Open the map', skip: 'Skip to phone numbers', photo: 'Farm photo', other: 'ગુજરાતી' },
    gu: { start: 'સફર શરૂ કરો', fruits: 'ફળો', animals: 'પ્રાણીઓ', call: 'ફોન કરો', cut: 'કાપીને જુઓ', whole: 'પાછું આખું કરો', cow: 'ગાય', dog: 'કૂતરા', rabbit: 'સસલાં', horse: 'ઘોડો', hello: 'કેમ છો કહો: ', motion: 'ઍનિમેશન ચાલુ કરો', whatsapp: 'WhatsApp કરો', map: 'નકશો ખોલો', skip: 'ફોન નંબર પર જાઓ', photo: 'ખેતરનો ફોટો', other: 'English' },
  };
  let lang = 'en';
  try { if (localStorage.getItem('farm-language') === 'gu') lang = 'gu'; } catch { /* storage can be blocked */ }
  if (['en', 'gu'].includes(new URLSearchParams(location.search).get('lang'))) lang = new URLSearchParams(location.search).get('lang');
  const say = (key) => WORDS[lang][key];
  const text = (obj, key) => (lang === 'gu' && obj[key + '_gu']) || obj[key]; // no Gujarati yet: show the English
  // Names appear in both languages, the chosen one first and larger
  const names = (obj, spare) => (lang === 'gu' && obj.local ? [obj.local, obj.name, 'en'] : [obj.name || spare, obj.local, 'gu']);

  const lead = (text) => text && h('p', { class: 'lead' }, h('span', {}, text));
  const webLink = (url) => (/^https?:\/\//i.test(url || '') ? url : '');
  const digits = (n) => { const d = String(n).replace(/\D/g, ''); return d.length === 10 ? '91' + d : d; };
  const pretty = (n) => String(n).trim().replace(/^(\d{5})(\d{5})$/, '$1 $2');

  const goTo = (id) => {
    const el = $(id);
    if (el) window.scrollTo({ top: Farm.restAt(el), behavior: Farm.motionOn() ? 'smooth' : 'auto' });
  };

  function stop(id, kind, tall, ...kids) {
    return h('section', { class: 'stop ' + kind, id, style: `height:${tall}vh` }, h('div', { class: 'scene' }, h('div', { class: 'inner' }, kids)));
  }

  function build() {
    const farm = data.farm || {}, life = data.life || {}, view = data.view || {}, contact = data.contact || {};
    const fruits = (data.fruits || []).filter((f) => !f.hidden);
    const stops = [];
    document.documentElement.lang = lang;
    const [farmName, farmOther, farmOtherLang] = names(farm, 'Our farm');

    stops.push({ kind: 'door', el: stop('door', 'door', 190,
      h('h1', {}, farmName),
      farmOther && h('p', { class: 'local', lang: farmOtherLang }, farmOther),
      lead(text(farm, 'tagline')),
      h('div', { class: 'buttons' }, h('button', { class: 'btn btn-call', type: 'button', onclick: () => goTo('welcome') }, say('start')))) });

    stops.push({ kind: 'welcome', el: stop('welcome', 'welcome', 200, h('h2', {}, text(farm, 'welcome')), lead(text(farm, 'intro'))) });

    fruits.forEach((f, i) => {
      const slice = h('button', { class: 'btn btn-soft', type: 'button', onclick: () => Farm.slice(i) }, say('cut'));
      const [name, other, otherLang] = names(f, 'New fruit');
      stops.push({ kind: 'fruit', drawing: f.drawing, name: f.name, local: f.local, onCut: (cut) => { slice.textContent = say(cut ? 'whole' : 'cut'); },
        el: stop('fruit-' + (i + 1), 'fruit', 250,
          h('h2', {}, name),
          other && h('p', { class: 'local', lang: otherLang }, other),
          lead(text(f, 'story')),
          f.status && h('p', { class: 'status' }, text(f, 'status')),
          f.photo && h('img', { class: 'fruit-photo', src: src(f.photo), alt: name }),
          h('div', { class: 'buttons' }, slice)) });
    });

    stops.push({ kind: 'life', el: stop('life', 'life', 280,
      h('h2', {}, text(life, 'heading')), lead(text(life, 'text')),
      h('div', { class: 'buttons' }, ['cow', 'dog', 'rabbit', 'horse'].map((kind) =>
        h('button', { class: 'btn btn-soft', type: 'button', 'aria-label': say('hello') + say(kind), onclick: () => Farm.hello(kind) }, say(kind)))),
      (life.photos || []).length > 0 && h('div', { class: 'photos' }, life.photos.map((p, i) => h('img', { src: src(p), alt: `${say('photo')} ${i + 1}` })))) });

    stops.push({ kind: 'view', el: stop('view', 'view', 250, h('h2', {}, text(view, 'heading')), lead(text(view, 'text'))) });

    const phones = (contact.phones || []).filter(Boolean);
    const map = webLink(contact.map), wa = digits(contact.whatsapp || '');
    stops.push({ kind: 'home', el: stop('home', 'home', 200,
      h('h2', {}, text(contact, 'heading')),
      contact.person && h('p', { class: 'person' }, text(contact, 'person')),
      h('ul', { class: 'phones' }, phones.map((n) => h('li', {}, h('a', { href: 'tel:+' + digits(n) }, pretty(n))))),
      lead(text(contact, 'address')),
      (wa || map) && h('div', { class: 'buttons' },
        wa && h('a', { class: 'btn btn-call', href: 'https://wa.me/' + wa, target: '_blank', rel: 'noopener' }, say('whatsapp')),
        map && h('a', { class: 'btn btn-soft', href: map, target: '_blank', rel: 'noopener' }, say('map')))) });

    $('brand').textContent = farmName;
    [['to-fruits', 'fruits'], ['to-life', 'animals'], ['to-home', 'call'], ['motion', 'motion'], ['skip', 'skip'], ['language', 'other']].forEach(([id, key]) => { $(id).textContent = say(key); });
    $('language').lang = lang === 'gu' ? 'en' : 'gu';
    $('to-fruits').hidden = !fruits.length;
    $('ride').replaceChildren(...stops.map((s) => s.el));
    Farm.setStops(stops);
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !$(a.hash.slice(1))) return;
    e.preventDefault();
    goTo(a.hash.slice(1));
    const el = $(a.hash.slice(1));
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  });

  const motion = $('motion');
  const syncMotion = () => { motion.hidden = Farm.motionOn(); };
  motion.addEventListener('click', () => { Farm.allowMotion(); syncMotion(); });

  $('language').addEventListener('click', () => {
    lang = lang === 'gu' ? 'en' : 'gu';
    try { localStorage.setItem('farm-language', lang); } catch { /* lasts until the page closes */ }
    const y = window.scrollY;
    build();
    window.scrollTo(0, y);
  });

  build();
  syncMotion();
  const jump = () => { const el = location.hash.length > 1 && $(location.hash.slice(1)); if (el) window.scrollTo(0, Farm.restAt(el)); };
  if (document.readyState === 'complete') jump(); else window.addEventListener('load', () => setTimeout(jump, 60));

  if (preview) {
    window.addEventListener('message', (e) => {
      if (e.source !== window.parent || !e.data) return;
      if (e.data.type === 'content') {
        const y = window.scrollY;
        data = e.data.content; assets = e.data.assets || {};
        build();
        window.scrollTo(0, y);
      } else if (e.data.type === 'show') {
        const el = $(e.data.id);
        if (el) window.scrollTo(0, Farm.restAt(el));
      }
    });
    window.parent.postMessage({ type: 'preview-ready' }, '*');
  }
})();
