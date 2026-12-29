// Server and build only. Expose the same small index in dev and on a static host.
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
  linkSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { databaseSettings } from './workspace/settings.mjs';
import { format, limit, validSlug, validate } from '../site/lib/playground/document.ts';

const error = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};
const stat = (path) => lstatSync(path, { throwIfNoEntry: false });
const stale = () => error('This design or branch changed. Reopen it or save a separate copy.', 409);
const folders = (path) =>
  readdirSync(path, { withFileTypes: true })
    .filter((d) => d.isDirectory() && validSlug(d.name))
    .map((d) => d.name)
    .sort();

export function designStore(root = process.cwd(), validateDocument = validate) {
  const base = join(root, 'features');
  function branch() {
    try {
      return execFileSync('git', ['branch', '--show-current'], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      return '';
    }
  }
  function registered(feature) {
    return (
      validSlug(feature) &&
      stat(base)?.isDirectory() &&
      stat(join(base, feature))?.isDirectory() &&
      (stat(join(base, feature, 'feature.json'))?.isFile() ||
        stat(join(base, feature, 'workspace.json'))?.isFile())
    );
  }
  // A design can precede the first live scene. The live manifest takes over
  // discovery in the same folder when it arrives. Design URLs stay stable.
  function describe(id) {
    const live = join(base, id, 'feature.json');
    const inDesign = !stat(live)?.isFile();
    const source = inDesign ? join(base, id, 'workspace.json') : live;
    const { name, purpose, summary } = JSON.parse(readFileSync(source, 'utf8'));
    return { id, name, ...(inDesign ? { inDesign, purpose, summary } : {}) };
  }
  function createFeature(id, { branch: expected, name, purpose, summary }) {
    const valid = (value, max) => typeof value === 'string' && value.trim() && value.length <= max;
    if (!validSlug(id) || !stat(base)?.isDirectory() ||
        !valid(name, 80) || !valid(purpose, 160) || !valid(summary, 600))
      error('Give the feature a valid name, purpose and description.');
    if (!expected || branch() !== expected) stale();
    const folder = join(base, id);
    try {
      mkdirSync(folder);
    } catch (e) {
      if (e.code === 'EEXIST') error('This feature already exists. Open it or choose a different name.', 409);
      throw e;
    }
    const tmp = join(folder, 'workspace.json.' + randomUUID() + '.tmp');
    try {
      const metadata = { name: name.trim(), purpose: purpose.trim(), summary: summary.trim() };
      writeFileSync(tmp, JSON.stringify(metadata, null, 2) + '\n', { flag: 'wx' });
      if (branch() !== expected || stat(join(folder, 'feature.json'))) stale();
      linkSync(tmp, join(folder, 'workspace.json'));
      return { id, ...metadata, inDesign: true, designs: [] };
    } finally {
      if (stat(tmp)) unlinkSync(tmp);
      if (!stat(join(folder, 'workspace.json')) && !readdirSync(folder).length) rmdirSync(folder);
    }
  }
  function pathOf(feature, id) {
    if (!registered(feature) || !validSlug(id)) error('Unknown feature or invalid design ID.');
    const folder = join(base, feature, id);
    if (stat(folder) && !stat(folder).isDirectory()) error('Invalid design folder.');
    const path = join(folder, 'design.json');
    const file = stat(path);
    if (file && (!file.isFile() || file.nlink !== 1)) error('Invalid design path.');
    if (file?.size > limit) error('The design exceeds 1 MiB.', 413);
    return path;
  }
  function read(feature, id) {
    const path = pathOf(feature, id);
    if (!existsSync(path)) error('Design not found.', 404);
    const bytes = readFileSync(path);
    const document = validateDocument(JSON.parse(bytes.toString('utf8')));
    return { document, revision: createHash('sha256').update(bytes).digest('hex') };
  }
  function index() {
    return folders(base)
      .filter(registered)
      .map((feature) => ({
        ...describe(feature),
        designs: folders(join(base, feature))
          .filter((id) => stat(join(base, feature, id, 'design.json')))
          .map((id) => {
            try {
              return { id, name: read(feature, id).document.name };
            } catch {
              return { id, name: id, invalid: true };
            }
          }),
      }));
  }
  function save(feature, id, { branch: expected, revision, document }) {
    const path = pathOf(feature, id);
    const body = format(validateDocument(document));
    if (Buffer.byteLength(body) > limit) error('The design exceeds 1 MiB.', 413);
    if (!expected || branch() !== expected) stale();
    if (!existsSync(dirname(path))) {
      try {
        mkdirSync(dirname(path));
      } catch (e) {
        if (e.code !== 'EEXIST') throw e;
      }
    }
    pathOf(feature, id);
    const lock = path + '.lock',
      tmp = path + '.' + randomUUID() + '.tmp';
    try {
      writeFileSync(lock, '', { flag: 'wx' });
    } catch (e) {
      if (e.code === 'EEXIST') stale();
      throw e;
    }
    try {
      writeFileSync(tmp, body, { flag: 'wx' });
      if (
        branch() !== expected ||
        (stat(pathOf(feature, id)) ? read(feature, id).revision : null) !== revision
      )
        stale();
      if (revision === null) {
        try {
          linkSync(tmp, path);
        } catch (e) {
          if (e.code === 'EEXIST') stale();
          throw e;
        }
        unlinkSync(tmp);
      } else renameSync(tmp, path);
      return read(feature, id);
    } finally {
      if (stat(tmp)) unlinkSync(tmp);
      unlinkSync(lock);
    }
  }
  return { index, read, save, createFeature, branch };
}

async function bodyOf(req) {
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > limit + 4096) error('The design exceeds 1 MiB.', 413);
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    error('Invalid JSON. Please try again.');
  }
}

