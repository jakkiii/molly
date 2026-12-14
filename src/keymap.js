// Turns raw uiohook key codes into key ids the renderer's mini keyboard knows.
// Keys that don't exist on the 65% keyboard are mapped onto a nearby key so the
// cat still reacts to them.
const { UiohookKey } = require('uiohook-napi');

const codeToName = new Map();
for (const [name, code] of Object.entries(UiohookKey)) {
  if (!codeToName.has(code)) codeToName.set(code, name);
}

const aliases = {
  Escape: 'Backquote',
  F1: '1', F2: '2', F3: '3', F4: '4', F5: '5', F6: '6',
  F7: '7', F8: '8', F9: '9', F10: '0', F11: 'Minus', F12: 'Equal',
  Insert: 'Delete', Home: 'PageUp', MetaRight: 'Fn',
  NumpadEnter: 'Enter', NumpadAdd: 'Equal', NumpadSubtract: 'Minus',
  NumpadMultiply: '8', NumpadDivide: 'Slash', NumpadDecimal: 'Period',
  NumpadArrowUp: 'ArrowUp', NumpadArrowDown: 'ArrowDown', NumpadArrowLeft: 'ArrowLeft',
  NumpadArrowRight: 'ArrowRight', NumpadHome: 'PageUp', NumpadEnd: 'End',
  NumpadPageUp: 'PageUp', NumpadPageDown: 'PageDown', NumpadInsert: 'Delete', NumpadDelete: 'Delete',
  PrintScreen: 'Delete', ScrollLock: 'Delete', NumLock: 'Delete',
};

function keyId(code) {
  let name = codeToName.get(code);
  if (!name) return 'Space';
  const numpad = /^Numpad(\d)$/.exec(name);
  if (numpad) return numpad[1];
  if (/^F\d+$/.test(name) && !aliases[name]) return 'Backquote';
  if (/^Numpad/.test(name) && !aliases[name]) return 'Delete';
  return aliases[name] || name;
}

function keyName(code) {
  return codeToName.get(code) || '';
}

module.exports = { keyId, keyName };
