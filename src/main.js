const {
  app, BrowserWindow, Tray, Menu, screen, ipcMain, nativeImage, dialog, systemPreferences, globalShortcut,
} = require('electron');
const fs = require('fs');
const path = require('path');
const { uIOhook } = require('uiohook-napi');
const settings = require('./settings');
const { keyId, keyName } = require('./keymap');
const { makeIconPNG } = require('./icon');
const PAL = require('../renderer/palettes.js');

// Must match the aspect ratio of the SVG viewBox in renderer/index.html (354 x 314).
const BASE_W = 354;
const BASE_H = 314;
const MIN_SCALE = 0.5;
const MAX_SCALE = 2;
const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';
const isLinux = process.platform === 'linux';

let win = null;
let tray = null;
let ignoring = true;
let dragTimer = null;
let moveTimer = null;
let lastRel = { x: NaN, y: NaN };

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (isLinux) app.commandLine.appendSwitch('enable-transparent-visuals');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(start);
}

// ---------------------------------------------------------------- window

function sizeFor(scale) {
  return { width: Math.round(BASE_W * scale), height: Math.round(BASE_H * scale) };
}

function defaultPosition(w, h) {
  const a = screen.getPrimaryDisplay().workArea;
  return { x: a.x + a.width - w - 24, y: a.y + a.height - h - 8 };
}

function isOnScreen(p, w, h) {
  const cx = p.x + w / 2;
  const cy = p.y + h / 2;
  return screen.getAllDisplays().some(({ workArea: a }) =>
    cx > a.x && cx < a.x + a.width && cy > a.y && cy < a.y + a.height);
}

// In peek mode the window's bottom edge sits on top of the taskbar (the bottom of the work area),
// so everything below the top of her head is hidden "behind" it.
function peekY(bounds) {
  const a = screen.getDisplayMatching(bounds).workArea;
  return a.y + a.height - bounds.height;
}

function initialPosition(w, h) {
  const s = settings.get();
  const saved = s.peek ? s.peekReturn : s;
  let p = saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) && isOnScreen(saved, w, h)
    ? { x: saved.x, y: saved.y }
    : defaultPosition(w, h);
  if (s.peek) p = { x: p.x, y: peekY({ ...p, width: w, height: h }) };
  return p;
}

function createWindow() {
  const s = settings.get();
  const { width, height } = sizeFor(s.scale);
  const pos = initialPosition(width, height);

  win = new BrowserWindow({
    x: pos.x,
    y: pos.y,
    width,
    height,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false, // never steal keyboard focus from the app you're typing in
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  applyTopmost();
  win.setOpacity(s.opacity);
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.showInactive());
  win.webContents.on('did-finish-load', () => {
    win.webContents.setVisualZoomLevelLimits(1, 1);
    sendSettings();
    for (const kind of Object.keys(SOUND_KINDS)) sendCustomSound(kind);
  });
  // Ctrl+scroll resizes Molly instead of zooming the page.
  win.webContents.on('zoom-changed', () => win.webContents.setZoomFactor(1));
  win.on('moved', savePosition);
}

function applyTopmost() {
  const over = settings.get().overFullscreen;
  win.setAlwaysOnTop(true, over ? 'screen-saver' : 'floating');
  if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: over });
}

function savePosition() {
  if (!win || win.isDestroyed() || moveTimer) return;
  const [x, y] = win.getPosition();
  const s = settings.get();
  if (s.peek) {
    // While peeking she can slide sideways; remember that for when she comes back up.
    const back = s.peekReturn || { y };
    settings.set({ peekReturn: { x, y: back.y } });
  } else {
    settings.set({ x, y });
  }
}

function setBoundsKeepingSize(x, y) {
  const { width, height } = sizeFor(settings.get().scale);
  // setBounds (not setPosition) so mixed-DPI monitors can't stretch the window.
  win.setBounds({ x: Math.round(x), y: Math.round(y), width, height });
}

function animateTo(x, y, ms = 380) {
  clearInterval(moveTimer);
  const from = win.getBounds();
  const t0 = Date.now();
  moveTimer = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / ms);
    const e = 1 - (1 - k) ** 3;
    setBoundsKeepingSize(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
    if (k >= 1) {
      clearInterval(moveTimer);
      moveTimer = null;
      savePosition();
    }
  }, 16);
}

function send(channel, data) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
}

function sendSettings() {
  send('settings', settings.get());
}

// ---------------------------------------------------------------- peek & size

