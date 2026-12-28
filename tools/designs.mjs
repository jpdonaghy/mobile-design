// Checks every feature design (features/index.ts): that each screen draws, as designed and with
// every gap open, and that whatever a screen says of itself is real. A binding names a mapped
// fact or a gap the catalog has; a rule is one of the design's rules; a requirement is one of
// its requirements. Then it says how much of the requirements the screens reach.
//
// A design is a folder, features/<feature>/<id>/, with catalog.ts, rules.ts, model.ts,
// screens.ts and requirements.json (wiki/reference/feature-designs.md).
//
//   node tools/designs.mjs           the report: counts, and what no screen reaches
//   node tools/designs.mjs --check   one line; exit 1 when anything is wrong
import { isDeepStrictEqual } from 'node:util';
import { designStore } from './design-store.mjs';
import { deserialize, serialize, scenarioFindings } from '../site/lib/playground/document.ts';
import { domainFor, sourceFindings } from '../site/lib/playground/provenance.ts';
import { pointFindings } from '../site/lib/playground/points.ts';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const load = (path) => import(pathToFileURL(join(root, path)).href);

const { designs } = await load('features/index.ts');
const { said } = await load('features/kit.ts');

const problems = [];
const lines = [];
let frameCount = 0;
let saidCount = 0;

const store = designStore(root);
let documents = 0;
for (const feature of store.index()) {
  const path = 'features/' + feature.id + '/domain.ts';
  const domain = existsSync(join(root, path)) ? (await load(path)).domain : null;
  for (const file of feature.designs) {
    const at = feature.id + '/' + file.id;
    try {
      const { document } = store.read(feature.id, file.id);
      const { design, parts, scenarios } = deserialize(document);
      if (!isDeepStrictEqual(serialize(document.name, design, parts, scenarios), document))
        problems.push(at + ': content changes during a round trip');
      const findings = [...sourceFindings(design, domain ?? { operations: {}, sources: {} }), ...scenarioFindings(design, scenarios), ...pointFindings(design, domain ? domainFor(domain, design) : undefined)];
      for (const f of findings) lines.push(at + ' · ' + f.path + ' · ' + f.message);
      documents++;
    } catch (e) { problems.push(at + ': ' + e.message); }
  }
}

