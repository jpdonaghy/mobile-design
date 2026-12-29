// Resolve the same domain glob and Preview imports as the editor. No public
// directory, environment files or site plugins enter this independent build.
import { parentPort } from 'node:worker_threads';
import { build } from 'vite';
import { galleryIcons } from '../../site/lib/gallery-icons.ts';

const outputs = await build({
  configFile: false, publicDir: false, envFile: false, base: './', logLevel: 'silent',
  build: {
    write: false,
    lib: { entry: 'site/lib/playground/review-player.ts', formats: ['es'], fileName: 'player', cssFileName: 'player' },
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const files = new Map();
for (const { output } of [outputs].flat()) {
  for (const item of output) {
    if (item.fileName === 'player.js' && item.type === 'chunk' && !item.imports.length && !item.dynamicImports.length)
      files.set(item.fileName, Buffer.from(item.code));
    else if (item.fileName === 'player.css' && item.type === 'asset')
      files.set(item.fileName, Buffer.from(galleryIcons('./flutter/assets/fonts/MaterialIcons-Regular.otf') + item.source));
    else throw Error('The review player must be self-contained.');
  }
}
parentPort.postMessage(files);
