// Molly's menu panel. Builds the controls once, then keeps them in sync with the settings
// main.js sends. Every change goes back to main.js, which checks it, saves it and tells Molly.
(() => {
  const P = window.PALETTES;
  const $ = (id) => document.getElementById(id);
  const panel = $('panel');

  const ICONS = {
    peek: '<path d="M3 18h18"/><path d="M7 18v-5l1.5-4 3 2.5h1l3-2.5 1.5 4v5"/><path d="M10 14.5h.01M14 14.5h.01"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    unlock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
    meow: '<path d="M4 5h16v10h-8l-5 4v-4H4z"/><path d="M8 10.5q2-2 4 0t4 0"/>',
    hide: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/>',
    show: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    speaker: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    cat: '<path d="M5 10 6 4l4.5 3h3L18 4l1 6v3.5a7 6.5 0 0 1-14 0z"/><path d="M9.5 13h.01M14.5 13h.01"/>',
    keyboard: '<rect x="2.5" y="6.5" width="19" height="11" rx="2.5"/><path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7.5 14h9"/>',
    mouse: '<rect x="6.5" y="3.5" width="11" height="17" rx="5.5"/><path d="M12 3.5v5"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    folder: '<path d="M3 7.5V18h18V9h-9l-2-2.5H3z"/>',
    home: '<path d="M4 11l8-6.5 8 6.5"/><path d="M6.5 9.5V19h11V9.5"/>',
    power: '<path d="M12 3.5v8"/><path d="M7 6.5a7 7 0 1 0 10 0"/>',
    heart: '<path d="M12 19s-7-4.3-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 1.8c0 4.9-7 9.2-7 9.2z"/>',
  };
  const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };

  let state = null;
  const s = () => state.settings;

  // local echo so the panel feels instant; main.js sends back the real state right after
  function set(patch) {
    Object.assign(state.settings, patch);
    window.menu.update(patch);
    render();
  }
  const act = (name, arg) => window.menu.action(name, arg);

  document.querySelectorAll('[data-icon]').forEach((e) => { e.innerHTML = svg(e.dataset.icon); });
  $('close').innerHTML = svg('close');
  $('close').addEventListener('click', () => act('close'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') act('close'); });

  // ---------------------------------------------------------------- quick actions

  const QUICK = [
    { label: () => (s().peek ? 'Come up' : 'Peek'), icon: () => 'peek', on: () => s().peek,
      title: 'Hide behind the taskbar (Ctrl+Alt+H)', run: () => act('peek') },
    { label: () => (s().locked ? 'Locked' : 'Lock'), icon: () => (s().locked ? 'lock' : 'unlock'), on: () => s().locked,
      title: 'Clicks pass through Molly to whatever is behind her', run: () => set({ locked: !s().locked }) },
    { label: () => 'Meow', icon: () => 'meow', on: () => false, title: 'Make her meow', run: () => act('preview', 'meow') },
    { label: () => (state.visible ? 'Hide' : 'Show'), icon: () => (state.visible ? 'hide' : 'show'), on: () => !state.visible,
      title: 'Hide Molly completely (open this menu again to bring her back)', run: () => act('toggleVisible') },
  ];
  const quickBtns = QUICK.map((q) => {
    const b = el('button', 'qbtn');
    b.addEventListener('click', q.run);
    $('quick').appendChild(b);
    return b;
  });

  // ---------------------------------------------------------------- tabs

  let tab = 'look';
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => { tab = t.dataset.tab; render(); }));

  // ---------------------------------------------------------------- sliders

  let dragging = null;
  const throttle = (fn, ms) => {
    let last = 0;
    let timer = null;
    return (v) => {
      clearTimeout(timer);
      const wait = ms - (Date.now() - last);
      if (wait <= 0) { last = Date.now(); fn(v); } else timer = setTimeout(() => { last = Date.now(); fn(v); }, wait);
    };
  };
  function fillSlider(input) {
    const p = ((input.value - input.min) / (input.max - input.min)) * 100;
    input.style.setProperty('--p', p + '%');
  }
  function bindSlider(input, key, { out, onRelease } = {}) {
    const send = throttle((v) => window.menu.update({ [key]: v }), 50);
    input.addEventListener('pointerdown', () => { dragging = input; });
    input.addEventListener('input', () => {
      const v = Number(input.value);
      state.settings[key] = v;
      fillSlider(input);
      if (out) out.textContent = Math.round(v * 100) + '%';
      send(v);
    });
    input.addEventListener('change', () => {
      dragging = null;
      if (onRelease) onRelease();
    });
  }
  bindSlider($('scale'), 'scale', { out: $('scaleOut') });
  bindSlider($('opacity'), 'opacity', { out: $('opacityOut') });
  document.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
    const [key, dir] = b.dataset.step.split(':');
    const v = Math.round(Math.min(2, Math.max(0.5, s()[key] + Number(dir) * 0.1)) * 20) / 20;
    set({ [key]: v });
  }));

  // ---------------------------------------------------------------- swatches

  const SWATCHES = [
    { key: 'coat', list: P.COATS, cls: 'coat',
      style: (c) => ({ '--c': c.fur, '--bib': c.bib, '--s1': c.spot || 'transparent', '--s2': c.spot2 || 'transparent' }) },
    { key: 'eyes', list: P.EYES, cls: 'eye', style: (c) => ({ '--c': c.color }) },
    { key: 'keyboard', list: P.DEVICES, cls: 'dev', style: (c) => ({ '--c': c.case, '--k': c.cap, '--a': c.accent }) },
    { key: 'mouse', list: P.DEVICES, cls: 'dev', style: (c) => ({ '--c': c.case, '--k': c.cap, '--a': c.accent }) },
  ];
  for (const g of SWATCHES) {
    g.buttons = Object.entries(g.list).map(([id, c]) => {
      const b = el('button', `sw ${g.cls}`);
      b.title = c.label;
      b.setAttribute('aria-label', c.label);
      for (const [k, v] of Object.entries(g.style(c))) b.style.setProperty(k, v);
      b.addEventListener('click', () => set({ [g.key]: id }));
      $(g.key).appendChild(b);
      return { id, b };
    });
  }

  // ---------------------------------------------------------------- sound cards

  const CARDS = [
    { key: 'catVolume', icon: 'cat', name: 'Cat', sub: 'meows & purrs', test: 'meow',
      chips: [['Meow', 'meowVoice', 'meow'], ['Purr', 'purrVoice', 'purr']] },
    { key: 'keyVolume', icon: 'keyboard', name: 'Keyboard', sub: 'typing taps', test: 'key', chips: [] },
    { key: 'mouseVolume', icon: 'mouse', name: 'Mouse', sub: 'clicks', test: 'click', chips: [['Click', 'clickSound', 'click']] },
  ];
  for (const c of CARDS) {
    const card = el('div', 'card');
    const head = el('div', 'card-head');
    head.append(el('span', 'ico', svg(c.icon)), el('b', null, c.name), el('span', 'sub', c.sub));
    c.pct = el('span', 'pct');
    const play = el('button', 'play', svg('play'));
    play.title = `Test the ${c.name.toLowerCase()} sound`;
    play.setAttribute('aria-label', play.title);
    play.addEventListener('click', () => act('preview', c.test));
    head.append(c.pct, play);
    c.input = el('input');
    Object.assign(c.input, { type: 'range', min: 0, max: 1, step: 0.05 });
    c.input.setAttribute('aria-label', `${c.name} volume`);
    bindSlider(c.input, c.key, { out: c.pct, onRelease: () => act('preview', c.test) });
    c.chipBox = el('div');
    card.append(head, c.input, c.chipBox);
    c.card = card;
    $('volumes').appendChild(card);
  }

  function renderChips(c) {
    c.chipBox.innerHTML = '';
    for (const [label, key, kind] of c.chips) {
      const row = el('div', 'chips-row');
      row.appendChild(el('span', 'mini', label));
      const mine = (state.custom || {})[kind];
      const options = [...P.SOUNDS[key], ...(mine ? [['custom', 'My own']] : [])];
      for (const [value, text] of options) {
        const b = el('button', 'chip' + (s()[key] === value ? ' sel' : ''), text);
        if (value === 'custom') b.title = mine.label;
        b.addEventListener('click', () => {
          set({ [key]: value });
          act('preview', kind);
        });
        row.appendChild(b);
      }
      const file = el('button', 'chip file', svg('folder'));
      file.title = mine ? `Choose a different sound file (now: ${mine.label})` : 'Use your own sound file';
      file.setAttribute('aria-label', file.title);
      file.addEventListener('click', () => act('choose-sound', kind));
      row.appendChild(file);
      c.chipBox.appendChild(row);
    }
  }

  const masterSwitch = document.querySelector('.switch[data-key="sound"]');
  masterSwitch.addEventListener('click', () => set({ sound: !s().sound }));

  // ---------------------------------------------------------------- toggles

  const TOGGLES = [
    ['floatKeys', 'Floating keys', 'Pressed keys pop up from her keyboard'],
    ['boil', 'Wobbly doodle lines', 'Lines wiggle like hand-drawn animation'],
    ['showTyped', 'Show typed letters', 'A bubble with your last few letters'],
    ['greenScreen', 'Green-screen background', 'For streaming with a chroma key'],
    ['overFullscreen', 'Stay above fullscreen apps', 'Keep Molly over games and videos'],
    ['startAtLogin', 'Start with my computer', 'Opens Molly when you sign in'],
  ];
  const toggleBtns = {};
  for (const [key, label, hint] of TOGGLES) {
    const row = el('div', 'row toggle-row');
    row.dataset.key = key;
    const txt = el('span', 'txt', `${label}<small>${hint}</small>`);
    const sw = el('button', 'switch');
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-label', label);
    sw.addEventListener('click', () => set({ [key]: !s()[key] }));
    row.append(txt, sw);
    $('toggles').appendChild(row);
    toggleBtns[key] = sw;
  }

  document.querySelectorAll('[data-action]').forEach((b) => b.addEventListener('click', () => act(b.dataset.action)));

  // ---------------------------------------------------------------- render

  function render() {
    if (!state) return;
    const st = s();
    $('shortcut').textContent = state.shortcut ? `Open me anytime: ${state.shortcut}` : 'Right-click Molly to open me';

    QUICK.forEach((q, i) => {
      const b = quickBtns[i];
      b.innerHTML = svg(q.icon()) + `<span>${q.label()}</span>`;
      b.title = q.title;
      b.classList.toggle('on', !!q.on());
    });

    document.querySelectorAll('.tab').forEach((t) => {
      const on = t.dataset.tab === tab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on);
    });
    document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.dataset.page === tab));

    for (const [id, out] of [['scale', 'scaleOut'], ['opacity', 'opacityOut']]) {
      const input = $(id);
      if (dragging !== input) input.value = st[id];
      fillSlider(input);
      $(out).textContent = Math.round(Number(input.value) * 100) + '%';
    }

    for (const g of SWATCHES) {
      for (const { id, b } of g.buttons) b.classList.toggle('sel', st[g.key] === id);
      const chosen = g.list[st[g.key]];
      $(g.key + 'Name').textContent = chosen ? '· ' + chosen.label : '';
    }

    masterSwitch.classList.toggle('on', !!st.sound);
    masterSwitch.setAttribute('aria-checked', !!st.sound);
    for (const c of CARDS) {
      if (dragging !== c.input) c.input.value = st[c.key];
      fillSlider(c.input);
      c.pct.textContent = Math.round(Number(c.input.value) * 100) + '%';
      c.card.classList.toggle('off', !st.sound);
      renderChips(c);
    }

    for (const [key, sw] of Object.entries(toggleBtns)) {
      sw.classList.toggle('on', !!st[key]);
      sw.setAttribute('aria-checked', !!st[key]);
    }
    toggleBtns.startAtLogin.parentElement.style.display = state.platform === 'linux' ? 'none' : '';
  }

  // the window grows and shrinks to fit the panel (it changes height between tabs)
  new ResizeObserver(() => window.menu.setHeight(Math.ceil(document.body.getBoundingClientRect().height)))
    .observe(document.body);

  window.menu.onState((st) => { state = st; render(); });
  window.menu.onOpened(() => {
    panel.classList.remove('open');
    void panel.offsetWidth;
    panel.classList.add('open');
  });
  window.menu.getState().then((st) => {
    state = st;
    render();
    panel.classList.add('open');
  });
})();
