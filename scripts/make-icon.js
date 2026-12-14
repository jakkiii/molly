// Writes build/icon.png (used by electron-builder for the installer and app icon).
const fs = require('fs');
const path = require('path');
const { makeIconPNG } = require('../src/icon');

const out = path.join(__dirname, '..', 'build', 'icon.png');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, makeIconPNG(512));
console.log('Wrote', out);