for (const design of designs) {
  const dir = `features/${design.feature}/${design.id}`;
  const at = `${design.feature}/${design.id}`;
  const [catalog, rulebook, model, screens] = await Promise.all(['catalog', 'rules', 'model', 'screens'].map((name) => load(`${dir}/${name}.ts`)));
  const requirements = JSON.parse(readFileSync(join(root, dir, 'requirements.json'), 'utf8'));
  const required = new Map(requirements.map((r) => [r.id, r]));
  const { mapped, internal, gaps } = catalog;
  const { rules } = rulebook;
  const isGap = (n) => Object.hasOwn(gaps, n);
  const wrong = (message) => problems.push(`${at}: ${message}`);

  // The design's own books agree with each other.
  for (const r of requirements) {
    for (const id of r.binds) if (!Object.hasOwn(mapped, id) && !Object.hasOwn(internal, id)) wrong(`${r.id} binds ${id}, which the catalog does not have`);
    for (const n of r.gaps) if (!isGap(n)) wrong(`${r.id} names gap ${n}, which the catalog does not have`);
  }
  for (const [id, rule] of Object.entries(rules)) {
    if (rule.fact && !Object.hasOwn(mapped, rule.fact)) wrong(`rule ${id} is carried by ${rule.fact}, which is not mapped`);
    if (rule.gap !== undefined && !isGap(rule.gap)) wrong(`rule ${id} names gap ${rule.gap}, which the catalog does not have`);
  }

  // The seats the design is being worked out for. Every screen is checked; only theirs count
  // toward what the requirements reach.
  const seats = screens.inScope ?? [...new Set(screens.frames.map((frame) => frame.seat))];
  // A requirement the owner ruled against is kept, with his ruling, and is not counted.
  const aside = requirements.filter((r) => r.setAside);
  const mine = requirements.filter((r) => !r.setAside && (r.seat === 'any' || seats.includes(r.seat)));
  const standing = { mapped: 0, derived: 0, gap: 0, none: 0 };
  const reached = new Set();
  const paths = new Map();
  for (const frame of screens.frames) if (seats.includes(frame.seat) && frame.kind) {
    if (!paths.has(frame.kind)) paths.set(frame.kind, { frames: 0, cited: new Set() });
    paths.get(frame.kind).frames++;
  }
  const ruled = new Set();
  const leaned = new Set();
  const facts = new Set();

  const envs = [
    ['as designed', model.envAsDesigned()],
    ['buildable today', { ...model.envAsDesigned(), built: model.builtToday() }],
    ['every gap open', { ...model.envAsDesigned(), built: model.builtAll(false) }],
  ];
  for (const [name, env] of envs) {
    for (const frame of screens.frames) {
      const where = `${frame.seat} "${frame.label}" (${name})`;
      let screen;
      try {
        screen = screens.still(frame, env);
      } catch (error) {
        wrong(`${where} does not draw: ${error.message}`);
        continue;
      }
      frameCount++;
      const counted = seats.includes(frame.seat);
      for (const says of said(screen)) {
        saidCount++;
        const bind = says.bind;
        if (bind !== undefined) {
          const how = catalog.standingOf(bind);
          if (name === 'as designed' && counted) standing[how]++;
          if (how === 'mapped' && !Object.hasOwn(mapped, bind)) wrong(`${where} binds ${bind}, which is not mapped`);
          if (how === 'derived') {
            if (bind.derived.length === 0 || !bind.how) wrong(`${where} has a worked-out value with no facts or no word on how`);
            for (const id of bind.derived) if (!Object.hasOwn(mapped, id)) wrong(`${where} works a value out from ${id}, which is not mapped`);
          }
          if (how === 'gap') {
            if (!isGap(bind.gap)) wrong(`${where} waits on gap ${bind.gap}, which the catalog does not have`);
            else if (counted) leaned.add(Number(bind.gap));
          }
          if (how === 'none' && !bind.none) wrong(`${where} has a part bound to nothing, with no word on why`);
          if (counted) for (const id of catalog.factsOf(bind)) facts.add(id);
        }
        for (const id of says.gate ?? []) {
          if (!Object.hasOwn(rules, id)) wrong(`${where} is gated by ${id}, which is not a rule`);
          if (counted) ruled.add(id);
        }
        for (const id of says.fr ?? []) {
          if (!required.has(id)) wrong(`${where} cites ${id}, which is not a requirement`);
          if (counted) {
            reached.add(id);
            paths.get(frame.kind)?.cited.add(id);
          }
        }
      }
    }
  }

  const unreached = mine.filter((r) => !reached.has(r.id));
  const shown = screens.frames.filter((frame) => seats.includes(frame.seat)).length;
  const unruled = Object.keys(rules).filter((id) => !ruled.has(id));
  const unused = Object.keys(mapped).filter((id) => !facts.has(id));
  lines.push(
    `${at}: ${seats.join(' and ')}; ${shown} reference frames; ${mine.length - unreached.length} of ${mine.length} requirements cited` +
      `${requirements.length - aside.length > mine.length ? ` (${requirements.length - aside.length - mine.length} more are for seats not in scope)` : ''}` +
      `${aside.length ? `, ${aside.length} set aside by the owner` : ''}; ` +
      `parts: ${standing.mapped} mapped, ${standing.derived} worked out, ${standing.gap} on a gap, ${standing.none} ours`,
  );
  if (!check) {
    for (const [kind, { frames, cited }] of paths) {
      const prefix = 'FR-' + kind.toUpperCase() + '-';
      const elsewhere = mine.filter((r) => r.id.startsWith(prefix) && reached.has(r.id) && !cited.has(r.id));
      lines.push('  ' + kind + ' · ' + frames + ' frames · ' + cited.size + ' references');
      if (elsewhere.length) lines.push('    cited only on other paths: ' + elsewhere.map((r) => r.id).join(', '));
    }
    const by = (topic) => unreached.filter((r) => r.topic === topic).map((r) => r.id.replace('FR-', ''));
    const topics = [...new Set(unreached.map((r) => r.topic))];
    lines.push(`  no screen cites ${unreached.length}:`);
    for (const topic of topics) lines.push(`    ${topic}: ${by(topic).join(', ')}`);
    lines.push(`  rules no screen names: ${unruled.join(', ') || 'none'}`);
    lines.push(`  gaps no part is bound to: ${Object.keys(gaps).filter((n) => !leaned.has(Number(n))).join(', ') || 'none'}`);
    lines.push(`  mapped facts no part draws: ${unused.length} of ${Object.keys(mapped).length}`);
    for (const id of unused) lines.push(`    ${id}`);
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  console.error(`designs: ${problems.length} wrong`);
  process.exit(1);
}
if (!check) for (const line of lines) console.log(line);
console.log(`designs: ${designs.length} ${designs.length === 1 ? 'design' : 'designs'}, ${documents} Playground ${documents === 1 ? 'file' : 'files'}, ${frameCount} drawings, ${saidCount} parts checked`);
