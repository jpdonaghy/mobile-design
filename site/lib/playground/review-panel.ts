import '../../styles/playground-decisions.css';
import { adoptionChoices, adoptRule } from './decision.ts';
import { targetEntry } from './operations.ts';
import { builder, button, control, errorText, letter, node, type Connection, type Pair } from './review-builder.ts';
import type { Alternative, FixedReview, ReviewSummary } from './review-contract.ts';
import type { preview } from './review-preview.ts';
import { reviewFeedback, when } from './review-feedback.ts';
import { journeyComparisons } from './journey-comparison-panel.ts';
import type { ReviewDirectory } from './review-directory.ts';
import { journeyReviews } from './journey-panel-review.ts';
import type { FailureLink } from './journey-contract.ts';
import { walkthrough } from './review-walkthrough.ts';

const caption = (pair: Pair | ReviewSummary) =>
  (pair.layout === 'phone' ? 'Phone' : 'Tablet') + ' · ' + pair.scale * 100 + '% text';
const path = (id: string) => 'reviews/' + id + '/fixed';
const credit = (item: ReviewSummary) => item.author + ' · ' + when(item.createdAt);
type View = Awaited<ReturnType<typeof preview>>;

function link(params: Record<string, string>) {
  const url = new URL(location.pathname, location.origin);
  url.search = new URLSearchParams({ workspace: 'local', ...params }).toString();
  return url.href;
}

function reference(side: Alternative, renderer: string) {
  const more = node('details');
  more.append(node('summary', 'Brief and versions'), node('strong', side.brief.name),
    node('div', side.brief.purpose), node('div', side.brief.brief));
  for (const [name, value] of Object.entries({
    Brief: side.briefRevision, Design: side.revision, Action: side.action, Point: side.point,
    Record: side.row, Participant: side.person, Renderer: renderer, Domain: side.domainVersion,
  })) if (value) more.append(node('small', name + ' · ' + value));
  return more;
}