export default function playgroundLibrary() {
  const store = designStore();
  return {
    name: 'aura-playground-library',
    hooks: {
      'astro:server:setup': async ({ server }) => {
        // Never start the workspace during a Gallery build. A missing database
        // must fail closed instead of falling back to writes in the checkout.
        let workspace;
        let identify;
        if (process.env.AURA_WORKSPACE === '1') {
          const { identifyLocal } = await import('./workspace/access.mjs');
          identify = identifyLocal(process.env);
          // Load the Node service only in the local integration, outside Vite's site graph.
          const { connectWorkspace } = await import(/* @vite-ignore */ new URL('./workspace-store.ts', import.meta.url).href);
          workspace = await connectWorkspace(databaseSettings());
          server.httpServer?.once('close', () => workspace.close());
        }
        server.middlewares.use(async (req, res, next) => {
          const url = req.url.split('?')[0];
          const local =
            ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
            /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host);
          const ownOrigin = 'http://' + req.headers.host;
          const sameOrigin = local && (!req.headers.origin || req.headers.origin === ownOrigin) &&
            (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin');
          // These content-addressed files contain public player code only.
          // Review data requires the authenticated API and never enters a URL.
          if (workspace && /^(?:\/sub\/path)?\/playground\/runtime\//.test(url)) {
            const runtime = url.match(/^(?:\/sub\/path)?\/playground\/runtime\/([0-9a-f]{64})\/(.+)$/);
            const asset = runtime && sameOrigin && req.method === 'GET' && workspace.runtimeFile(runtime[1], runtime[2]);
            if (!asset) {
              res.writeHead(404, { 'Cache-Control': 'no-store' });
              return res.end();
            }
            res.writeHead(200, {
              'Content-Type': asset.type, 'Cache-Control': 'no-store',
              'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin',
              'Content-Security-Policy': "frame-ancestors 'self'; default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:",
            });
            return res.end(asset.bytes);
          }
          const route = url.match(/^(?:\/sub\/path)?\/playground\/(library|workspace)\/(.+)\.json$/);
          if (!route) return next();
          const privateRoute = route[1] === 'workspace';
          const path = route[2];
          const match = path.match(/^([a-z0-9-]+)\/([a-z0-9-]+)$/);
          const create = path.match(/^features\/([a-z0-9-]+)\/new$/);
          const history = privateRoute
            ? path.match(/^([a-z0-9-]+)\/([a-z0-9-]+)\/(history|restore|presence|revisions\/([a-z0-9-]+))$/)
            : null;
          // Three segments keep ordinary designs under a feature called
          // "reviews" accessible through the two-segment library route.
          const review = privateRoute ? path.match(/^reviews\/([\da-fA-F-]+)\/(fixed|feedback|journey|comparison|comparison-feedback)$/) : null;
          const listReviews = privateRoute && path === 'reviews';
          const preview = privateRoute && path === 'reviews/preview/runtime';
          const sharing = privateRoute && path === 'sharing';
          const share = privateRoute && path.match(/^sharing\/access\/(preview|approve|revoke|read)$/)?.[1];
          const inbox = privateRoute && path === 'proposals';
          const permit = privateRoute && path.match(/^proposals\/access\/(index|preview|approve|revoke)$/)?.[1];
          const detail = privateRoute && path.match(/^proposals\/([\da-fA-F-]+)\/inspect$/)?.[1];
          const decide = privateRoute && path === 'proposals/actions/decide';
          const external = privateRoute && path === 'proposals/client/draft';
          const proposal = inbox || permit || detail || decide || external;
          if (!proposal && !match && !create && !history && !review && !listReviews && !preview &&
              !sharing && !share && path !== 'index') return next();
          const [, feature, id, action, revision] = match ?? create ?? history ?? [];
          const send = (status, data) => {
            res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify(data));
          };
          try {
            let target, access;
            if (privateRoute) {
              // Separate client credentials from browser authentication.
              // Only an approved proposal profile may work on an alternative.
              if (external) {
                if (workspace?.sharingEnabled && sameOrigin && req.headers['x-aura-design'] === '1' &&
                    !req.headers.origin && !req.headers['sec-fetch-site'] && req.method === 'POST' && req.url === url &&
                    req.headers['content-type'] === 'application/json') {
                  try {
                    return send(200, await workspace.propose(req.headers, await bodyOf(req)));
                  } catch (e) {
                    // Only the public operation interpreter may supply repair advice.
                    if (e.operationError === true) return send(422, { error: e.message });
                    if (e.status === 409) return send(409, { error: 'Check your current draft and request ID.' });
                    if ([400, 413, 422].includes(e.status)) return send(400, { error: 'Check operation limits and arguments.' });
                  }
                }
                return send(403, { error: 'No proposal access.' });
              }
              if (share === 'read') {
                if (workspace?.sharingEnabled && sameOrigin && req.headers['x-aura-design'] === '1' &&
                    !req.headers.origin && !req.headers['sec-fetch-site'] && req.method === 'GET' && req.url === url &&
                    !req.headers['transfer-encoding'] && !Number(req.headers['content-length'])) {
                  try {
                    return send(200, await workspace.readContext(req.headers));
                  } catch {}
                }
                return send(403, { error: 'No active share.' });
              }
              if (!workspace) return send(404, { error: 'Start the local workspace to open this design.' });
              if (!sameOrigin || req.headers['x-aura-design'] !== '1')
                return send(403, { error: 'Open the workspace on this computer.' });
              const identity = identify(req.headers.authorization);
              if (!identity) return send(401, { error: 'Enter a valid local workspace key.' });
              target = workspace.forIdentity(identity);
              access = await target.access();
              if (process.env.AURA_WORKSPACE_COPY) access.copyName = process.env.AURA_WORKSPACE_COPY;
              const expected = req.headers['x-aura-workspace'];
              if ((expected || share || proposal || action === 'presence') && access.workspaceId !== expected)
                return send(409, { error: 'A different workspace is running. Reconnect to the original workspace.' });
              // The store checks current membership again in the same transaction
              // as the write. Reviewers may comment but cannot record decisions.
              if (req.method !== 'GET' && !access.writable && !['feedback', 'comparison-feedback'].includes(review?.[2]))
                return send(403, { error: 'This workspace is read only for this identity.' });
            } else {
              // Use Astro's live runner so checkout validation sees catalog edits.
              const schema = await server.environments.ssr.runner.import('/site/lib/playground/document.ts');
              target = designStore(process.cwd(), schema.validate);
            }
            if (req.method === 'GET') {
              if (inbox) return send(200, await target.proposals());
              if (detail) return send(200, await target.proposal(detail));
              if (permit === 'index') return send(200, await target.proposalAccess());
              if (proposal) return send(405, { error: 'Open Proposals in Playground.' });
              if (sharing) return send(200, await target.sharing());
              if (share) return send(405, { error: 'Manage access from Playground.' });
              if (privateRoute && path === 'index' && access.writable) {
                access.presence = true;
                // Registry problems must never prevent ordinary design and recovery.
                if (workspace.sharingEnabled) {
                  try {
                    if ((await target.sharing()).recipients.length) access.sharing = true;
                    if ((await target.proposalAccess()).recipients.length) access.proposing = true;
                  } catch { /* Keep private client permissions off. */ }
                }
                if (access.proposing || await target.hasProposals()) access.proposals = true;
              }
              if (create) return send(405, { error: 'Use the library to create a feature.' });
              if (listReviews) return send(200, { reviews: await target.reviews(), journeys: await target.journeys(),
                comparisons: await target.comparisons(), ...access });
              if (preview) return send(200, { ...await target.previewRuntime(), ...access });
              if (review) {
                if (review[2] === 'comparison') return send(200, { ...await target.comparison(review[1]), ...access });
                if (review[2] === 'journey') return send(200, { ...await target.journey(review[1]), ...access });
                if (review[2] !== 'fixed') return send(405, { error: 'Open the fixed review for its feedback.' });
                return send(200, { ...await target.review(review[1]), ...access });
              }
              if (action === 'presence') return send(405, { error: 'Open the design to join.' });
              if (action === 'restore') return send(405, { error: 'Restore through design history.' });
              if (action === 'history') return send(200, { revisions: await target.history(feature, id), ...access });
              const result = feature ? await target.read(feature, id, revision) : { features: await target.index() };
              if (privateRoute) return send(200, { ...result, ...access });
              if (workspace) return send(200, { ...result, writable: false, workspace: local });
              const branch = target.branch();
              return send(200, { ...result, branch, writable: !!branch && local });
            }
            if (
              (!feature && !review && !share && !permit && !decide) ||
              req.method !== 'PUT' ||
              !local || (workspace && !privateRoute) ||
              req.headers.origin !== ownOrigin ||
              req.headers['content-type'] !== 'application/json' ||
              req.headers['x-aura-design'] !== '1'
            )
              return send(403, { error: 'Save from the local Gallery.' });
            if (decide) return send(200, await target.decideProposal(await bodyOf(req)));
            if (permit) {
              if (permit === 'index') return send(405, { error: 'Open Proposals in Playground.' });
              const input = await bodyOf(req);
              if (permit === 'preview') return send(200, await target.previewProposal(input));
              if (permit === 'approve') return send(200, await target.permitProposal(input));
              return send(200, await target.revokeProposal(input));
            }
            if (share) {
              const input = await bodyOf(req);
              if (share === 'preview') return send(200, await target.previewShare(input));
              if (share === 'approve') return send(200, await target.approveShare(input));
              return send(200, await target.revokeShare(input));
            }
            if (review) {
              const input = await bodyOf(req);
              if (review[2] === 'comparison') return send(200, { ...await target.createComparison(review[1], input), ...access });
              if (review[2] === 'comparison-feedback') return send(200, { ...await target.comparisonFeedback(review[1], input), ...access });
              if (review[2] === 'journey') return send(200, { ...await target.createJourney(review[1], input), ...access });
              const result = review[2] === 'fixed'
                ? await target.createReview(review[1], input)
                : await target.feedback(review[1], input);
              return send(200, { ...result, ...access });
            }
            if (create) return send(201, await target.createFeature(feature, await bodyOf(req)));
            if (action === 'presence') return send(200, await target.presence(feature, id, await bodyOf(req)));
            if (action === 'restore') return send(200, await target.restore(feature, id, await bodyOf(req)));
            if (history) return send(405, { error: 'Saved revisions are read only.' });
            return send(200, await target.save(feature, id, await bodyOf(req)));
          } catch (e) {
            if (privateRoute && !e.status)
              return send(503, { error: 'Workspace unavailable. Your changes are still open. Try again.' });
            send(e.status ?? 400, { error: e.code ? 'Could not access the design file.' : e.message });
          }
        });
      },
      'astro:build:done': ({ dir }) => {
        const library = join(fileURLToPath(dir), 'playground', 'library');
        const features = store.index();
        mkdirSync(library, { recursive: true });
        writeFileSync(join(library, 'index.json'), JSON.stringify({ features, writable: false }));
        for (const f of features)
          for (const d of f.designs) {
            mkdirSync(join(library, f.id), { recursive: true });
            writeFileSync(join(library, f.id, d.id + '.json'), JSON.stringify(store.read(f.id, d.id)));
          }
      },
    },
  };
}

// A partially migrated bench keeps its route but appears once in discovery.
export function galleryDesigns(benches, root = process.cwd()) {
  const all = new Map(benches.map((b) => [b.feature + '/' + b.id, { ...b, bench: true, editable: false }]));
  for (const feature of designStore(root).index())
    for (const d of feature.designs) {
      if (d.invalid) continue;
      const key = feature.id + '/' + d.id;
      const bench = all.get(key);
      all.set(key, {
        feature: feature.id,
        id: d.id,
        name: d.name,
        editable: true,
        bench: !!bench,
        summary: bench?.summary ?? (feature.inDesign
          ? feature.name + ' · In design. ' + feature.purpose
          : feature.name + ' design in Playground.'),
      });
    }
  return [...all.values()];
}
