#!/usr/bin/env node
// The icon generator. The name tables in specs/foundations/iconography.md are the icon set; this
// reads every row and writes the Dart enum and its glyph table:
//
//   packages/aura/lib/src/components/icon/icon_names.g.dart
//
//   node tools/icons.mjs           write; prints the count of names
//   node tools/icons.mjs --check   exit 1 if the file on disk differs from what would be written
//
// Font glyphs: each Material Icons name in a table is looked up in the Flutter SDK's own icon data
// (packages/flutter/lib/src/material/icons.dart, the SDK pinned in ./.flutter, else the one on
// PATH) for its code point in the MaterialIcons font. A name the SDK does not have stops the run.
//
// Mirroring follows the table's "Mirrors in RTL" column only. The SDK's own matchTextDirection
// flag is not used; where the two disagree the run lists them, for the record.
//
// Two rows name no font glyph:
// - `arrow_forward rotated -45 deg` (northEast): the forward arrow, turned, never mirrored.
// - `(vendored Material Symbols outline SVG)` (folderOpen, editSquare): the outline path data
//   below, converted to path commands on the same 24-unit grid as the font.

import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const SPEC = 'specs/foundations/iconography.md';
const OUT = 'packages/aura/lib/src/components/icon/icon_names.g.dart';

// Material Symbols Outlined, weight 400, fill 0, grade 0, optical size 24, viewBox 0 -960 960 960.
// From google/material-design-icons, symbols/web/<name>/materialsymbolsoutlined/<name>_24px.svg.
// Apache License 2.0, Copyright Google LLC.
const VENDORED = {
  folderOpen: {
    source: 'folder_open',
    d: 'M160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h240l80 80h320q33 0 56.5 23.5T880-640H447l-80-80H160v480l96-320h684L837-217q-8 26-29.5 41.5T760-160H160Zm84-80h516l72-240H316l-72 240Zm0 0 72-240-72 240Zm-84-400v-80 80Z',
  },
  editSquare: {
    source: 'edit_square',
    d: 'M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h357l-80 80H200v560h560v-278l80-80v358q0 33-23.5 56.5T760-120H200Zm280-360ZM360-360v-170l367-367q12-12 27-18t30-6q16 0 30.5 6t26.5 18l56 57q11 12 17 26.5t6 29.5q0 15-5.5 29.5T897-728L530-360H360Zm481-424-56-56 56 56ZM440-440h56l232-232-28-28-29-28-231 231v57Zm260-260-29-28 29 28 28 28-28-28Z',
  },
};

function fail(message) {
  console.error(`icons: ${message}`);
  process.exit(1);
}

// ------------------------------------------------------------------------------------------------
// The SDK's icon data.

function sdkRoot() {
  const pinned = join(root, '.flutter');
  if (existsSync(join(pinned, 'bin/flutter'))) return pinned;
  try {
    const bin = execFileSync('which', ['flutter'], { encoding: 'utf8' }).trim();
    return resolve(dirname(realpathSync(bin)), '..');
  } catch {
    fail('no Flutter SDK: neither ./.flutter nor `flutter` on PATH');
  }
}

function readSdk() {
  const sdk = sdkRoot();
  const file = join(sdk, 'packages/flutter/lib/src/material/icons.dart');
  if (!existsSync(file)) fail(`no icon data at ${file}`);
  const text = readFileSync(file, 'utf8');
  const glyphs = new Map();
  const pattern = /static const IconData (\w+) = IconData\(([^)]*)\);/g;
  for (const [, name, args] of text.matchAll(pattern)) {
    const point = /^\s*(0x[0-9a-f]+)\s*,/.exec(args);
    if (!point || !/fontFamily: 'MaterialIcons'/.test(args)) fail(`unexpected IconData form for ${name}: ${args}`);
    const rest = args.replace(point[0], '').replace(/fontFamily: 'MaterialIcons'/, '').replace(/matchTextDirection: true/, '');
    if (rest.replace(/[\s,]/g, '') !== '') fail(`unexpected IconData argument for ${name}: ${args}`);
    glyphs.set(name, { codePoint: point[1], directional: /matchTextDirection: true/.test(args) });
  }
  if (glyphs.size < 1000) fail(`only ${glyphs.size} glyphs read from ${file}; has its format changed?`);
  let version = 'unknown version';
  const stamp = join(sdk, 'bin/cache/flutter.version.json');
  if (existsSync(stamp)) version = JSON.parse(readFileSync(stamp, 'utf8')).frameworkVersion ?? version;
  return { glyphs, version };
}

