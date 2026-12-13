// Check the gallery's redlines against the tokens they name. Usage:
//   node tools/measures.mjs [id,id,...]
// Needs the site running (npm run dev) with a current bundle (npm run gallery).
//
// A redline is a label, a value read from the live component and, often, a token it says the
// value equals. This opens every component's room, shows each variant in turn, listens to the
// measures the room is told, and lists every one whose value is not its token's value at the
// default settings. It also lists token names it does not know. Exit code 1 when any are listed.
//
// It reads the live page on purpose: a widget test draws text in a face whose every glyph is a
// square, so lines wrap there that never wrap in the gallery, and the numbers are not the page's.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, goto } from './shot.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(join(root, 'tokens/aura.tokens.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(root, 'site/lib/specimens.g.json'), 'utf8'));

// Every named size at the default density and corner setting.
const density = tokens.axes.density.default;
const corners = tokens.axes.radius.default;
const spacing = { ...tokens.spacing.ladder, ...tokens.spacing.constants };
for (const [name, byDensity] of Object.entries(tokens.spacing.density)) spacing[name] = byDensity[density];
const known = new Map();
for (const [name, value] of Object.entries(spacing)) if (typeof value === 'number') known.set(`spacing.${name}`, value);
for (const [name, bySetting] of Object.entries(tokens.radius)) known.set(`radius.${name}`, bySetting[corners]);
for (const [name, value] of Object.entries(tokens.affordance)) if (typeof value === 'number') known.set(`affordance.${name}`, value);
// The three named distances between things, as packages/aura/lib/src/theme/relationships.dart has them.
known.set('related', spacing.gapList);
known.set('grouped', spacing.gapList + spacing.s1);
known.set('sectioned', spacing.gapList * 2 + spacing.s2);

/** The value a token name stands for, or undefined. A name may be followed by `/ n` or `* n`. */
function valueOf(token) {
  const [, name, op, n] = /^(.*?)(?:\s*([/*])\s*([\d.]+))?$/.exec(token.trim());
  const base = known.get(name);
  if (base === undefined) return undefined;
  return op === '/' ? base / Number(n) : op === '*' ? base * Number(n) : base;
}

const only = process.argv[2]?.split(',');
const ids = only ?? Object.keys(manifest).filter((id) => id !== 'probe' && id !== 'pulse');
const { instance, page } = await open({ w: 1440, h: 900, dpr: 1 });
await page.addInitScript(() => {
  window.__measures = [];
  document.addEventListener(
    'aura:measures',
    (e) => window.__measures.push({ view: e.target?.dataset?.roomView, measures: e.detail?.measures ?? [] }),
    true,
  );
});

const differ = new Map(); // "id: measure says token (value)" -> Map(read value -> variants)
const unknown = new Set();
const failed = [];
let read = 0;
let equal = 0;
for (const id of ids) {
  const variants = (manifest[id]?.variants ?? []).map((v) => v.id ?? v);
  try {
    await goto(page, `/components/${id}/index.html`);
    await page.waitForTimeout(2600);
    for (const [i, variant] of variants.entries()) {
      await page.evaluate((v) => {
        const view = document.querySelector('[data-room-view="stage"]');
        if (view && view.dataset.variant !== v) view.dataset.variant = v;
      }, variant);
      // The room is told again only when a measure changes, so the latest list stands.
      await page.waitForTimeout(i === 0 ? 300 : 1100);
      const measures = await page.evaluate(() => window.__measures.filter((m) => m.view === 'stage').at(-1)?.measures ?? []);
      for (const m of measures) {
        if (!m.token) continue;
        read++;
        const want = valueOf(m.token);
        if (want === undefined) {
          unknown.add(`${id}: ${m.id} names ${m.token}`);
        } else if (want >= 999 || Math.abs(m.value - want) <= 0.51) {
          equal++; // A pill corner is half the short side, whatever that is.
        } else {
          const key = `${id}: ${m.id} says ${m.token} (${want})`;
          const byValue = differ.get(key) ?? differ.set(key, new Map()).get(key);
          byValue.set(m.value, [...(byValue.get(m.value) ?? []), variant]);
        }
      }
    }
  } catch (e) {
    failed.push(`${id}: ${String(e).slice(0, 160)}`);
  }
}
await instance.close();

console.log(`measures: ${read} read in ${ids.length} rooms, ${equal} equal their token, ${differ.size} differ`);
for (const [key, byValue] of [...differ].sort()) {
  const reads = [...byValue].map(([value, variants]) => `${value} in ${variants.join(', ')}`).join('; ');
  console.log(`  ${key}, reads ${reads}`);
}
for (const line of [...unknown].sort()) console.log(`  unknown token. ${line}`);
for (const line of failed) console.log(`  could not open. ${line}`);
process.exit(differ.size || unknown.size || failed.length ? 1 : 0);
