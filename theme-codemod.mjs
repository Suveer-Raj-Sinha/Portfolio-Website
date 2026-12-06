#!/usr/bin/env node
/**
 * theme-codemod.mjs — makes every colour in the project follow the active theme.
 *
 *   node theme-codemod.mjs src            -> rewrite files in place (backs up to .theme-backup/)
 *   node theme-codemod.mjs src --dry      -> only print what would change
 *
 * Safe to run more than once. Files that draw with canvas / three.js are NOT rewritten
 * (a CSS var() is invalid there); they are listed so they can be handled by hand.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] || 'src';
const dry = process.argv.includes('--dry');
const backupDir = '.theme-backup';

const EXT = new Set(['.css', '.tsx', '.ts', '.jsx', '.js']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', backupDir]);
const SKIP_FILES = new Set(['theme.ts']); // theme definitions themselves

/* ---------- colour classification ---------- */
const V = {
  accent: 'var(--color-accent)',
  hot: 'var(--color-hot)',
  ink: 'var(--color-ink)',
  text: 'var(--color-text)',
  panel: 'var(--color-panel)',
  raised: 'var(--color-panel-raised)',
};
const pct = (a) => Math.round(parseFloat(a) * 1000) / 10;
const warmDark = (r) => `color-mix(in srgb, var(--color-accent) ${Math.min(30, Math.round(r / 2))}%, var(--color-ink))`;
const withAlpha = (v, a) =>
  a === undefined || parseFloat(a) >= 1 ? v : `color-mix(in srgb, ${v} ${pct(a)}%, transparent)`;

function classifyRgb(r, g, b) {
  if (r >= 175 && b <= 110 && r > g && g > b && g >= 55 && g <= 200) return V.accent; // orange family
  if (r >= 250 && g >= 235 && b >= 200 && b < 250) return V.hot; // pale cream highlight
  if (r >= 225 && g >= 220 && b >= 195 && !(r === 255 && g === 255 && b === 255)) return V.text; // warm off-white
  if (r <= 12 && g <= 10 && b <= 10 && !(r === 0 && g === 0 && b === 0)) return V.ink; // warm near-black
  if (r > 12 && r <= 70 && g <= 45 && b <= 35 && r > g && g >= b) return warmDark(r); // dark warm brown
  return null;
}

const HEX_MAP = {
  '#ff7a1c': V.accent, '#ff762e': V.accent, '#f97316': V.accent, '#d98e3f': V.accent,
  '#e5a04b': V.accent, '#ff8a2a': V.accent, '#f08a2e': V.accent,
  '#ff925a': V.hot, '#fff1d6': V.hot,
  '#050302': V.ink, '#090604': V.ink,
  '#ebe4d8': V.text, '#f4efe6': V.text, '#e8e2d5': V.text, '#f4f1eb': V.text,
  '#0a0705': V.panel, '#0b0806': V.panel, '#0c0806': V.panel, '#0d0907': V.panel, '#0e0a07': V.panel,
  '#120d0a': V.raised, '#17100b': V.raised,
  '#4a2711': 'color-mix(in srgb, var(--color-accent) 22%, var(--color-ink))',
  '#1c0f08': 'color-mix(in srgb, var(--color-accent) 9%, var(--color-ink))',
  '#070403': V.ink, '#090909': V.ink, '#080808': V.ink, '#111111': V.ink,
  '#1f1209': 'color-mix(in srgb, var(--color-accent) 12%, var(--color-ink))',
};
// Tailwind class names for the ones that exist as @theme colours
const CLASS_NAME = {
  [V.accent]: 'accent', [V.ink]: 'ink', [V.text]: 'text', [V.panel]: 'panel', [V.raised]: 'panel-raised',
};

/* ---------- var(--old, fallback) -> var(--color-new) ---------- */
const OLD_VARS = [
  ['--accent-dim', '--color-accent-dim'], ['--accent-soft', '--color-accent-soft'], ['--accent', '--color-accent'],
  ['--bg', '--color-ink'],
  ['--text-muted', '--color-text-muted'], ['--text-dim', '--color-text-dim'], ['--text', '--color-text'],
  ['--line-strong', '--color-line-strong'], ['--line', '--color-line'],
];
function rewriteVarCalls(s, stats) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const at = s.indexOf('var(', i);
    if (at === -1) { out += s.slice(i); break; }
    out += s.slice(i, at);
    // find matching paren
    let depth = 0, j = at + 3;
    for (; j < s.length; j++) {
      if (s[j] === '(') depth++;
      else if (s[j] === ')') { depth--; if (depth === 0) break; }
    }
    const call = s.slice(at, j + 1);
    const m = call.match(/^var\(\s*(--[\w-]+)/);
    let replaced = call;
    if (m) {
      const hit = OLD_VARS.find(([from]) => m[1] === from);
      if (hit) { replaced = `var(${hit[1]})`; stats.vars++; }
    }
    out += replaced;
    i = j + 1;
  }
  return out;
}

