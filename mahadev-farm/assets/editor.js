/* The form editor. It changes only the copy of the site on your own computer:
   Save writes content.js, plus any new pictures, into the website folder you pick. */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const data = structuredClone(window.FARM || {});
  const newFiles = new Map(); // path -> { blob, url } picked but not saved yet
  let folder = null;
  let dirty = false;
  let current = 'farm';
  const openItems = new WeakSet();

  /* ---------- What can be edited. To add a field, add a line here and show it in main.js ---------- */
  const SECTIONS = [
    { key: 'farm', title: 'Farm', show: 'door', fields: [
      { key: 'name', label: 'Farm name' },
      { key: 'local', label: 'Farm name in Gujarati' },
      { key: 'tagline', label: 'One line about the farm' },
      { key: 'welcome', label: 'Morning headline' },
      { key: 'intro', label: 'Text under it', type: 'long' },
    ] },
    { key: 'fruits', title: 'Fruits', show: 'fruit-1', list: true, add: 'Add fruit', name: 'name', fallback: 'New fruit',
      hint: 'Each fruit gets its own field on the cart tour, in the order of this list.',
      blank: () => ({ name: '', local: '', story: '', status: 'On sale now', drawing: 'apple', photo: '', hidden: false }),
      fields: [
        { key: 'name', label: 'Fruit name' },
        { key: 'local', label: 'Name in Gujarati' },
        { key: 'story', label: 'About it', type: 'long', hint: 'One or two short sentences.' },
        { key: 'status', label: 'Red label', hint: 'For example: On sale now, Coming in May, Sold out. Leave empty for no label.' },
        { key: 'drawing', label: 'Drawing', type: 'choice', options: { apple: 'Apple', orange: 'Orange', mango: 'Mango', pomegranate: 'Pomegranate', chiku: 'Chiku' }, hint: 'The trees and the big fruit people can slice.' },
        { key: 'photo', label: 'Your own photo', type: 'image', hint: 'Optional.' },
        { key: 'hidden', label: 'Hide this fruit from the site', type: 'check' },
      ] },
    { key: 'life', title: 'Animals', show: 'life', fields: [
      { key: 'heading', label: 'Headline' },
      { key: 'text', label: 'Text under it' },
      { key: 'photos', label: 'Photos of your farm', type: 'images', hint: 'Optional.' },
    ] },
    { key: 'view', title: 'Sunset', show: 'view', fields: [
      { key: 'heading', label: 'Headline' },
      { key: 'text', label: 'Text under it' },
    ] },
    { key: 'contact', title: 'Contact', show: 'home', fields: [
      { key: 'heading', label: 'Headline' },
      { key: 'person', label: 'Who to call' },
      { key: 'phones', label: 'Phone numbers', type: 'lines', hint: 'One per line. People on a phone can tap a number to call it.' },
      { key: 'whatsapp', label: 'WhatsApp number', hint: 'Adds a WhatsApp button. Leave empty for no button.' },
      { key: 'address', label: 'Address' },
      { key: 'map', label: 'Google Maps link', hint: 'In Google Maps, find the farm, press Share and paste the link here. Leave empty for no button.' },
    ] },
  ];

  // These texts can also be written in Gujarati. An empty box shows the English on the Gujarati page.
  const BOTH = ['tagline', 'welcome', 'intro', 'story', 'status', 'heading', 'text', 'person', 'address'];
  SECTIONS.forEach((s) => { s.fields = s.fields.flatMap((f) => (BOTH.includes(f.key) ? [f, { key: f.key + '_gu', label: f.label + ' (Gujarati)', type: f.type }] : [f])); });

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'open') el[k] = v;
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid) el.append(kid);
    return el;
  }

  function changed() {
    dirty = true;
    $('status').textContent = 'Unsaved changes';
    clearTimeout(changed.timer);
    changed.timer = setTimeout(sendPreview, 150);
  }

  /* ---------- Files ---------- */
  const slug = (s) => s.toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'file';

  const readUrl = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

  // Large pictures are shrunk so the site loads fast. GIFs are kept as they are so they still move.
  async function shrink(file) {
    if (file.type === 'image/gif') return { blob: file, ending: 'gif' };
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.85));
    return { blob, ending: blob.type === 'image/webp' ? 'webp' : 'png' };
  }

  async function addFile(file) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    let out;
    try { out = await shrink(file); } catch { throw new Error(`"${file.name}" could not be opened as a picture. Use a JPG, PNG, WebP or GIF.`); }
    const path = `images/${slug(file.name)}-${id}.${out.ending}`;
    newFiles.set(path, { blob: out.blob, url: await readUrl(out.blob) });
    return path;
  }

  function pick(many, done) {
    const input = h('input', { type: 'file', accept: 'image/*' });
    input.multiple = many;
    input.addEventListener('change', async () => {
      const paths = [];
      for (const f of input.files) {
        try { paths.push(await addFile(f)); } catch (err) { toast(err.message); }
      }
      if (paths.length) { done(paths); changed(); drawForm(); }
    });
    input.click();
  }

  const src = (path) => (newFiles.has(path) ? newFiles.get(path).url : path);

  /* ---------- Form ---------- */
  let ids = 0;

  function field(obj, f) {
    const id = 'f' + (++ids);
    const label = h('label', { for: id }, f.label);
    const title = h('span', { class: 'label' }, f.label);
    const hint = f.hint && h('p', { class: 'hint', id: id + 'h' }, f.hint);
    const about = f.hint ? id + 'h' : null;
    const set = (v) => { obj[f.key] = v; changed(); };

    switch (f.type) {
      case 'check':
        return h('div', { class: 'field' }, h('label', { class: 'check' },
          h('input', { type: 'checkbox', checked: !!obj[f.key], onchange: (e) => set(e.target.checked) }), f.label), hint);

      case 'long':
        return h('div', { class: 'field' }, label, hint,
          h('textarea', { id, rows: 3, 'aria-describedby': about, value: obj[f.key] || '', oninput: (e) => set(e.target.value) }));

      case 'lines':
        return h('div', { class: 'field' }, label, hint,
          h('textarea', { id, rows: 3, 'aria-describedby': about, value: (obj[f.key] || []).join('\n'),
            oninput: (e) => set(e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)) }));

      case 'choice':
        return h('div', { class: 'field' }, label, hint,
          h('select', { id, 'aria-describedby': about, onchange: (e) => set(e.target.value) },
            Object.entries(f.options).map(([v, t]) => { const o = h('option', { value: v }, t); o.selected = obj[f.key] === v; return o; })));

      case 'image':
        return h('div', { class: 'field' }, title, hint,
          obj[f.key] && h('div', { class: 'pics' }, h('div', { class: 'pic' }, h('img', { src: src(obj[f.key]), alt: f.label }))),
          h('div', { class: 'row' },
            h('button', { type: 'button', onclick: () => pick(false, ([p]) => { obj[f.key] = p; }) }, obj[f.key] ? 'Change picture' : 'Choose picture'),
            obj[f.key] && h('button', { type: 'button', class: 'danger', onclick: () => { set(''); drawForm(); } }, 'Remove')));

      case 'images': {
        const pics = obj[f.key] || (obj[f.key] = []);
        return h('div', { class: 'field' }, title, hint,
          pics.length > 0 && h('div', { class: 'pics' }, pics.map((p, i) => h('div', { class: 'pic' },
            h('img', { src: src(p), alt: `Photo ${i + 1}` }),
            h('button', { type: 'button', class: 'danger', 'aria-label': `Remove photo ${i + 1}`, onclick: () => { pics.splice(i, 1); changed(); drawForm(); } }, 'Remove')))),
          h('button', { type: 'button', onclick: () => pick(true, (paths) => pics.push(...paths)) }, 'Add photos'));
      }

      default:
        return h('div', { class: 'field' }, label, hint,
          h('input', { id, type: 'text', 'aria-describedby': about, value: obj[f.key] || '', oninput: (e) => set(e.target.value) }));
    }
  }

  function drawList(sec) {
    const items = data[sec.key] || (data[sec.key] = []);
    const redraw = () => { changed(); drawForm(); };
    const move = (i, by) => { const [x] = items.splice(i, 1); items.splice(i + by, 0, x); redraw(); };

    return items.map((item, i) => {
      const name = document.createTextNode(item[sec.name] || sec.fallback);
      const note = h('small', {}, item.hidden ? 'Hidden' : '');
      const box = h('details', { class: 'item', open: openItems.has(item) },
        h('summary', { onclick: () => { if (!box.open) show('fruit-' + (items.slice(0, i).filter((x) => !x.hidden).length + 1)); } }, name, note),
        h('div', { class: 'item-body' },
          sec.fields.map((f) => field(item, f)),
          h('div', { class: 'item-tools' },
            h('button', { type: 'button', disabled: i === 0, onclick: () => move(i, -1) }, 'Move up'),
            h('button', { type: 'button', disabled: i === items.length - 1, onclick: () => move(i, 1) }, 'Move down'),
            h('button', { type: 'button', class: 'danger', onclick: () => {
              items.splice(i, 1);
              redraw();
              toast(`Deleted "${item[sec.name] || sec.fallback}"`, () => { items.splice(i, 0, item); redraw(); });
            } }, 'Delete'))));
      const sync = () => { name.data = item[sec.name] || sec.fallback; note.textContent = item.hidden ? 'Hidden' : ''; };
      box.addEventListener('input', sync);
      box.addEventListener('change', sync);
      box.addEventListener('toggle', () => (box.open ? openItems.add(item) : openItems.delete(item)));
      return box;
    });
  }

  function drawForm() {
    const sec = SECTIONS.find((s) => s.key === current);
    const form = $('form');
    const y = form.scrollTop;
    const head = h('div', { class: 'section-head' }, h('h2', {}, sec.title));
    if (sec.list) {
      head.append(h('button', { class: 'main', type: 'button', onclick: () => {
        const item = sec.blank();
        openItems.add(item);
        data[sec.key].push(item);
        changed();
        drawForm();
        const boxes = form.querySelectorAll('.item');
        const box = boxes[boxes.length - 1];
        box.scrollIntoView();
        box.querySelector('input').focus();
        sendPreview();
        show('fruit-' + data.fruits.filter((x) => !x.hidden).length);
      } }, sec.add));
    }
    const body = sec.list ? drawList(sec) : sec.fields.map((f) => field(data[sec.key] || (data[sec.key] = {}), f));
    form.replaceChildren(head, ...(sec.hint ? [h('p', { class: 'hint', style: 'margin-bottom:1rem' }, sec.hint)] : []), ...body);
    form.scrollTop = y;
  }

  function drawTabs() {
    $('tabs').replaceChildren(...SECTIONS.map((s) => h('button', {
      type: 'button', 'aria-current': s.key === current ? 'true' : null,
      onclick: () => { current = s.key; drawTabs(); $('form').scrollTop = 0; drawForm(); show(s.show); $('tabs').querySelector('[aria-current]').focus(); },
    }, s.title)));
  }

  /* ---------- Preview ---------- */
  const frame = $('preview');
  const target = location.protocol === 'file:' ? '*' : location.origin;
  function sendPreview() {
    const assets = {};
    newFiles.forEach((f, path) => { assets[path] = f.url; });
    frame.contentWindow.postMessage({ type: 'content', content: data, assets }, target);
  }
  const show = (id) => frame.contentWindow.postMessage({ type: 'show', id }, target);
  window.addEventListener('message', (e) => {
    if (e.source === frame.contentWindow && e.data && e.data.type === 'preview-ready') sendPreview();
  });

  let size = 'desktop';
  function fit() {
    const s = $('stage');
    const [w, tall] = size === 'phone' ? [390, 800] : [1280, 760];
    const k = Math.min(1, s.clientWidth / w, s.clientHeight / tall);
    frame.style.width = w + 'px';
    frame.style.height = tall + 'px';
    frame.style.transform = `scale(${k})`;
    frame.style.left = Math.max(0, (s.clientWidth - w * k) / 2) + 'px';
  }
  document.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => {
    size = b.dataset.size;
    document.querySelectorAll('[data-size]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    fit();
  }));
  new ResizeObserver(fit).observe($('stage'));

  /* ---------- Messages ---------- */
  function toast(message, undo) {
    const t = $('toast'), b = t.querySelector('button');
    t.querySelector('span').textContent = message;
    b.hidden = !undo;
    b.onclick = () => { t.hidden = true; undo(); };
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, 8000);
  }

  function report(title, message, files, next) {
    $('saved-title').textContent = title;
    $('saved-text').textContent = message;
    $('saved-files').replaceChildren(...files.map((f) => h('li', {}, f)));
    $('saved-next').textContent = next;
    $('saved').showModal();
  }

  /* ---------- Save ---------- */
  function contentFile() {
    return '/* All the content of the farm website lives in this file.\n'
      + '   Easiest way to change it: open edit.html, edit the forms, press Save.\n'
      + '   You can also edit the text between the quotes by hand. */\n'
      + 'window.FARM = ' + JSON.stringify(data, null, 2) + ';\n';
  }

  const used = () => { const all = JSON.stringify(data); return [...newFiles].filter(([path]) => all.includes(JSON.stringify(path))); };

  async function write(dir, path, content) {
    const parts = path.split('/'), name = parts.pop();
    for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
    const out = await (await dir.getFileHandle(name, { create: true })).createWritable();
    await out.write(content);
    await out.close();
  }

  function download(name, blob) {
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  function finished(files) {
    dirty = false;
    $('status').textContent = 'Saved at ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return ['content.js', ...files.map(([path]) => path)];
  }

  async function save() {
    const files = used();
    const text = contentFile();

    if (!window.showDirectoryPicker) {
      download('content.js', new Blob([text], { type: 'text/javascript' }));
      files.forEach(([path, f]) => download(path.split('/').pop(), f.blob));
      report('Files downloaded', 'This browser cannot save into your website folder, so the files are in your Downloads. Move each one to this place in the website folder:',
        finished(files), 'Chrome and Edge on a computer can save straight into the folder.');
      return;
    }

    try {
      if (!folder) {
        const chosen = await window.showDirectoryPicker({ id: 'mahadev-farm', mode: 'readwrite' });
        try {
          await chosen.getFileHandle('edit.html');
          const old = await (await (await chosen.getFileHandle('content.js')).getFile()).text();
          if (!old.includes('window.FARM')) throw new Error('another website');
        } catch {
          report('That is not the website folder', 'Pick the farm website folder, mahadev-farm. Nothing was saved.', [], '');
          return;
        }
        folder = chosen;
      }
      for (const [path, f] of files) await write(folder, path, f.blob);
      await write(folder, 'content.js', text);
      report('Saved', 'These files changed in your website folder:', finished(files), 'To update the live site, upload them to your GitHub repo in the same places.');
    } catch (err) {
      if (err.name === 'AbortError') return;
      folder = null;
      report('Could not save', `Your changes are still here. Press Save and pick the folder again. (${err.message})`, [], '');
    }
  }

  $('save').addEventListener('click', save);
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!$('saved').open) save(); }
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

  drawTabs();
  drawForm();
  fit();
  frame.src = 'index.html?preview';
})();
