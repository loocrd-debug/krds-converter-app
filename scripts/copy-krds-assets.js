'use strict';
const fs   = require('fs');
const path = require('path');
const SRC  = path.join(__dirname, '../node_modules/krds-uiux/resources');
const DEST = path.join(__dirname, '../src/renderer/assets/krds');

function copyDir(src, dest) {
  if (!fs.existsSync(src)) { console.log('[skip] not found:', src); return; }
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  fs.readdirSync(src, { withFileTypes: true }).forEach(e => {
    const s = path.join(src, e.name), d = path.join(dest, e.name);
    e.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  });
}

console.log('[krds-assets] copying...');
[['cdn',''],['fonts','fonts'],['css/token','css/token']].forEach(([f,t])=>{
  copyDir(path.join(SRC,f), path.join(DEST,t));
  console.log('[krds-assets] ok:', f, '->', t||'root');
});
console.log('[krds-assets] done');