/* ---------- main transform for one file ---------- */
function transform(src, file) {
  const isCss = path.extname(file) === '.css';
  const stats = { rgba: 0, hex: 0, cls: 0, vars: 0 };
  const lines = src.split('\n');
  const out = lines.map((line) => {
    // never touch the theme token definitions
    if (/^\s*--color-[\w-]+\s*:/.test(line)) return line;

    // JS state / hex helpers feed canvas or three.js: leave them alone
    if (!isCss && /useState\(|[Hh]ex\b|[Hh]ex\s*[:=]|new Color|THREE/.test(line)) return line;

    let s = line;

    // 1) Tailwind arbitrary colour classes  bg-[#050302]  ->  bg-ink
    s = s.replace(
      /\b(bg|text|border|from|via|to|ring|outline|fill|stroke|divide|decoration)-\[(#[0-9a-fA-F]{6})\]/g,
      (all, util, hex) => {
        const v = HEX_MAP[hex.toLowerCase()];
        const name = v && CLASS_NAME[v];
        if (name) { stats.cls++; return `${util}-${name}`; }
        if (v) { stats.cls++; return `${util}-[${v}]`; }
        return all;
      },
    );

    // 2) rgba()/rgb()
    s = s.replace(
      /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+)\s*)?\)/g,
      (all, r, g, b, a, offset, whole) => {
        const v = classifyRgb(+r, +g, +b);
        if (!v) return all;
        stats.rgba++;
        const out = withAlpha(v, a);
        // inside a Tailwind arbitrary value like shadow-[0_0_10px_rgba(...)] spaces are not allowed
        let k = offset - 1;
        while (k >= 0 && !/[\s"'`{=]/.test(whole[k])) k--;
        const inArbitraryClass = whole.slice(k + 1, offset).includes('[');
        return inArbitraryClass ? out.replace(/ /g, '_') : out;
      },
    );

    // 2b) 3-digit shorthand used as text colour on accent buttons
    s = s.replace(/color:\s*#111\b/g, 'color: var(--color-ink)');

    // 3) hex colours
    s = s.replace(/#[0-9a-fA-F]{6}\b(?![0-9a-fA-F])/g, (hex) => {
      const v = HEX_MAP[hex.toLowerCase()];
      if (!v) return hex;
      stats.hex++;
      return v;
    });

    // 4) old / wrong CSS variable names
    if (s.includes('var(--')) s = rewriteVarCalls(s, stats);

    return s;
  });
  return { text: out.join('\n'), stats };
}

/* ---------- walk ---------- */
const needsManual = (src) =>
  /getContext\(|from ['"]three['"]|@react-three|THREE\.|addColorStop|fillStyle|strokeStyle/.test(src);

const report = [];
const manual = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name));
      continue;
    }
    const file = path.join(dir, entry.name);
    if (!EXT.has(path.extname(file)) || SKIP_FILES.has(entry.name)) continue;
    const src = fs.readFileSync(file, 'utf8');

    const isCode = path.extname(file) !== '.css';
    if (isCode && needsManual(src)) {
      const left = src.split('\n').map((l, n) => [n + 1, l]).filter(([, l]) =>
        /#(ff7a1c|ff762e|f97316|d98e3f|050302|ebe4d8|f4efe6)|rgba?\(\s*2[0-5]\d\s*,\s*(1\d\d|9\d)/i.test(l));
      if (left.length) manual.push({ file, left });
      continue;
    }

    const { text, stats } = transform(src, file);
    const total = stats.rgba + stats.hex + stats.cls + stats.vars;
    if (!total || text === src) continue;
    report.push({ file, ...stats });
    if (!dry) {
      const b = path.join(backupDir, file);
      fs.mkdirSync(path.dirname(b), { recursive: true });
      if (!fs.existsSync(b)) fs.writeFileSync(b, src);
      fs.writeFileSync(file, text);
    }
  }
}
walk(root);

console.log(dry ? '\nDRY RUN — nothing written\n' : '\nRewritten files (originals saved in .theme-backup/)\n');
for (const r of report) {
  console.log(`  ${r.file}  rgba:${r.rgba} hex:${r.hex} classes:${r.cls} vars:${r.vars}`);
}
if (manual.length) {
  console.log('\nHandle BY HAND (canvas / three.js code cannot use CSS vars):');
  for (const m of manual) {
    console.log(`  ${m.file}`);
    m.left.slice(0, 8).forEach(([n, l]) => console.log(`     ${n}: ${l.trim().slice(0, 110)}`));
  }
}
console.log('');
