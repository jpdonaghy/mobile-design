// The gallery harness supplies the same Flutter build and fonts as the local site.
// Capture only the small set of representative variants used in this study.
import { startServer } from '../../../packages/aura_gallery/harness/server.mjs';
import { open } from '../../../tools/shot.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const subjects = {
  switch: 'on',
  button: 'primary',
  rating: 'rated',
  'progress-ring': 'default',
  'range-picker': 'range',
  avatar: 'xlarge',
  'date-picker': 'range',
};
const directory = resolve(import.meta.dirname, 'reference');
await mkdir(directory, { recursive: true });
const { server } = await startServer({ port: 0, bundle: '../../dist/flutter' });
const origin = 'http://127.0.0.1:' + server.address().port;
const { instance, page } = await open({ w: 1000, h: 1100, dpr: 3, media: 'reduced-motion' });
try {
  const markup = Object.entries(subjects)
    .map(
      ([id, variant]) =>
        '<div id="' + id + '" data-mode="inline" data-specimen="' + id + '" data-variant="' + variant + '"></div>',
    )
    .join('');
  await page.route(origin + '/sub/path/harness/proof.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `
    <!doctype html><html lang="en" data-theme="dark" data-density="comfortable" data-palette="cool" data-radius="soft" data-text-scale="1" data-motion="reduced" dir="ltr">
    <style>body{margin:0;display:grid;grid-template-columns:420px 420px;background:#111421} [data-specimen]{position:relative;width:360px;height:250px;overflow:hidden}#date-picker{height:720px;grid-column:2;grid-row:1/4}</style>
    <body>${markup}
    <script>window.measures={};
      document.addEventListener('aura:measures',e=>{measures[e.target.id]=Object.fromEntries(e.detail.measures.map(m=>[m.id,m.value]))});
    </script><script type="module" src="./harness.js"></script></body></html>`,
    }),
  );
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(origin + '/sub/path/harness/proof.html');
  await page.waitForFunction(
    (n) => window.harness?.readyLog.length >= n && Object.keys(window.measures).length >= n,
    Object.keys(subjects).length,
    { timeout: 20000 },
  );
  const measurements = await page.evaluate(() => window.measures);
  for (const [id, variant] of Object.entries(subjects)) {
    const box = page.locator('#' + id);
    await box.screenshot({ path: resolve(directory, id + '.png') });
    console.log(id, variant, measurements[id]);
  }
  await writeFile(
    resolve(directory, 'measurements.json'),
    JSON.stringify(
      Object.fromEntries(Object.entries(subjects).map(([id, variant]) => [id, { variant, ...measurements[id] }])),
      null,
      2,
    ) + '\n',
  );
} finally {
  await instance.close();
  server.close();
}
