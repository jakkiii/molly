(() => {
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const stage = $('stage');
  const scene = $('scene');
  const root = document.documentElement;
  const svgEl = (tag, attrs = {}) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };

  // Must match the viewBox in index.html.
  const VB = { x: -24, y: -14, w: 354, h: 314 };

  // ------------------------------------------------------------ palettes

  const { COATS, EYES, DEVICES } = window.PALETTES;

  const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

  let settings = {
    sound: true, catVolume: 0.7, keyVolume: 0.5, mouseVolume: 0.6, showTyped: false, floatKeys: true,
    locked: false, clickSound: 'soft', meowVoice: 'molly', purrVoice: 'soft', peek: false,
  };

  function applySettings(s) {
    settings = s;
    const base = COATS[s.coat] || COATS.molly;
    // parts a coat doesn't color on its own (ears, tail, patches, ...) default to its fur
    const coat = {
      earL: base.fur, earR: base.fur, tailFur: base.fur, armFur: base.fur, lid: base.fur,
      patchA: base.fur, patchB: base.fur, mask: base.fur, blaze: base.bib, ...base,
    };
    const NOT_COLORS = new Set(['label', 'pattern', 'spot', 'spot2']);
    for (const [k, v] of Object.entries(coat)) if (!NOT_COLORS.has(k)) root.style.setProperty('--' + kebab(k), v);
    stage.dataset.pattern = coat.pattern || '';
    root.style.setProperty('--eye', (EYES[s.eyes] || EYES.gold).color);
    for (const [prefix, theme] of [['kb', DEVICES[s.keyboard]], ['m', DEVICES[s.mouse]]]) {
      const t = theme || DEVICES.classic;
      for (const [k, v] of Object.entries(t)) if (k !== 'label') root.style.setProperty(`--${prefix}-${kebab(k)}`, v);
    }
    document.body.classList.toggle('green', !!s.greenScreen);
    if (s.boil === false) scene.removeAttribute('filter');
    stage.classList.toggle('peek', !!s.peek);
    Sound.setVolumes({ cat: s.catVolume, key: s.keyVolume, mouse: s.mouseVolume });
    if (!s.showTyped || s.peek) clearTyped();
  }

  // ------------------------------------------------------------ keyboard in perspective

  // A 65% keyboard laid out flat (in key units), then projected with one matrix: turned
  // around 180° so it faces Molly (you see it backwards, from across the desk), tilted a
  // little, slanted and squashed so it looks like it's lying on the desk.
  const KB = { U: 16, pad: 6, angle: 4, skew: -14, squash: 0.5, center: { x: 174, y: 258 }, depth: 7 };
  const LAYOUT = [
    [['Backquote'], ...'1234567890'.split('').map((c) => [c]), ['Minus'], ['Equal'], ['Backspace', 2], ['Delete']],
    [['Tab', 1.5], ...'QWERTYUIOP'.split('').map((c) => [c]), ['BracketLeft'], ['BracketRight'], ['Backslash', 1.5], ['PageUp']],
    [['CapsLock', 1.75], ...'ASDFGHJKL'.split('').map((c) => [c]), ['Semicolon'], ['Quote'], ['Enter', 2.25], ['PageDown']],
    [['Shift', 2.25], ...'ZXCVBNM'.split('').map((c) => [c]), ['Comma'], ['Period'], ['Slash'], ['ShiftRight', 1.75], ['ArrowUp'], ['End']],
    [['Ctrl', 1.25], ['Meta', 1.25], ['Alt', 1.25], ['Space', 6.25], ['AltRight'], ['Fn'], ['CtrlRight'],
      ['ArrowLeft'], ['ArrowDown'], ['ArrowRight']],
  ];
  const ACCENTS = new Set(['Backquote', 'Enter']);
  const MODS = new Set(['Tab', 'CapsLock', 'Shift', 'ShiftRight', 'Ctrl', 'Meta', 'Alt', 'AltRight', 'Fn',
    'CtrlRight', 'Backspace', 'Delete', 'PageUp', 'PageDown', 'End', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);

  const caseW = 16 * KB.U + KB.pad * 2;
  const caseH = LAYOUT.length * KB.U + KB.pad * 2;
  let M = new DOMMatrix().rotate(KB.angle).skewX(KB.skew).scale(1, KB.squash)
    .translate(caseW / 2, caseH / 2).rotate(180).translate(-caseW / 2, -caseH / 2);
  const mid = M.transformPoint(new DOMPoint(caseW / 2, caseH / 2));
  M = new DOMMatrix().translate(KB.center.x - mid.x, KB.center.y - mid.y).multiply(M);
  const project = (x, y) => M.transformPoint(new DOMPoint(x, y));

  // Rounded rectangles are projected point by point into one path in scene space, so the
  // marker outlines keep an even width instead of being squashed with the keyboard.
  function projectedRect(x, y, w, h, r) {
    const pts = [];
    const corners = [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]];
    for (const [cx, cy, start] of corners) {
      for (let i = 0; i <= 4; i++) {
        const a = ((start + i * 22.5) * Math.PI) / 180;
        pts.push(project(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
      }
    }
    return 'M' + pts.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' L') + ' Z';
  }

  const casePath = projectedRect(0, 0, caseW, caseH, 12);
  $('kbSide').setAttribute('d', casePath);
  $('kbSide').setAttribute('transform', `translate(0 ${KB.depth})`);
  $('kbCaseFill').setAttribute('d', casePath);
  $('kbCaseInk').setAttribute('d', casePath);

  const keys = {};
  LAYOUT.forEach((row, ri) => {
    let x = 0;
    for (const [id, w = 1] of row) {
      const kx = KB.pad + x * KB.U;
      const ky = KB.pad + ri * KB.U;
      const cls = ACCENTS.has(id) ? ' accent' : MODS.has(id) ? ' mod' : '';
      const d = projectedRect(kx + 1.2, ky + 1.2, w * KB.U - 2.4, KB.U - 2.4, 3.5);
      $('keySides').appendChild(svgEl('path', { d, class: 'cap-side' + cls }));
      const top = svgEl('path', { d, class: 'cap' + cls });
      $('keyTops').appendChild(top);
      const units = x + w / 2;
      const c = project(kx + (w * KB.U) / 2, ky + KB.U / 2);
      // Molly faces you, so her left paw is on YOUR right. Keys typed with her left hand
      // (the left half of the keyboard, plus space) go to the paw on your right ('R');
      // her right paw, on your left ('L'), takes the right half and the mouse.
      keys[id] = { el: top, x: c.x, y: c.y, downAt: 0, kind: cls.trim(), side: id === 'Space' || units <= 6.8 ? 'R' : 'L' };
      x += w;
    }
  });

  // ------------------------------------------------------------ floating keycaps

  const isMac = /Mac/.test(navigator.platform);
  const LABELS = {
    Escape: 'esc', Backspace: '⌫', Enter: '⏎', NumpadEnter: '⏎', Tab: '⇥', CapsLock: '⇪',
    Shift: '⇧', ShiftRight: '⇧', Ctrl: 'ctrl', CtrlRight: 'ctrl', Alt: 'alt', AltRight: 'alt',
    Meta: isMac ? '⌘' : 'win', MetaRight: isMac ? '⌘' : 'win', Space: '',
    ArrowLeft: '←', ArrowUp: '↑', ArrowRight: '→', ArrowDown: '↓',
    Delete: 'del', Insert: 'ins', Home: 'home', End: 'end', PageUp: 'pgup', PageDown: 'pgdn',
    PrintScreen: 'prt', NumLock: 'num', ScrollLock: 'scr',
    Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
    Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
    NumpadAdd: '+', NumpadSubtract: '-', NumpadMultiply: '*', NumpadDivide: '/', NumpadDecimal: '.',
  };

  function labelFor(name, id) {
    const n = name || id;
    if (n in LABELS) return LABELS[n];
    const numpad = /^Numpad(\d)$/.exec(n);
    if (numpad) return numpad[1];
    if (/^[A-Z0-9]$/.test(n) || /^F\d+$/.test(n)) return n;
    return n.toLowerCase().slice(0, 4);
  }

  const floaters = $('floaters');
  const floating = [];

  function floatKey(name, id, at) {
    if (!settings.floatKeys || settings.peek) return;
    const label = labelFor(name, id);
    const w = name === 'Space' ? 46 : Math.max(22, label.length > 1 ? label.length * 7.5 + 12 : 22);
    const g = svgEl('g', { transform: `translate(${at.x.toFixed(1)} ${(at.y - 16).toFixed(1)})` });
    // same color as the key that was pressed: letter, modifier or accent key of this keyboard
    const inner = svgEl('g', { class: 'fk' + (at.kind ? ' ' + at.kind : '') });
    inner.style.setProperty('--dx', ((Math.random() - 0.5) * 16).toFixed(1) + 'px');

    // a doodled keycap: side, off-register fill, marker outline and a hand-lettered label,
    // jiggling between two slightly different poses like redrawn animation frames
    const wob = svgEl('g', { class: 'fk-wob' });
    const tilt = (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2);
    wob.style.setProperty('--r0', tilt.toFixed(1) + 'deg');
    wob.style.setProperty('--r1', (-tilt * 0.6).toFixed(1) + 'deg');
    wob.style.animationDelay = (-Math.random() * 0.32).toFixed(2) + 's';
    const box = { x: -w / 2, width: w, height: 20, rx: 6 };
    wob.appendChild(svgEl('rect', { ...box, y: -8, class: 'fk-side' }));
    wob.appendChild(svgEl('rect', { ...box, x: -w / 2 + 2, y: -9, class: 'fk-fill' }));
    wob.appendChild(svgEl('rect', { ...box, y: -11, class: 'fk-ink' }));
    if (label) {
      const t = svgEl('text', { x: 0, y: -1.5, class: 'fk-text' });
      t.textContent = label;
      wob.appendChild(t);
    }
    inner.appendChild(wob);

    // little "pop!" strokes around it as it jumps off the keyboard
    const e = w / 2 + 4;
    inner.appendChild(svgEl('path', {
      class: 'fk-pop',
      d: `M${-e} -12 l-5 -4 M${-e + 2} -17 l-3 -6 M0 -16 v-7 M${e - 2} -17 l3 -6 M${e} -12 l5 -4`,
    }));
    g.appendChild(inner);
    floaters.appendChild(g);
    floating.push(g);
    if (floating.length > 14) floating.shift().remove();
    setTimeout(() => {
      g.remove();
      const i = floating.indexOf(g);
      if (i >= 0) floating.splice(i, 1);
    }, 1150);
  }

  // ------------------------------------------------------------ state

  const now = () => performance.now();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // The mini mouse only slides within this box, so it always stays on screen and within reach.
  // Her paw holds the back of the mouse (the end nearest her), leaving its buttons visible.
  const MOUSE_HOLD = { x: 10, y: 243 };
  const MOUSE_RANGE = { x: 6, y: 3 };

  // How long after the last key press / mouse movement she keeps her paws "at work".
  const WORK_MS = 1600;

  // Where each paw goes in each situation:
  //  rest  = sitting relaxed in front of her chest, off the keyboard
  //  hover = ready over the home keys while you're typing (J for your-left paw, F for your-right paw)
  const REST = { L: { x: 134, y: 222 }, R: { x: 166, y: 224 } };
  const HOVER = { L: { x: keys.J.x - 4, y: keys.J.y - 3 }, R: { x: keys.F.x + 4, y: keys.F.y - 3 } };

  // Spring stiffness and damping ratio per target: quick for keys, soft for gliding back to rest.
  const SPRING = { key: [1100, 0.8], mouse: [380, 0.9], hover: [260, 0.95], rest: [70, 1] };

  // L = the paw on your left (Molly's right paw, which also uses the mouse);
  // R = the paw on your right (Molly's left paw).
  const makePaw = (side, shoulder) => ({
    side, shoulder,
    el: $('paw' + side), arm: $('arm' + side), edge: $('arm' + side + 'e'),
    x: REST[side].x, y: REST[side].y, vx: 0, vy: 0,
    keyTarget: REST[side], held: new Set(), lastUse: -1e9, pressAt: -1e9,
  });
  const paws = { L: makePaw('L', { x: 126, y: 170 }), R: makePaw('R', { x: 176, y: 170 }) };
  const MOUSE_PAW = paws.L;
  let mouseButtonsDown = 0;

  const HEAD = { x: 150, y: 92 };
  const PEEK_SHIFT = 188; // must match .peek #scene in style.css
  const eyes = [
    { el: $('eyeL'), cx: 128, cy: 92, px: 0, py: 0 },
    { el: $('eyeR'), cx: 172, cy: 92, px: 0, py: 0 },
  ];
  for (const e of eyes) {
    e.pupil = e.el.querySelector('.pupil');
    e.pupilShape = e.el.querySelector('.pupil-shape');
    e.lid = e.el.querySelector('.lid');
    e.ink = e.el.querySelector('.eye-ink');
    e.closed = e.el.querySelector('.eye-closed');
  }

  const head = $('head');
  const mouseBody = $('mouseBody');
  // uiohook buttons: 1 = left, 2 = right, 3 = middle (wheel)
  const mButtons = { 1: $('mBtnLeft'), 2: $('mBtnRight'), 3: $('mWheel') };
  const mWheel = $('mWheel');

  let cursor = { x: HEAD.x, y: HEAD.y, inside: false };
  let lastScreen = null;
  let mouseOff = { x: 0, y: 0 };
  let mouseActiveAt = -1e9;
  let lastInput = now();
  let lastKey = { at: -1e9, x: 0, y: 0 };
  let lid = 0;
  let pupilSize = 0;
  let headPos = { x: 0, y: 0, r: 0 };
  let nextBlink = now() + 3000;
  let happyUntil = 0;
  let mood = 'active';
  let rub = 0;
  let lastPat = -1e9;
  let lastHit = false;
  let earFlip = false;
  let boilFrame = 0;
  let nextBoil = 0;

  const ZONE_AFTER = 20000;
  const SLEEP_AFTER = 60000;

  // ------------------------------------------------------------ sounds (respecting settings)

  const sfx = {
    tap: () => settings.sound && Sound.tap(),
    click: () => settings.sound && Sound.click(settings.clickSound),
    meow: () => settings.sound && Sound.meow(settings.meowVoice),
    purr: () => settings.sound && Sound.purr(settings.purrVoice, 1.8),
    chirp: () => settings.sound && Sound.chirp(settings.meowVoice),
  };

  function wake() {
    if (mood === 'sleeping') sfx.chirp();
    lastInput = now();
  }

  // ------------------------------------------------------------ keyboard input

  function twitchEar() {
    const cls = (earFlip = !earFlip) ? 'twitchL' : 'twitchR';
    stage.classList.remove('twitchL', 'twitchR');
    void stage.getBoundingClientRect();
    stage.classList.add(cls);
  }

  function keyDown(id, name) {
    const k = keys[id];
    if (!k) return;
    wake();
    const t = now();
    if (settings.peek) {
      // hiding: no typing on show, just a little ear twitch
      twitchEar();
      sfx.tap();
      return;
    }
    k.el.classList.add('on');
    k.downAt = t;
    const p = paws[k.side];
    p.held.add(id);
    p.keyTarget = { x: k.x, y: k.y - 3 };
    p.lastUse = t;
    p.pressAt = t;
    lastKey = { at: t, x: k.x, y: k.y };
    floatKey(name, id, k);
    sfx.tap();
    addTyped(id);
  }

  function keyUp(id) {
    const k = keys[id];
    if (!k) return;
    paws.L.held.delete(id);
    paws.R.held.delete(id);
    const wait = Math.max(0, 110 - (now() - k.downAt));
    setTimeout(() => {
      if (!paws.L.held.has(id) && !paws.R.held.has(id)) k.el.classList.remove('on');
    }, wait);
  }

  // ------------------------------------------------------------ typed letters (memory only)

  const SYMBOLS = {
    Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
    Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Space: ' ',
  };
  let typed = '';
  let typedTimer = null;
  const typedG = $('typed');
  const typedText = $('typedText');

  function addTyped(id) {
    if (!settings.showTyped) return;
    if (id === 'Backspace') typed = typed.slice(0, -1);
    else if (id === 'Enter') typed = '';
    else if (/^[A-Z]$/.test(id)) typed += id.toLowerCase();
    else if (/^[0-9]$/.test(id)) typed += id;
    else if (SYMBOLS[id]) typed += SYMBOLS[id];
    else return;
    typed = typed.slice(-12);
    typedText.textContent = typed;
    typedG.classList.toggle('show', typed.length > 0);
    clearTimeout(typedTimer);
    typedTimer = setTimeout(clearTyped, 2500);
  }

  function clearTyped() {
    typed = '';
    typedText.textContent = '';
    typedG.classList.remove('show');
  }

  // ------------------------------------------------------------ mouse input

  let wheelTimer = null;
  function mouseEvent(e) {
    wake();
    if (settings.peek) return;
    const t = now();
    mouseActiveAt = t;
    if (e.type === 'down') {
      const btn = mButtons[e.button];
      if (btn) btn.classList.add('on');
      mouseButtonsDown++;
      MOUSE_PAW.held.clear();
      MOUSE_PAW.lastUse = -1e9;
      MOUSE_PAW.pressAt = t;
      sfx.click();
    } else if (e.type === 'up') {
      mouseButtonsDown = Math.max(0, mouseButtonsDown - 1);
      const btn = mButtons[e.button];
      if (btn) setTimeout(() => btn.classList.remove('on'), 90);
    } else if (e.type === 'wheel') {
      mWheel.classList.add('on');
      MOUSE_PAW.pressAt = t;
      mouseOff.y = clamp(mouseOff.y + clamp(e.rotation, -1, 1) * 1.5, -MOUSE_RANGE.y, MOUSE_RANGE.y);
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => mWheel.classList.remove('on'), 160);
    }
  }

  function cursorEvent(c) {
    const scale = c.w / VB.w;
    const prev = cursor;
    cursor = {
      x: c.x / scale + VB.x,
      y: c.y / scale + VB.y,
      inside: c.x >= 0 && c.y >= 0 && c.x < c.w && c.y < c.h,
    };

    if (lastScreen) {
      const dx = c.sx - lastScreen.x;
      const dy = c.sy - lastScreen.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) {
        if (!settings.peek) mouseActiveAt = now();
        wake();
      }
      mouseOff.x = clamp(mouseOff.x + dx * 0.05, -MOUSE_RANGE.x, MOUSE_RANGE.x);
      mouseOff.y = clamp(mouseOff.y + dy * 0.03, -MOUSE_RANGE.y, MOUSE_RANGE.y);

      // rubbing the pointer back and forth over her head counts as a pat (works even when locked)
      const headY = HEAD.y + (settings.peek ? PEEK_SHIFT : 0);
      const hx = (cursor.x - HEAD.x) / 66;
      const hy = (cursor.y - headY) / 52;
      if (hx * hx + hy * hy < 1) {
        rub += Math.hypot(cursor.x - prev.x, cursor.y - prev.y);
        if (rub > 240) { rub = 0; pat(); }
      }
    }
    lastScreen = { x: c.sx, y: c.sy };

    // Only the parts where Molly is drawn take clicks; elsewhere clicks pass through.
    if (!settings.locked) {
      const el = cursor.inside ? document.elementFromPoint(c.x, c.y) : null;
      const hit = !!(el && el.closest && el.closest('.hit'));
      if (hit !== lastHit) {
        lastHit = hit;
        window.pet.setIgnore(!hit);
      }
    } else if (lastHit) {
      lastHit = false;
    }
  }

  // ------------------------------------------------------------ pats, meows, dragging, resizing

  function pat() {
    const t = now();
    if (t - lastPat < 1500) return;
    lastPat = t;
    const wasSleeping = mood === 'sleeping';
    lastInput = t;
    happyUntil = t + 1700;
    stage.classList.remove('wiggle');
    void stage.getBoundingClientRect();
    stage.classList.add('wiggle');
    for (let i = 0; i < 3; i++) setTimeout(spawnHeart, i * 180);
    if (wasSleeping) sfx.chirp();
    sfx.purr();
  }

  function meow() {
    wake();
    stage.classList.add('meow');
    setTimeout(() => stage.classList.remove('meow'), 520);
    sfx.meow();
  }

  function spawnHeart() {
    const x = 120 + Math.random() * 60;
    const y = 30 + Math.random() * 10;
    const h = svgEl('path', {
      d: `M${x} ${y + 3} c-3 -5 -10 -3 -9 2 c1 4 6 6 9 9 c3 -3 8 -5 9 -9 c1 -5 -6 -7 -9 -2 z`,
      class: 'heart',
    });
    $('fx').appendChild(h);
    setTimeout(() => h.remove(), 1400);
  }

  let press = null;
  stage.addEventListener('pointerdown', (e) => {
    const target = e.target.closest && e.target.closest('.hit');
    if (!target) return;
    if (e.button === 2) {
      window.pet.showMenu();
      return;
    }
    if (e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    press = { x: e.screenX, y: e.screenY, target, dragging: false };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!press || press.dragging) return;
    if (Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) {
      press.dragging = true;
      window.pet.dragStart();
    }
  });
  stage.addEventListener('pointerup', (e) => {
    if (!press) return;
    stage.releasePointerCapture(e.pointerId);
    if (press.dragging) window.pet.dragEnd();
    else if (press.target.id === 'head') pat();
    else meow();
    press = null;
  });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  // Hold Ctrl and scroll over Molly to make her bigger or smaller.
  let lastResize = 0;
  window.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const t = now();
    if (t - lastResize < 60) return;
    lastResize = t;
    window.pet.resizeStep(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });

  // ------------------------------------------------------------ animation loop

  let lastFrame = now();
  function frame() {
    const t = now();
    const dt = Math.min(64, t - lastFrame);
    lastFrame = t;
    const ease = (ms) => 1 - Math.exp(-dt / ms);

    const idle = t - lastInput;
    const newMood = idle > SLEEP_AFTER ? 'sleeping' : idle > ZONE_AFTER ? 'zoned' : 'active';
    if (newMood !== mood) {
      mood = newMood;
      stage.classList.toggle('sleeping', mood === 'sleeping');
      stage.classList.toggle('zoned', mood === 'zoned');
    }
    const happy = t < happyUntil;
    stage.classList.toggle('happy', happy);

    // mouse puck drifts a little with your real mouse (inside a fixed box), then settles back
    mouseOff.x *= 1 - ease(220);
    mouseOff.y *= 1 - ease(220);
    mouseBody.setAttribute('transform', `translate(${mouseOff.x.toFixed(2)} ${mouseOff.y.toFixed(2)})`);

    // paws: pick where each one should be, then let a spring carry it there smoothly
    const typing = t - lastKey.at < WORK_MS;
    const mousing = t - mouseActiveAt < WORK_MS;
    for (const p of [paws.L, paws.R]) {
      let target;
      let mode;
      if (p.held.size > 0 || t - p.lastUse < 450) {
        target = p.keyTarget;
        mode = 'key';
      } else if (p === MOUSE_PAW && (mousing || mouseButtonsDown > 0) && mouseActiveAt >= p.lastUse) {
        target = { x: MOUSE_HOLD.x + mouseOff.x, y: MOUSE_HOLD.y + mouseOff.y };
        mode = 'mouse';
      } else if (typing) {
        target = HOVER[p.side];
        mode = 'hover';
      } else {
        // relaxed: resting in front of her chest, rising and falling a little as she breathes
        const breathe = Math.sin(t / 1100 + (p.side === 'L' ? 0 : 0.7)) * (mood === 'sleeping' ? 1.2 : 0.7);
        target = { x: REST[p.side].x, y: REST[p.side].y + breathe };
        mode = 'rest';
      }

      const [k, zeta] = SPRING[mode];
      const c = 2 * Math.sqrt(k) * zeta;
      for (let left = dt / 1000; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        p.vx += (k * (target.x - p.x) - c * p.vx) * h;
        p.vy += (k * (target.y - p.y) - c * p.vy) * h;
        p.x += p.vx * h;
        p.y += p.vy * h;
      }

      // while travelling the paw lifts a little, then settles as it arrives
      const travel = Math.min(6, Math.hypot(p.vx, p.vy) * 0.012);
      const pressing = p.held.size > 0 || t - p.pressAt < 90 || (p === MOUSE_PAW && mode === 'mouse' && mouseButtonsDown > 0);
      const press = pressing ? 2 : 0;
      const py = p.y + press - travel;
      p.el.setAttribute('transform',
        `translate(${p.x.toFixed(2)} ${py.toFixed(2)}) scale(${pressing ? 0.9 : 1 + travel * 0.015})`);
      for (const line of [p.edge, p.arm]) {
        line.setAttribute('x1', p.shoulder.x);
        line.setAttribute('y1', p.shoulder.y);
        line.setAttribute('x2', p.x.toFixed(2));
        line.setAttribute('y2', (py - 3).toFixed(2));
      }
    }

    // gaze: the key she just pressed, otherwise your pointer (in scene coordinates)
    const shift = settings.peek ? PEEK_SHIFT : 0;
    const pointer = { x: cursor.x, y: cursor.y - shift };
    let look = !settings.peek && t - lastKey.at < 700 ? lastKey : pointer;
    if (mood !== 'active') look = { x: HEAD.x, y: 150 };

    const hdx = clamp((look.x - HEAD.x) / 40, -4, 4);
    const hdy = clamp((look.y - HEAD.y) / 60, -2, 3);
    const sleepDrop = mood === 'sleeping' && !settings.peek ? 7 + Math.sin(t / 900) * 1.2 : 0;
    const tilt = mood === 'sleeping' ? -6 : happy ? 4 * Math.sin(t / 120) : clamp((look.x - HEAD.x) / 60, -3, 3);
    headPos.x += (hdx - headPos.x) * ease(120);
    headPos.y += (hdy + sleepDrop - headPos.y) * ease(160);
    headPos.r += (tilt - headPos.r) * ease(160);
    head.setAttribute('transform',
      `translate(${headPos.x.toFixed(2)} ${headPos.y.toFixed(2)}) rotate(${headPos.r.toFixed(2)} 150 130)`);

    // pupils slide toward what she's looking at, and widen when the pointer is close or she's dozy
    const near = cursor.inside && Math.hypot(pointer.x - HEAD.x, pointer.y - HEAD.y) < 90;
    pupilSize += ((near || mood !== 'active' ? 1 : 0) - pupilSize) * ease(200);
    for (const e of eyes) {
      const dx = look.x - (e.cx + headPos.x);
      const dy = look.y - (e.cy + headPos.y);
      const dist = Math.hypot(dx, dy) || 1;
      const reach = Math.min(6, dist / 20);
      e.px += ((dx / dist) * reach - e.px) * ease(60);
      e.py += ((dy / dist) * reach - e.py) * ease(60);
      e.pupil.setAttribute('transform', `translate(${e.px.toFixed(2)} ${e.py.toFixed(2)})`);
      e.pupilShape.setAttribute('r', (7.5 + pupilSize * 2.5).toFixed(2));
    }

    // eyelids: blink when awake, half shut when zoned out, closed (thin curved lines) when asleep
    let lidTarget = 0;
    if (mood === 'zoned') lidTarget = 14;
    if (mood === 'sleeping') lidTarget = 36;
    if (mood === 'active' && t > nextBlink) {
      lidTarget = 36;
      if (t > nextBlink + 130) nextBlink = t + 2500 + Math.random() * 4000;
    }
    lid += (lidTarget - lid) * ease(lidTarget > lid ? 25 : 45);
    for (const e of eyes) {
      e.lid.setAttribute('transform', `translate(0 ${lid.toFixed(2)})`);
      const shut = lid > 28 ? clamp((lid - 28) / 6, 0, 1) : 0;
      e.closed.style.opacity = happy ? 0 : shut;
      // attribute, not style, so the .happy rule in style.css can still hide it
      e.ink.setAttribute('opacity', (1 - shut).toFixed(2));
    }

    // boiling lines: trace the drawing "again" about 8 times a second (slower while asleep)
    if (settings.boil !== false && t >= nextBoil) {
      boilFrame = (boilFrame + 1) % 3;
      scene.setAttribute('filter', `url(#boil${boilFrame})`);
      nextBoil = t + (mood === 'sleeping' ? 420 : 125);
    }

    rub *= 1 - ease(800);
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ wire up

  window.pet.on('settings', applySettings);
  window.pet.on('key', (e) => (e.down ? keyDown(e.id, e.name || '') : keyUp(e.id)));
  window.pet.on('mouse', mouseEvent);
  window.pet.on('cursor', cursorEvent);
  window.pet.on('custom-sound', ({ kind, data }) => Sound.setCustom(kind, data));
  window.pet.on('preview', ({ kind }) => {
    // test buttons in the menu play even if "All sounds" is off, so you can hear what you pick
    if (kind === 'pat') pat();
    if (kind === 'key') { Sound.tap(); setTimeout(Sound.tap, 120); setTimeout(Sound.tap, 210); }
    if (kind === 'click') Sound.click(settings.clickSound);
    if (kind === 'meow') meow();
    if (kind === 'purr') Sound.purr(settings.purrVoice, 1.8);
  });

  applySettings({ ...settings, coat: 'molly', eyes: 'gold', keyboard: 'classic', mouse: 'classic' });
  requestAnimationFrame(frame);
})();