// ------------------------------------------------------------------------------------------------
// The tables.

function readTables() {
  const text = readFileSync(join(root, SPEC), 'utf8');
  const start = text.indexOf('\n## Glyph names');
  if (start < 0) fail(`${SPEC} has no "## Glyph names" section`);
  const end = text.indexOf('\n## ', start + 1);
  const section = text.slice(start, end < 0 ? undefined : end);
  const rows = [];
  let group = null;
  for (const line of section.split('\n')) {
    const heading = /^### (.+)$/.exec(line);
    if (heading) group = heading[1].trim();
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells[0] === 'Name' || /^-+$/.test(cells[0])) {
      if (cells[0] === 'Name' && cells.join('|') !== 'Name|Outline glyph (Material Icons)|Solid glyph (`filled: true`)|Mirrors in RTL') {
        fail(`unexpected table header under "${group}": ${line}`);
      }
      continue;
    }
    if (cells.length !== 4) fail(`row with ${cells.length} cells under "${group}": ${line}`);
    const [name, outline, solid, mirrors] = cells.map((cell) => cell.replace(/^`(.*)`$/, '$1'));
    if (!/^[a-z][A-Za-z0-9]*$/.test(name)) fail(`not a name: ${cells[0]}`);
    if (mirrors !== '' && mirrors !== 'yes') fail(`${name}: "Mirrors in RTL" is "${mirrors}", not blank or yes`);
    rows.push({ name, outline, solid: solid || null, mirrors: mirrors === 'yes', group });
  }
  const seen = new Set();
  for (const row of rows) {
    if (seen.has(row.name)) fail(`${row.name} appears twice`);
    seen.add(row.name);
  }
  return rows;
}

// ------------------------------------------------------------------------------------------------
// SVG path data to Dart path commands on the 24-unit grid.