function setPeek(on) {
  const s = settings.get();
  if (!!s.peek === on || !win) return;
  const b = win.getBounds();
  if (on) {
    settings.set({ peekReturn: { x: b.x, y: b.y } });
    update({ peek: true });
    animateTo(b.x, peekY(b));
  } else {
    const back = s.peekReturn;
    update({ peek: false });
    const target = back && isOnScreen(back, b.width, b.height)
      ? { x: b.x, y: back.y }
      : defaultPosition(b.width, b.height);
    animateTo(target.x, target.y);
  }
}

function resizeStep(dir) {
  const s = settings.get();
  const next = Math.round(Math.min(MAX_SCALE, Math.max(MIN_SCALE, s.scale + dir * 0.1)) * 10) / 10;
  if (next !== s.scale) update({ scale: next });
}

function applyScale() {
  const old = win.getBounds();
  const { width, height } = sizeFor(settings.get().scale);
  // Grow and shrink around her bottom-center so she stays on her spot (and on the taskbar when peeking).
  win.setBounds({
    x: Math.round(old.x + old.width / 2 - width / 2),
    y: old.y + old.height - height,
    width,
    height,
  });
  savePosition();
}

// ---------------------------------------------------------------- custom sounds

const SOUND_KINDS = { click: 'clickSound', meow: 'meowVoice', purr: 'purrVoice' };
const MAX_SOUND_BYTES = 5 * 1024 * 1024;

function soundsDir() {
  return path.join(app.getPath('userData'), 'sounds');
}

function sendCustomSound(kind) {
  const entry = (settings.get().custom || {})[kind];
  if (!entry) return;
  try {
    send('custom-sound', { kind, data: fs.readFileSync(path.join(soundsDir(), entry.file)) });
  } catch (err) {
    console.error(`Could not load custom ${kind} sound:`, err);
  }
}

