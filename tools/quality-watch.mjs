import { mkdirSync, watch } from 'node:fs';
import { spawn } from 'node:child_process';
import { relative } from 'node:path';
import { affectsQuality, readReport, sourceVersion } from './quality-state.mjs';

// Only a dashboard with stale results asks for work. No background audits on ordinary visits.
export default function qualityWatch() {
  return { name: 'aura-quality', hooks: {
    'astro:server:setup': ({ server }) => {
      let timer, queued, worker;
      const send = event => server.ws.send({ type: 'custom', event, data: {} });
      const notify = () => {
        clearTimeout(timer);
        timer = setTimeout(() => send('aura:quality'), 350);
      };
      const changed = (_, file) => {
        if (affectsQuality(relative(process.cwd(), file))) notify();
      };
      const schedule = () => {
        clearTimeout(queued);
        queued = setTimeout(() => {
          if (worker || readReport().version === sourceVersion()) return;
          worker = spawn(process.execPath, ['tools/quality-scan.mjs', '--dev'], {
            stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' },
          });
          worker.once('exit', code => {
            worker = undefined;
            if (code && code !== 2) send('aura:quality-failed');
            else notify();
          });
        }, 2500);
      };
      server.ws.on('aura:quality-scan', schedule);
      server.watcher.on('all', changed);
      mkdirSync('.quality', { recursive: true });
      const reports = watch('.quality', (_, file) => { if (file === 'latest.json') notify(); });
      server.httpServer?.once('close', () => {
        clearTimeout(timer);
        clearTimeout(queued);
        reports.close();
        worker?.kill();
        server.watcher.off('all', changed);
        server.ws.off('aura:quality-scan', schedule);
      });
    },
  } };
}
