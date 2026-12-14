// Tiny JSON settings store kept in the app's user-data folder.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const defaults = {
  coat: 'molly',
  eyes: 'gold',
  keyboard: 'classic',
  mouse: 'classic',
  scale: 1,
  opacity: 1,
  locked: false,
  showTyped: false,
  floatKeys: true,
  boil: true, // hand-drawn lines that wobble a little (turn off to save a bit of CPU)
  sound: true, // all sounds on/off
  catVolume: 0.7, // meows, purrs and chirps
  keyVolume: 0.5, // typing taps
  mouseVolume: 0.6, // mouse clicks
  greenScreen: false,
  clickSound: 'soft', // soft | pop | tick | custom | off
  meowVoice: 'molly', // kitten | molly | deep | custom
  purrVoice: 'soft', // soft | deep | custom
  custom: {}, // kind -> file name of the user's own sound, stored in userData/sounds
  peek: false,
  peekReturn: null, // where she was before hiding behind the taskbar
  overFullscreen: true,
  startAtLogin: false,
  x: null,
  y: null,
};

let file;
let data = { ...defaults };
let saveTimer = null;

function load() {
  file = path.join(app.getPath('userData'), 'settings.json');
  let raw = {};
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch {
    raw = {};
  }
  data = { ...defaults, ...raw };
  const saved = Object.keys(raw).length > 0;
  // Settings from the first version (before the perspective keyboard) get the new look.
  if (saved && !(raw.v >= 2)) {
    data.keyboard = defaults.keyboard;
    data.mouse = defaults.mouse;
  }
  // Version 3 split the one volume into cat / keyboard / mouse volumes.
  if (saved && !(raw.v >= 3)) {
    const old = typeof raw.volume === 'number' ? raw.volume : 0.6;
    const keysOn = raw.keySounds !== false;
    data.catVolume = old;
    data.keyVolume = keysOn ? old : 0;
    data.mouseVolume = keysOn ? old : 0;
  }
  delete data.volume;
  delete data.keySounds;
  data.v = 3;
  return data;
}

function get() {
  return data;
}

function set(patch) {
  Object.assign(data, patch);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 300);
  return data;
}

function flush() {
  clearTimeout(saveTimer);
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Could not save settings:', err);
  }
}

module.exports = { load, get, set, flush, defaults };