export function reviewPanel(root: HTMLElement, signal: AbortSignal, api: Connection) {
  const dialog = root.querySelector<HTMLDialogElement>('[data-decision-dialog]')!;
  const get = (s: string) => dialog.querySelector<HTMLElement>(s)!;
  const title = get('h2'), body = get('[data-decision-body]'), message = get('[data-decision-message]');
  let busy = false;
  const note = (text: string, tone: 'danger' | 'info' | 'success' = 'info') => {
    message.dataset.tone = tone;
    message.textContent = text;
  };
  let recording = false;
  const hasDraft = () => !!body.querySelector('textarea')?.value.trim();
  function mayLeave() {
    if (!dialog.open) return true;
    if (recording && !window.confirm('Discard your unsaved journey?')) return false;
    return !hasDraft() || window.confirm('Discard your unsent feedback?');
  }
  function clear() {
    recording = false;
    body.replaceChildren();
    note('');
    body.scrollTop = 0;
  }
  function screen(name: string, ...nodes: HTMLElement[]) {
    clear();
    title.textContent = name;
    body.append(...nodes);
    title.focus({ preventScroll: true });
  }
  dialog.oncancel = e => { if (busy || !mayLeave()) e.preventDefault(); };
  const close = dialog.querySelector<HTMLButtonElement>('[data-close-decisions]')!;
  close.onclick = () => { if (!busy && mayLeave()) dialog.close(); };
  function setReviewLink(id?: string, failure?: FailureLink | Record<string, string>) {
    const url = new URL(location.href);
    if (id) history.replaceState(history.state, '', link({ review: id, ...failure }));
    else if (url.searchParams.has('review')) {
      for (const key of ['review','step','pinned','compared','layout','issue','side','left','right','scale']) url.searchParams.delete(key);
      history.replaceState(history.state, '', url);
    }
  }
  dialog.onclose = () => {
    clear();
    setReviewLink();
  };
  signal.addEventListener('abort', clear, { once: true });

  async function run(work: () => Promise<void>) {
    if (busy || signal.aborted) return;
    close.disabled = busy = true;
    const active = document.activeElement;
    body.inert = true;
    note('Opening…');
    try {
      await work();
      if (message.textContent === 'Opening…') note('');
    } catch (e) {
      note(errorText(e), 'danger');
    } finally {
      close.disabled = busy = false;
      body.inert = false;
      if (dialog.open && active instanceof HTMLElement && body.contains(active)) active.focus({ preventScroll: true });
    }
  }
  function copy(label: string, url: string) {
    return button(label, async () => {
      try {
        await navigator.clipboard.writeText(url);
        note('Link copied. Opening it requires access to this local workspace.', 'success');
      } catch {
        note('Copy this local link. The recipient needs workspace access.');
        const input = node('input');
        input.value = url;
        input.readOnly = true;
        input.setAttribute('aria-label', label);
        message.append(input);
        input.select();
      }
    });
  }
  const all = () => button('All reviews', () => { if (mayLeave()) void run(list); });
  const journeys = journeyReviews({ api, signal, run, screen, all, note,
    copy: (id, failure) => copy(failure ? 'Copy failed step link' : 'Copy journey link',
      link({ review: 'journey-' + id, ...failure })),
    pin: (id, failure) => { if (!api.current()) setReviewLink('journey-' + id, failure); },
    unsaved: pending => { recording = pending; },
  });
  const pairs = journeyComparisons({ api, run, screen, signal, note, all, link,
    pin: params => {
      if (!api.current()) history.replaceState(history.state, '', link(params));
    },
  });
  function create() {
    const edit = () => screen('New comparison', all(), form);
    const form = builder(api, pair => void run(() => compare(pair, undefined, edit)), note);
    edit();
  }
  async function list() {
    const { reviews, journeys: saved, comparisons } = await api.request<ReviewDirectory>('workspace', 'reviews');
    if (signal.aborted) return;
    const items = node('div', '', 'dr-list');
    if (api.writable()) {
      const actions = node('div', '', 'dr-start');
      const start = (label: string, hint: string, launch: () => void) => {
        const entry = button('', launch);
        entry.ariaLabel = label;
        entry.append(node('strong', label), node('small', hint));
        actions.append(entry);
      };
      start('New comparison', 'Try two actions', create);
      start('Record journey', 'Play a task from the start', journeys.create);
      start('Compare journeys', 'Align two recorded tasks', () => pairs.create(saved, journeys.create));
      items.append(actions);
    }
    const features = new Map(api.features().map(f => [f.id, f]));
    const runs = new Map(saved.map(run => [run.id, run]));
    function version(feature: string, design: string, number?: number) {
      const folder = features.get(feature);
      const name = folder?.designs.find(d => d.id === design)?.name ?? design;
      return [folder?.name ?? feature, name, number && 'Revision ' + number].filter(Boolean).join(' · ');
    }
    function item(record: { title: string; author: string; createdAt: string }, open: () => Promise<void>,
        versions: string[], decisions?: ReviewDirectory['reviews'][number]['decisions']) {
      const entry = button('', () => void run(open), 'dr-review');
      entry.append(node('strong', record.title), node('small', record.author + ' · ' + when(record.createdAt)));
      versions.forEach((text, i) => {
        const line = node('span', text);
        if (decisions) {
          const label = decisions[i] === 'approve' ? 'Approved' : decisions[i] === 'reject' ? 'Rejected' : '';
          line.dataset.side = letter(i);
          line.prepend(node('b', letter(i)));
          if (label) line.append(node('em', label));
        }
        entry.append(line);
      });
      items.append(entry);
    }
    if (comparisons.length) items.append(node('h3', 'Journey comparisons'));
    for (const pair of comparisons) item(pair, () => pairs.open(pair.id), pair.journeys.map(id => {
      const run = runs.get(id);
      return run ? version(run.feature, run.design, run.number) : 'Recording unavailable';
    }), pair.decisions);
    if (reviews.length) items.append(node('h3', 'Action comparisons'));
    for (const review of reviews) item(review, () => read(review.id), review.sides.map((side, i) =>
      version(side.feature, side.id, review.numbers[i])), review.decisions);
    if (saved.length) items.append(node('h3', 'Recorded journeys'));
    for (const journey of saved) item(journey, () => journeys.open(journey.id),
      [version(journey.feature, journey.design, journey.number) + ' · ' + journey.layout]);
    if (!api.writable() && !items.childElementCount) items.append(node('div', 'No shared reviews yet.'));
    setReviewLink();
    screen('Decision reviews', items);
  }
  async function read(id: string) {
    if (/^pair-[a-f0-9-]{36}$/i.test(id)) return pairs.open(id.slice(5), new URLSearchParams(location.search));
    if (/^journey-[a-f0-9-]{36}$/i.test(id)) return journeys.open(id.slice(8), new URLSearchParams(location.search));
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) throw Error('Invalid fixed review link.');
    const review = await api.request<FixedReview>('workspace', path(id));
    await compare(review, review);
  }
  function feedback(review: FixedReview, views: View[]) {
    const anchor = (i: number) => letter(i) + ' · ' + views[i]!.model.action.label + ' · Revision ' + review.sides[i]!.number;
    const { area, write, focus } = reviewFeedback({ api, run, note }, review, anchor, () => guide.draw());
    const guide = walkthrough(review, views, area, i => write(i, true));
    views.forEach((view, i) => view.controls.append(button('Feedback on ' + letter(i), () => write(i))));
    guide.draw();
    return { area, panel: guide.panel, focus };
  }

  function inspect(review: FixedReview, views: View[], i: number) {
    const side = review.sides[i]!;
    const view = views[i]!, source = views[1 - i]!;
    const other = review.sides[1 - i]!;
    const tools = node('div', '', 'dr-bar');
    const entry = async () => {
      const target = await api.target(side);
      targetEntry(target.current, side.action);
      return target;
    };
    const apply = (fromOther: boolean, value?: string) => void run(async () => {
      if (!mayLeave()) return;
      const target = await entry();
      const draft = fromOther ? adoptRule(target.current, view.design, side.action, source.design, other.action, value) : undefined;
      if (signal.aborted) return;
      dialog.close();
      api.resume(review.id);
      target.inspect(draft);
    });
    tools.append(button('Inspect latest ' + letter(i), () => apply(false)),
      copy('Copy latest design link', link({ feature: side.feature, design: side.id })));
    view.column.append(tools, reference(side, review.renderer));
    if (!api.writable() || view.model.action.operation || source.model.action.operation) return;
    const details = node('details');
    if (source.model.result === view.model.result) return;
    details.append(node('summary', 'Adopt ' + letter(1 - i) + ' result in ' + letter(i)),
      node('div', 'Change only the result of “' + view.model.action.label + '” from ' + view.model.result +
        ' to ' + source.model.result + ' in the latest draft. You can undo this before saving.'));
    let mapping: HTMLSelectElement | undefined;
    try {
      const options = adoptionChoices(view.design, side.action);
      adoptionChoices(source.design, other.action);
      if (options.length && !options.includes(source.model.result)) {
        mapping = control(details, 'Which state means “' + source.model.result + '” here?', node('select'));
        mapping.add(new Option('Choose a state…', ''));
        for (const name of options) if (name !== view.model.result) mapping.add(new Option(name, name));
      }
    } catch { return; }
    details.append(button('Apply to draft and inspect', () => {
      if (mapping && !mapping.value) return note('Choose the matching state in this design first.');
      apply(true, mapping?.value);
    }));
    view.column.append(details);
  }

  async function compare(pair: Pair, fixed?: FixedReview, edit?: () => void) {
    if (signal.aborted) return;
    const runtime = fixed ?? await api.request<{ player: string; renderer: string }>('workspace', 'reviews/preview/runtime');
    if (signal.aborted) return;
    const bar = node('div', '', 'dr-bar dr-tools');
    bar.append(all(), node('span', caption(pair) + (fixed ? ' · ' + credit(fixed) : ' · Preview')));
    const frame = node('iframe');
    frame.title = 'Play both alternatives';
    frame.referrerPolicy = 'no-referrer';
    const loaded = new Promise<void>(resolve => { frame.onload = () => resolve(); });
    if (!/^\/[\w/-]*\/runtime\/[a-f0-9]{64}\/player\.html$/.test(runtime.player) ||
        new URL(runtime.player, location.origin).origin !== location.origin) throw Error('Invalid review player.');
    frame.src = runtime.player;
    if (!fixed) bar.append(button('Edit pairing', edit!));
    screen(pair.title, bar, frame);
    note('Starting both previews…');
    let timeout = 0;
    const mount = async () => {
      await loaded;
      const play = frame.contentWindow?.mountPair;
      if (!play) throw Error('This review needs its original local player. Check the workspace runtime files.');
      return play(pair, height => { frame.style.height = height + 'px'; });
    };
    try {
      const views = await Promise.race([mount(), new Promise<never>((_, reject) => {
        timeout = window.setTimeout(() => reject(Error('Player unavailable. Check the local workspace and reopen the review.')), 30000);
      })]);
      if (signal.aborted) return;
      if (fixed) {
        if (!api.current()) setReviewLink(fixed.id);
        bar.append(copy('Copy fixed link', link({ review: fixed.id })));
        views.forEach((_, i) => inspect(fixed, views, i));
        const { area: thread, panel, focus } = feedback(fixed, views);
        frame.before(panel);
        bar.append(button('Give feedback', focus));
        body.append(thread);
      } else {
        const id = crypto.randomUUID();
        const sides = pair.sides.map(({ document, number, domain, ...side }) => side);
        bar.append(button('Save fixed review', () => void run(async () => {
          const review = await api.request<FixedReview>('workspace', path(id), { ...pair, sides, renderer: runtime.renderer });
          await compare(review, review);
          note('Review saved. Share the fixed link to replay these revisions.');
        }), 'dr-primary'));
      }
      note('');
    } catch (e) {
      frame.remove();
      throw Error(e && typeof e === 'object' && 'message' in e ? String(e.message) : 'The player could not open these revisions.');
    } finally {
      window.clearTimeout(timeout);
    }
  }
  return {
    mayLeave,
    unsaved: () => dialog.open && (recording || hasDraft()),
    async open(id?: string) {
      api.resume();
      dialog.showModal();
      screen('Decision reviews', all());
      await run(() => id === undefined ? list() : read(id));
    },
  };
}
