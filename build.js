/**
 * Build script: inlines widget.css into widget.src.js to produce widget.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname);
const CSS_PATH = path.join(ROOT, 'widget', 'widget.css');
const SRC_PATH = path.join(ROOT, 'widget', 'widget.src.js');
const OUT_PATH = path.join(ROOT, 'widget', 'widget.js');

const css = fs.readFileSync(CSS_PATH, 'utf8');

// Escape for use inside a JS template literal (backticks)
// Escape backslashes and backticks
const escaped = css
  .replace(/\\/g, '\\\\')
  .replace(/`/g, '\\`')
  .replace(/\$/g, '\\$');

const src = fs.readFileSync(SRC_PATH, 'utf8');
const out = src.replace('/* INJECT_CSS */', escaped);

fs.writeFileSync(OUT_PATH, out, 'utf8');
console.log('Built widget.js successfully');