async function chooseSound(kind, parent) {
  const nice = { click: 'mouse click', meow: 'meow', purr: 'purr' }[kind];
  const ask = (opts) => (parent ? dialog.showOpenDialog(parent, opts) : dialog.showOpenDialog(opts));
  const res = await ask({
    title: `Choose a ${nice} sound for Molly`,
    filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'webm'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return;
  const src = res.filePaths[0];
  if (fs.statSync(src).size > MAX_SOUND_BYTES) {
    const warn = { type: 'warning', message: 'That sound file is too big', detail: 'Please pick a short clip under 5 MB.' };
    await (parent ? dialog.showMessageBox(parent, warn) : dialog.showMessageBox(warn));
    return;
  }
  const dir = soundsDir();
  fs.mkdirSync(dir, { recursive: true });
  const old = (settings.get().custom || {})[kind];
  if (old) fs.rmSync(path.join(dir, old.file), { force: true });
  const file = kind + path.extname(src).toLowerCase();
  fs.copyFileSync(src, path.join(dir, file));
  update({
    custom: { ...settings.get().custom, [kind]: { file, label: path.basename(src) } },
    [SOUND_KINDS[kind]]: 'custom',
  });
  sendCustomSound(kind);
  setTimeout(() => send('preview', { kind }), 400);
}

// ---------------------------------------------------------------- input

function startInputHook() {
  if (isMac && !systemPreferences.isTrustedAccessibilityClient(true)) {
    dialog.showMessageBox({
      type: 'info',
      message: 'Molly needs Accessibility permission',
      detail: 'To copy your typing, allow Molly in System Settings → Privacy & Security → '
        + 'Accessibility (and Input Monitoring), then restart Molly.',
    });
  }

  // Only the key's id is used to animate the cat. Keys are never stored or sent anywhere.
  const held = new Set();
  uIOhook.on('keydown', (e) => {
    if (held.has(e.keycode)) return; // ignore auto-repeat while a key is held
    held.add(e.keycode);
    send('key', { id: keyId(e.keycode), name: keyName(e.keycode), down: true });
  });
  uIOhook.on('keyup', (e) => {
    held.delete(e.keycode);
    send('key', { id: keyId(e.keycode), name: keyName(e.keycode), down: false });
  });
  uIOhook.on('mousedown', (e) => send('mouse', { type: 'down', button: e.button }));
  uIOhook.on('mouseup', (e) => send('mouse', { type: 'up', button: e.button }));
  uIOhook.on('wheel', (e) => send('mouse', { type: 'wheel', rotation: e.rotation }));

  try {
    uIOhook.start();
  } catch (err) {
    console.error('Input hook failed to start:', err);
  }
}

function startCursorPolling() {
  setInterval(() => {
    if (!win || win.isDestroyed() || !win.isVisible()) return;
    const p = screen.getCursorScreenPoint();
    const b = win.getBounds();
    const rel = { x: p.x - b.x, y: p.y - b.y };
    if (rel.x === lastRel.x && rel.y === lastRel.y) return;
    lastRel = rel;
    send('cursor', { ...rel, w: b.width, h: b.height, sx: p.x, sy: p.y });
  }, 33);
}

// The menu shortcut falls back to the next choice if another app already owns it.
const MENU_SHORTCUTS = ['CommandOrControl+Alt+M', 'CommandOrControl+Shift+Alt+M', 'CommandOrControl+Alt+K'];
let menuShortcut = null;

function shortcutLabel(accelerator) {
  return accelerator.replace('CommandOrControl', isMac ? 'Cmd' : 'Ctrl');
}

const SHORTCUTS = {
  'CommandOrControl+Alt+H': () => setPeek(!settings.get().peek),
  'CommandOrControl+Alt+=': () => resizeStep(1),
  'CommandOrControl+Alt+numadd': () => resizeStep(1),
  'CommandOrControl+Alt+-': () => resizeStep(-1),
  'CommandOrControl+Alt+numsub': () => resizeStep(-1),
};

function registerShortcuts() {
  menuShortcut = MENU_SHORTCUTS.find((acc) => globalShortcut.register(acc, () => showMenu())) || null;
  if (menuShortcut) console.log(`Menu shortcut: ${shortcutLabel(menuShortcut)}`);
  else console.warn('Every menu shortcut is taken by other apps; use right-click or the tray icon.');
  if (tray) tray.setToolTip(menuShortcut ? `Molly (${shortcutLabel(menuShortcut)} for the menu)` : 'Molly');
  refreshTray();
  for (const [accelerator, fn] of Object.entries(SHORTCUTS)) {
    if (!globalShortcut.register(accelerator, fn)) {
      console.warn(`Shortcut ${accelerator} is already used by another app.`);
    }
  }
}

// ---------------------------------------------------------------- ipc

ipcMain.on('set-ignore', (_e, ignore) => {
  if (!win) return;
  if (settings.get().locked) ignore = true;
  if (dragTimer) ignore = false;
  if (ignore === ignoring) return;
  ignoring = ignore;
  win.setIgnoreMouseEvents(ignore, { forward: true });
});

ipcMain.on('drag-start', () => {
  if (!win || dragTimer || settings.get().locked) return;
  clearInterval(moveTimer);
  moveTimer = null;
  const p = screen.getCursorScreenPoint();
  const [x, y] = win.getPosition();
  const off = { x: p.x - x, y: p.y - y };
  dragTimer = setInterval(() => {
    const c = screen.getCursorScreenPoint();
    const nx = c.x - off.x;
    // while peeking she only slides along the taskbar
    const ny = settings.get().peek ? peekY({ ...win.getBounds(), x: nx }) : c.y - off.y;
    setBoundsKeepingSize(nx, ny);
  }, 16);
});

ipcMain.on('drag-end', () => {
  clearInterval(dragTimer);
  dragTimer = null;
  savePosition();
});

ipcMain.on('show-menu', () => showMenu());
ipcMain.on('resize-step', (_e, dir) => resizeStep(dir > 0 ? 1 : -1));

// ---------------------------------------------------------------- settings & menu

function update(patch) {
  const before = { ...settings.get() };
  const s = settings.set(patch);

  if ('scale' in patch && patch.scale !== before.scale) applyScale();
  if ('opacity' in patch) win.setOpacity(s.opacity);
  if ('locked' in patch) {
    ignoring = true;
    win.setIgnoreMouseEvents(true, { forward: true });
  }
  if ('overFullscreen' in patch) applyTopmost();
  if ('startAtLogin' in patch) app.setLoginItemSettings({ openAtLogin: s.startAtLogin });

  sendSettings();
  refreshTray();
}

// The menu is a small panel window of its own (renderer/menu.html), drawn in Molly's doodle style.
// It opens beside her on right-click, from the tray icon, or with the menu shortcut.
let menuWin = null;
let menuBusy = false; // a file dialog from the menu is open, so don't close the menu on blur
let menuClosedAt = 0;
let menuHeight = 600;
let menuAnchor = null;
const MENU_W = 338; // the 320px panel plus room for its shadow

function menuState() {
  const s = settings.get();
  return {
    settings: { ...s },
    custom: Object.fromEntries(Object.entries(s.custom || {}).map(([k, v]) => [k, { label: v.label }])),
    shortcut: menuShortcut ? shortcutLabel(menuShortcut) : null,
    visible: !!(win && win.isVisible()),
    platform: process.platform,
  };
}

function createMenuWindow() {
  menuWin = new BrowserWindow({
    width: MENU_W,
    height: menuHeight,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'menu-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  menuWin.setAlwaysOnTop(true, 'screen-saver');
  menuWin.loadFile(path.join(__dirname, '..', 'renderer', 'menu.html'));
  menuWin.webContents.on('did-finish-load', () => menuWin.webContents.setVisualZoomLevelLimits(1, 1));
  menuWin.webContents.on('zoom-changed', () => menuWin.webContents.setZoomFactor(1));
  menuWin.webContents.on('will-navigate', (e) => e.preventDefault());
  menuWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // clicking anywhere outside the panel closes it, like a normal menu
  menuWin.on('blur', () => { if (!menuBusy) hideMenu(); });
}

// Beside Molly (on her left if there's room, otherwise her right), bottoms lined up.
function anchorMenu() {
  const p = screen.getCursorScreenPoint();
  if (win && win.isVisible()) {
    const b = win.getBounds();
    const a = screen.getDisplayMatching(b).workArea;
    const left = b.x - MENU_W + 6;
    const right = b.x + b.width - 6;
    let x = p.x - MENU_W / 2;
    if (left >= a.x) x = left;
    else if (right + MENU_W <= a.x + a.width) x = right;
    menuAnchor = { x, top: b.y, bottom: b.y + b.height, area: a };
  } else {
    const a = screen.getDisplayNearestPoint(p).workArea;
    menuAnchor = { x: p.x - MENU_W + 24, top: p.y, bottom: p.y, area: a };
  }
}

function placeMenu() {
  if (!menuAnchor) anchorMenu();
  const { x, top, bottom, area: a } = menuAnchor;
  const height = Math.min(Math.round(menuHeight), a.height);
  // bottoms lined up with Molly; if she's high on the screen, tops lined up instead
  const y = bottom - height >= a.y ? bottom - height : top;
  menuWin.setBounds({
    x: Math.round(Math.max(a.x, Math.min(a.x + a.width - MENU_W, x))),
    y: Math.round(Math.max(a.y, Math.min(a.y + a.height - height, y))),
    width: MENU_W,
    height,
  });
}

// Opens the menu, or closes it if it's already open.
function showMenu() {
  if (!menuWin || menuWin.isDestroyed()) return;
  if (menuWin.isVisible()) { hideMenu(); return; }
  // the click that just closed the menu (by taking focus away) shouldn't open it again
  if (Date.now() - menuClosedAt < 250) return;
  anchorMenu();
  placeMenu();
  pushMenuState();
  menuWin.show();
  menuWin.moveTop();
  menuWin.focus();
  menuWin.webContents.send('menu:opened');
}

function hideMenu() {
  if (!menuWin || menuWin.isDestroyed() || !menuWin.isVisible()) return;
  menuWin.hide();
  menuClosedAt = Date.now();
}

function pushMenuState() {
  if (menuWin && !menuWin.isDestroyed()) menuWin.webContents.send('menu:state', menuState());
}

const fromMenu = (e) => menuWin && !menuWin.isDestroyed() && e.sender === menuWin.webContents;
const hasOwn = (obj, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);
const clampNum = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
const BOOL_KEYS = ['locked', 'sound', 'floatKeys', 'boil', 'showTyped', 'greenScreen', 'overFullscreen', 'startAtLogin'];
const VOLUME_KEYS = ['catVolume', 'keyVolume', 'mouseVolume'];

// Only known settings with sensible values get through from the menu.
function cleanPatch(patch) {
  const out = {};
  if (!patch || typeof patch !== 'object') return out;
  const s = settings.get();
  for (const [k, v] of Object.entries(patch)) {
    if (BOOL_KEYS.includes(k)) {
      if (typeof v === 'boolean') out[k] = v;
    } else if (k === 'coat') {
      if (hasOwn(PAL.COATS, v)) out[k] = v;
    } else if (k === 'eyes') {
      if (hasOwn(PAL.EYES, v)) out[k] = v;
    } else if (k === 'keyboard' || k === 'mouse') {
      if (hasOwn(PAL.DEVICES, v)) out[k] = v;
    } else if (k === 'scale') {
      const n = clampNum(v, MIN_SCALE, MAX_SCALE);
      if (n !== null) out[k] = Math.round(n * 100) / 100;
    } else if (k === 'opacity') {
      const n = clampNum(v, 0.3, 1);
      if (n !== null) out[k] = Math.round(n * 100) / 100;
    } else if (VOLUME_KEYS.includes(k)) {
      const n = clampNum(v, 0, 1);
      if (n !== null) out[k] = Math.round(n * 100) / 100;
    } else if (hasOwn(PAL.SOUNDS, k)) {
      const kind = Object.keys(SOUND_KINDS).find((x) => SOUND_KINDS[x] === k);
      const builtIn = PAL.SOUNDS[k].some(([id]) => id === v);
      if (builtIn || (v === 'custom' && (s.custom || {})[kind])) out[k] = v;
    }
  }
  return out;
}

ipcMain.handle('menu:get-state', (e) => (fromMenu(e) ? menuState() : null));

ipcMain.on('menu:update', (e, patch) => {
  if (!fromMenu(e)) return;
  const clean = cleanPatch(patch);
  if (Object.keys(clean).length) update(clean);
});

ipcMain.on('menu:height', (e, h) => {
  if (!fromMenu(e)) return;
  const n = clampNum(h, 200, 1400);
  if (n === null || Math.abs(n - menuHeight) < 1) return;
  menuHeight = n;
  if (menuWin.isVisible()) placeMenu();
  else menuWin.setBounds({ ...menuWin.getBounds(), height: Math.round(n) });
});

const PREVIEWS = ['meow', 'purr', 'click', 'key', 'pat'];

ipcMain.on('menu:action', async (e, name, arg) => {
  if (!fromMenu(e)) return;
  switch (name) {
    case 'close': hideMenu(); break;
    case 'peek': setPeek(!settings.get().peek); break;
    case 'preview': if (PREVIEWS.includes(arg)) send('preview', { kind: arg }); break;
    case 'purr': send('preview', { kind: 'pat' }); break;
    case 'toggleVisible': toggleVisible(); break;
    case 'reset': resetPosition(); break;
    case 'choose-sound':
      if (!hasOwn(SOUND_KINDS, arg)) break;
      menuBusy = true;
      try {
        await chooseSound(arg, menuWin);
      } finally {
        menuBusy = false;
        if (menuWin.isVisible()) menuWin.focus();
      }
      break;
    case 'quit': app.quit(); break;
    default: break;
  }
});

function toggleVisible() {
  if (!win) return;
  if (win.isVisible()) win.hide(); else win.showInactive();
  refreshTray();
}

function resetPosition() {
  const s = settings.get();
  if (s.peek) update({ peek: false });
  const { width, height } = sizeFor(s.scale);
  const p = defaultPosition(width, height);
  setBoundsKeepingSize(p.x, p.y);
  savePosition();
}

// The tray icon: left-click opens the menu panel; right-click shows a tiny backup menu.
function trayMenu() {
  const visible = win && win.isVisible();
  return Menu.buildFromTemplate([
    { label: 'Open Molly\u2019s menu', click: () => showMenu() },
    { label: visible ? 'Hide Molly' : 'Show Molly', click: toggleVisible },
    { type: 'separator' },
    { label: 'Quit Molly', role: 'quit' },
  ]);
}

function refreshTray() {
  if (tray && isLinux) tray.setContextMenu(trayMenu());
  pushMenuState();
}

function createTray() {
  const icon = nativeImage.createFromBuffer(makeIconPNG(32), { scaleFactor: 2 });
  tray = new Tray(icon);
  tray.setToolTip('Molly');
  if (isLinux) {
    tray.setContextMenu(trayMenu()); // Linux trays only support a context menu
  } else {
    tray.on('click', () => showMenu());
    tray.on('right-click', () => tray.popUpContextMenu(trayMenu()));
  }
}

// ---------------------------------------------------------------- lifecycle

function start() {
  settings.load();
  if (isMac && app.dock) app.dock.hide();
  createWindow();
  createMenuWindow();
  createTray();
  startInputHook();
  startCursorPolling();
  registerShortcuts();

  // Windows lets other topmost windows (taskbar, borderless games) cover us over time;
  // re-assert our z-order now and then. The window is non-focusable, so this never steals focus.
  if (isWin) {
    setInterval(() => {
      if (win && win.isVisible() && settings.get().overFullscreen && !(menuWin && menuWin.isVisible())) applyTopmost();
    }, 3000);
  }

  screen.on('display-removed', () => {
    const b = win.getBounds();
    const p = initialPosition(b.width, b.height);
    setBoundsKeepingSize(p.x, p.y);
  });
}

app.on('second-instance', () => {
  if (win) win.showInactive();
});

app.on('window-all-closed', (e) => e.preventDefault());

app.on('will-quit', () => globalShortcut.unregisterAll());

app.on('before-quit', () => {
  try { uIOhook.stop(); } catch { /* already stopped */ }
  settings.flush();
});
