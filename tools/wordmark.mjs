// Works out the shape of a word in a typeface and writes it down as runs of ink, row by
// row, for the demo's particle canvas to fill. The font is read here and nowhere else:
// what is written holds no font, only where the letters are.
//   node tools/wordmark.mjs <font file, or the name of a font on this machine> <word> [out.ts] [rows]
import { readFile, stat, writeFile } from 'node:fs/promises';
import { open } from './shot.mjs';

const [fontFile, word, out = new URL('../site/lib/wordmark.ts', import.meta.url).pathname, rowsWanted = '280'] = process.argv.slice(2);
if (!fontFile || !word) {
  console.error('usage: node tools/wordmark.mjs <font file | font name> <word> [out.ts] [rows]');
  process.exit(1);
}

const isFile = await stat(fontFile).then((s) => s.isFile(), () => false);
const font = isFile ? (await readFile(fontFile)).toString('base64') : '';
const { instance, page } = await open({ w: 800, h: 600, dpr: 1 });
await page.setContent('<!doctype html><canvas></canvas>');
const mask = await page.evaluate(
  async ({ font, name, word, rows }) => {
    const canvas = document.querySelector('canvas');
    const g = canvas.getContext('2d', { willReadFrequently: true });
    let family = 'wordmark';
    if (font) {
      const bytes = Uint8Array.from(atob(font), (c) => c.charCodeAt(0));
      const face = new FontFace('wordmark', bytes.buffer);
      await face.load();
      document.fonts.add(face);
    } else {
      // A font on the machine is asked for by name, and a name it does not have is passed
      // over without a word. So ask twice, with a different face behind it each time: if
      // the word measures the same both times, it was set in the face that was named.
      family = JSON.stringify(name);
      const wide = (behind) => ((g.font = `1000px ${family}, ${behind}`), g.measureText(word).width);
      if (wide('monospace') !== wide('serif')) return { missing: true };
    }
    // Measure at a known size, then draw at the size that gives the rows asked for.
    g.font = `1000px ${family}`;
    let m = g.measureText(word);
    const size = (1000 * rows) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    g.font = `${size}px ${family}`;
    m = g.measureText(word);
    const width = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
    const height = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    canvas.width = width;
    canvas.height = height;
    g.font = `${size}px ${family}`;
    g.fillStyle = '#000';
    g.fillText(word, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    const data = g.getImageData(0, 0, width, height).data;
    const lines = [];
    for (let y = 0; y < height; y++) {
      const runs = [];
      let start = -1;
      for (let x = 0; x <= width; x++) {
        const ink = x < width && data[(y * width + x) * 4 + 3] > 127;
        if (ink && start < 0) start = x;
        else if (!ink && start >= 0) {
          runs.push(start.toString(36), (x - start).toString(36));
          start = -1;
        }
      }
      lines.push(runs.join(','));
    }
    return { width, height, rows: lines.join(';') };
  },
  { font, name: fontFile, word, rows: Number(rowsWanted) },
);
await instance.close();
if (mask.missing) {
  console.error(`${fontFile} is not a file, and this machine has no font of that name.`);
  process.exit(1);
}

const source = `/**
 * Demo only: the shape of the word the particle canvas draws. Each row is a list of runs
 * of ink, as start and length in base 36. Written by tools/wordmark.mjs from
 * ${isFile ? "the design system's own typeface" : `${fontFile}, a font on the machine it ran on`}; the font itself is not here.
 */
export const wordmark = {
  word: ${JSON.stringify(word)},
  width: ${mask.width},
  height: ${mask.height},
  rows: ${JSON.stringify(mask.rows)},
};
`;
await writeFile(out, source);
console.log(`${out}: ${mask.width} by ${mask.height}, ${source.length} bytes`);
