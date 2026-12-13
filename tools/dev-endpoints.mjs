// Dev-only endpoints that let the owner record a pick or a review from the gallery.
// An Astro integration: it mounts middleware on the dev server, so none of this exists in a
// build, and a built site is a read-only record.
//
//   POST …/__aura/decide   { id, pick, note? }      specs/decisions.json
//   POST …/__aura/review   { id, verdict, text? }   reviews/<id>.md, and the spec's status
//
// Matched by the end of the path, whatever the base. Answers are JSON. Files are written
// whole to a temporary file beside the target and renamed over it, one request at a time,
// and under a lock, since more than one dev server may be running on the same files.
import { mkdir, readdir, readFile, rename, rm, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const DECISIONS = join(ROOT, 'specs', 'decisions.json');
const COMPONENTS = join(ROOT, 'specs', 'components');
const REVIEWS = join(ROOT, 'reviews');
const ROUTE = /\/__aura\/(decide|review)(?:\/(?:index\.html)?)?$/;
const MAX_BODY = 64 * 1024;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Where the file watcher does not look, so taking the lock reloads nothing.
const LOCK = join(ROOT, 'node_modules', '.aura-endpoints.lock');

/** A refusal the client can show as it is. */
class Refusal extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Today on this machine, as YYYY-MM-DD. */
function today() {
  const now = new Date();
  const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** One line of free text: whitespace collapsed, ends trimmed. */
function line(/** @type {unknown} */ value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

/** @param {string} file @param {string} text */
async function writeAtomic(file, text) {
  const temp = join(dirname(file), `.${basename(file)}.${process.pid}.${Date.now()}.tmp`);
  try {
    await writeFile(temp, text);
    await rename(temp, file);
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  }
}

/**
 * Run one read-modify-write with the lock held: a directory, made or not in one step. A lock
 * older than ten seconds was left by a server that stopped, and is taken over.
 * @template T @param {() => Promise<T>} work @returns {Promise<T>}
 */
async function locked(work) {
  const start = Date.now();
  for (;;) {
    try {
      await mkdir(LOCK);
      break;
    } catch (error) {
      if (/** @type {any} */ (error).code !== 'EEXIST') throw error;
      const age = await stat(LOCK).then((s) => Date.now() - s.mtimeMs, () => 0);
      if (age > 10_000) await rm(LOCK, { recursive: true, force: true });
      else if (Date.now() - start > 5_000) throw new Refusal(503, 'Another dev server is writing. Try again.');
      else await new Promise((done) => setTimeout(done, 25));
    }
  }
  try {
    return await work();
  } finally {
    await rm(LOCK, { recursive: true, force: true });
  }
}

/** @param {import('node:http').IncomingMessage} req @returns {Promise<any>} */
async function readJson(req) {
  const type = String(req.headers['content-type'] ?? '');
  if (!type.toLowerCase().startsWith('application/json')) throw new Refusal(415, 'Send JSON.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Refusal(413, 'Too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Refusal(400, 'Not valid JSON.');
  }
}

/** @param {any} body */
async function decide(body) {
  const id = typeof body?.id === 'string' ? body.id : '';
  const pick = body?.pick ?? null;
  if (pick !== null && typeof pick !== 'string') throw new Refusal(400, 'A pick is an option id, or null.');
  if (body?.note != null && typeof body.note !== 'string') throw new Refusal(400, 'A note is text.');

  const data = JSON.parse(await readFile(DECISIONS, 'utf8'));
  const entry = (data.decisions ?? []).find((/** @type {any} */ d) => d.id === id);
  if (!entry) throw new Refusal(400, `No decision "${id}".`);
  if (entry.status !== 'open' && entry.status !== 'decided') throw new Refusal(400, `"${id}" is not open.`);
  const options = Array.isArray(entry.options) ? entry.options : [];
  if (pick !== null && !options.some((/** @type {any} */ o) => o.id === pick)) throw new Refusal(400, `"${id}" has no option "${pick}".`);

  entry.pick = pick;
  entry.note = line(body?.note) || null;
  entry.decided = pick === null ? null : today();
  entry.status = pick === null ? 'open' : 'decided';
  await writeAtomic(DECISIONS, JSON.stringify(data, null, 2) + '\n');

  const open = data.decisions.filter((/** @type {any} */ d) => d.status === 'open').length;
  return { ok: true, decision: entry, open, said: pick === null ? `${id}: open again` : `${id}: ${pick}` };
}

/** The spec whose front matter says id: <id>, under specs/components. */
async function findSpec(/** @type {string} */ id) {
  const files = (await readdir(COMPONENTS, { recursive: true })).filter((f) => f.endsWith('.md'));
  for (const name of files) {
    const file = join(COMPONENTS, name);
    const text = await readFile(file, 'utf8');
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
    const found = /^id:\s*["']?([^"'\s]+)["']?\s*$/m.exec(head)?.[1];
    if (found === id) return { file, text };
  }
  return null;
}

/** @param {any} body */
async function review(body) {
  const id = typeof body?.id === 'string' ? body.id : '';
  const verdict = body?.verdict;
  if (verdict !== 'certified' && verdict !== 'note') throw new Refusal(400, 'A verdict is "certified" or "note".');
  const text = line(body?.text);
  if (verdict === 'note' && !text) throw new Refusal(400, 'A note needs its text.');
  const spec = ID.test(id) ? await findSpec(id) : null;
  if (!spec) throw new Refusal(400, `No spec "${id}".`);

  const entry = verdict === 'certified' ? `- [x] ${today()} Certified` : `- [ ] ${today()} ${text}`;
  const file = join(REVIEWS, `${id}.md`);
  const before = await readFile(file, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return `# ${id}\n\n`;
    throw error;
  });
  await mkdir(REVIEWS, { recursive: true });
  await writeAtomic(file, `${before}${before.endsWith('\n') ? '' : '\n'}${entry}\n`);

  let status;
  if (verdict === 'certified') {
    // Only the status line in the front matter changes; one is added if there is none.
    const [whole = '', head = ''] = /^---\r?\n([\s\S]*?)\r?\n---/.exec(spec.text) ?? [];
    const next = /^status:.*$/m.test(head) ? head.replace(/^status:.*$/m, 'status: certified') : `${head}\nstatus: certified`;
    await writeAtomic(spec.file, spec.text.replace(whole, () => whole.replace(head, () => next)));
    status = 'certified';
  }
  return { ok: true, id, line: entry, status, said: `${id}: ${verdict}` };
}

/** @param {import('node:http').ServerResponse} res @param {number} status @param {object} body */
function answer(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

/** @returns {import('astro').AstroIntegration} */
export default function devEndpoints() {
  return {
    name: 'aura-dev-endpoints',
    hooks: {
      'astro:server:setup': ({ server, logger }) => {
        /** One write at a time, in the order the requests came. */
        let queue = Promise.resolve();
        const handlers = { decide, review };

        server.middlewares.use((req, res, next) => {
          const path = (req.url ?? '').split('?')[0] ?? '';
          const match = ROUTE.exec(path);
          if (!match) return next();
          const name = /** @type {'decide' | 'review'} */ (match[1]);
          const run = async () => {
            if (req.method !== 'POST') {
              res.setHeader('Allow', 'POST');
              throw new Refusal(405, 'POST only.');
            }
            // A page on another origin may not write here.
            const origin = req.headers.origin;
            if (origin && new URL(origin).host !== req.headers.host) throw new Refusal(403, 'Not from this origin.');
            const body = await readJson(req);
            const result = await (queue = queue.catch(() => {}).then(() => locked(() => handlers[name](body))));
            logger.info(result.said);
            answer(res, 200, result);
          };
          run().catch((error) => {
            if (error instanceof Refusal) answer(res, error.status, { ok: false, error: error.message });
            else {
              logger.error(`${name}: ${error?.stack ?? error}`);
              answer(res, 500, { ok: false, error: 'Could not write the file.' });
            }
          });
        });
      },
    },
  };
}