function svgToDart(d, name) {
  const token = /[MmLlHhVvQqTtCcSsZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g;
  // Anything the tokenizer would skip (an arc, say) would silently drop geometry.
  if (d.replace(token, '').replace(/[\s,]/g, '') !== '') fail(`${name}: path data has commands this converter does not read`);
  const tokens = d.match(token);
  const out = [];
  const g = (v) => +(v / 40).toFixed(4);
  const gx = (x) => g(x);
  const gy = (y) => g(y + 960);
  let i = 0;
  let cmd = null;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let cx = null; // last control point, for T and S
  let cy = null;
  let lastQuad = false;
  let lastCubic = false;
  const num = () => {
    const t = tokens[i++];
    if (t === undefined || /[A-Za-z]/.test(t)) fail(`${name}: path data ends or breaks inside ${cmd}`);
    return parseFloat(t);
  };
  const emit = (op, ...pts) => out.push(`..${op}(${pts.join(', ')})`);
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
    else if (cmd === null) fail(`${name}: path data starts without a command`);
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    let quad = false;
    let cubic = false;
    switch (cmd.toUpperCase()) {
      case 'M': {
        x = ox + num();
        y = oy + num();
        sx = x;
        sy = y;
        emit('moveTo', gx(x), gy(y));
        cmd = rel ? 'l' : 'L'; // further pairs are line-tos
        break;
      }
      case 'L':
        x = ox + num();
        y = oy + num();
        emit('lineTo', gx(x), gy(y));
        break;
      case 'H':
        x = ox + num();
        emit('lineTo', gx(x), gy(y));
        break;
      case 'V':
        y = oy + num();
        emit('lineTo', gx(x), gy(y));
        break;
      case 'Q': {
        const x1 = ox + num();
        const y1 = oy + num();
        x = ox + num();
        y = oy + num();
        emit('quadraticBezierTo', gx(x1), gy(y1), gx(x), gy(y));
        cx = x1;
        cy = y1;
        quad = true;
        break;
      }
      case 'T': {
        const x1 = lastQuad ? 2 * x - cx : x;
        const y1 = lastQuad ? 2 * y - cy : y;
        x = ox + num();
        y = oy + num();
        emit('quadraticBezierTo', gx(x1), gy(y1), gx(x), gy(y));
        cx = x1;
        cy = y1;
        quad = true;
        break;
      }
      case 'C': {
        const x1 = ox + num();
        const y1 = oy + num();
        const x2 = ox + num();
        const y2 = oy + num();
        x = ox + num();
        y = oy + num();
        emit('cubicTo', gx(x1), gy(y1), gx(x2), gy(y2), gx(x), gy(y));
        cx = x2;
        cy = y2;
        cubic = true;
        break;
      }
      case 'S': {
        const x1 = lastCubic ? 2 * x - cx : x;
        const y1 = lastCubic ? 2 * y - cy : y;
        const x2 = ox + num();
        const y2 = oy + num();
        x = ox + num();
        y = oy + num();
        emit('cubicTo', gx(x1), gy(y1), gx(x2), gy(y2), gx(x), gy(y));
        cx = x2;
        cy = y2;
        cubic = true;
        break;
      }
      case 'Z':
        x = sx;
        y = sy;
        emit('close');
        cmd = null;
        break;
      default:
        fail(`${name}: path command ${cmd} is not supported`);
    }
    lastQuad = quad;
    lastCubic = cubic;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------
// Output.

function dartFont(codePoint, mirrors) {
  return `IconData(${codePoint}, fontFamily: 'MaterialIcons'${mirrors ? ', matchTextDirection: true' : ''})`;
}

function generate() {
  const { glyphs, version } = readSdk();
  const rows = readTables();
  const missing = [];
  const disagreements = [];
  const lookup = (glyph, row) => {
    const found = glyphs.get(glyph);
    if (!found) missing.push(`${row.name}: ${glyph}`);
    return found;
  };

  const entries = [];
  const docs = [];
  const tracers = [];
  for (const row of rows) {
    const vendored = /^\(vendored Material Symbols outline SVG\)$/.test(row.outline);
    const turned = /^(\w+) rotated (-?\d+) deg$/.exec(row.outline);
    if (vendored) {
      const source = VENDORED[row.name];
      if (!source) fail(`${row.name} is marked vendored but this script carries no path data for it`);
      if (row.solid) fail(`${row.name}: a vendored glyph with a solid form is not supported`);
      const fn = `_trace${row.name[0].toUpperCase()}${row.name.slice(1)}`;
      tracers.push(
        `/// Material Symbols Outlined \`${source.source}\` (weight 400, fill 0, optical size 24),\n` +
          `/// moved from its 0 -960 960 960 view box onto the 24-unit grid.\n` +
          `void ${fn}(Path path) {\n  path\n    ${svgToDart(source.d, row.name).join('\n    ')};\n}`,
      );
      entries.push(`AuraIconName.${row.name}: AuraPathGlyph(${fn}${row.mirrors ? ', mirrors: true' : ''})`);
      docs.push(`Material Symbols \`${source.source}\`, outline path data.`);
      continue;
    }
    if (turned) {
      if (row.mirrors) fail(`${row.name}: a turned glyph is fixed and cannot mirror`);
      const found = lookup(turned[1], row);
      if (!found) continue;
      entries.push(
        `AuraIconName.${row.name}: AuraFontGlyph(${dartFont(found.codePoint, false)}, degrees: ${Number(turned[2])})`,
      );
      docs.push(`\`${turned[1]}\` turned ${turned[2]} degrees; never mirrored.`);
      continue;
    }
    if (!/^[a-z0-9_]+$/.test(row.outline)) fail(`${row.name}: outline glyph "${row.outline}" is not a Material Icons name`);
    const outline = lookup(row.outline, row);
    const solid = row.solid ? lookup(row.solid, row) : null;
    if (!outline || (row.solid && !solid)) continue;
    if (outline.directional !== row.mirrors) {
      disagreements.push(`${row.name} (${row.outline}): table ${row.mirrors ? 'mirrors' : 'fixed'}, SDK ${outline.directional ? 'mirrors' : 'fixed'}`);
    }
    const args = [dartFont(outline.codePoint, row.mirrors)];
    if (solid) args.push(`solid: ${dartFont(solid.codePoint, row.mirrors)}`);
    entries.push(`AuraIconName.${row.name}: AuraFontGlyph(${args.join(', ')})`);
    docs.push(`\`${row.outline}\`${row.solid ? `; filled: \`${row.solid}\`` : ''}${row.mirrors ? '; mirrors in right-to-left' : ''}.`);
  }
  if (missing.length) fail(`no glyph in the SDK (${version}) for:\n  ${missing.join('\n  ')}`);

  let group = null;
  const values = [];
  rows.forEach((row, index) => {
    if (row.group !== group) {
      group = row.group;
      values.push(`${index ? '\n' : ''}  // ${group}`);
    }
    values.push(`  /// ${docs[index]}\n  ${row.name},`);
  });

  const text = [
    `// Generated by tools/icons.mjs from ${SPEC} (the name tables)`,
    `// and the MaterialIcons code points in the Flutter SDK's`,
    `// packages/flutter/lib/src/material/icons.dart (Flutter ${version}).`,
    '// Do not edit: change the tables and run `node tools/icons.mjs`.',
    '// dart format off',
    '',
    "import 'package:flutter/widgets.dart';",
    '',
    "import 'icon_glyph.dart';",
    '',
    `/// Every icon in the set: ${rows.length} names, one per row of the name tables in`,
    '/// foundations/iconography.md. The set is closed.',
    'enum AuraIconName {',
    values.join('\n'),
    '}',
    '',
    '/// The glyph each name draws. Every font glyph is a const [IconData], so a release build can',
    '/// subset the MaterialIcons font to the glyphs listed here.',
    'const Map<AuraIconName, AuraIconGlyph> auraIconGlyphs = <AuraIconName, AuraIconGlyph>{',
    ...entries.map((entry) => `  ${entry},`),
    '};',
    '',
    tracers.join('\n\n'),
    '',
  ].join('\n');
  const catalog = rows.map(({name, group, mirrors, solid, outline}) => {
    const [key, angle] = outline.split(' rotated ');
    const point = glyphs.get(key)?.codePoint;
    return {name, group, mirrors, path: VENDORED[name]?.d, turn: angle ? parseInt(angle) : undefined,
      glyph: point ? String.fromCodePoint(Number(point)) : undefined,
      filled: solid ? String.fromCodePoint(Number(glyphs.get(solid).codePoint)) : undefined};
  });
  return { text, count: rows.length, disagreements, version, catalog };
}

const { text, count, disagreements, version, catalog } = generate();
const web = join(root, 'site/lib/icons.g.json');
const json = JSON.stringify(catalog, null, 2) + '\n';
const target = join(root, OUT);
if (process.argv.includes('--check')) {
  if (!existsSync(web) || readFileSync(web, 'utf8') !== json) fail('Gallery icons are stale. Run node tools/icons.mjs');
  if (!existsSync(target) || readFileSync(target, 'utf8') !== text) {
    fail(`${relative(root, target)} is stale; run \`node tools/icons.mjs\``);
  }
  console.log(`icons: up to date, ${count} names`);
} else {
  writeFileSync(target, text);
  writeFileSync(web, json);
  console.log(`icons: ${count} names written to ${OUT} (Flutter ${version})`);
  if (disagreements.length) {
    console.log(`icons: mirroring follows the table; the SDK's own direction flag differs for ${disagreements.length}:`);
    for (const line of disagreements) console.log(`  ${line}`);
  }
}
