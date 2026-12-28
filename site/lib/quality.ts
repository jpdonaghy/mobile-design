import types from '../../packages/aura_gallery/lib/src/component_types.g.dart?raw';
import { items } from './items';
import { designs } from '../../features/index';
import { href as pageHref } from './paths';
import { document, spec, specDocHref } from './specs';
import { specimenOf } from './specimens';
import { modelStatus } from './exploded-models';
import { usage } from './use-rows';
import { feature, scenesOf } from './features';
import { designRoute, printId } from './print-id';
import { printFiles, printSource } from '../../tools/art/prints.mjs';
import { sourceFiles } from '../../tools/quality-state.mjs';

export type State = 'pass' | 'review' | 'issue' | 'pending' | 'na';
export interface Finding { state: State; detail: string; link?: string }
export type Kind = 'component' | 'foundation' | 'feature';
export interface Entry {
  files: { label: string; path: string }[];
  id: string; name: string; href: string; bench?: string; kind: Kind; group: string; doc: string | null;
  artwork: Finding; anatomy: Finding; usage: Finding; guidance?: Finding;
}
const skip = (detail: string): Finding => ({ state: 'na', detail });
const result = (ok: boolean, detail: string, link?: string): Finding => ({ state: ok ? 'pass' : 'review', detail, link });

function anatomy(id: string, kind: Kind, href: string, mapped: Set<string>): Finding {
  const f = kind === 'feature' && feature(id);
  if (f) {
    const scenes = scenesOf(f);
    const gaps = scenes.filter(scene => !scene.slots.some(slot => slot.component));
    return result(!gaps.length, gaps.length ? 'Map component slots in ' + gaps.map(s => s.id).join(', ') + '.'
      : scenes.length === 1 ? 'Component slots mapped in the scene.' : 'Component slots mapped across all ' + scenes.length + ' scenes.', href + '?inspect=on');
  }
  if (kind !== 'component') return skip('No component anatomy expected.');
  const live = specimenOf(id);
  if (!live) {
    const self = spec(id)!;
    if (self.kind === 'component' && self.status !== 'spec')
      return result(false, 'This component has no live specimen. Check its Dart example and run npm run gallery:refresh.', specDocHref(id)!);
    return skip('Reference page without a live specimen.');
  }
  const deps = spec(id)!.deps.filter(key => spec(key)?.kind === 'component');
  const missing = deps.filter(key => !mapped.has(key));
  const model = modelStatus(id);
  if (!deps.length && !live.layers && model === 'none') return skip('No component dependencies or layers declared.');
  const details = [];
  if (missing.length) details.push('Map child widgets for ' + missing.join(', ') + '.');
  else if (deps.length) details.push(deps.length + ' child component' + (deps.length === 1 ? '' : 's') + ' registered.');
  if (model === 'published') details.push('Exploded view published.');
  else if (model === 'study') details.push('Exploded view available in the study only.');
  else if (live.layers) details.push('Layers available. Review whether to add an exploded view.');
  return result(!missing.length && !(live.layers && model === 'none'), details.join(' '),
    href + (model === 'published' ? '#parts' : deps.length ? '?inspect=on' : '#stage'));
}

function examples(id: string, kind: Kind, href: string): Finding {
  if (kind === 'foundation') {
    const lesson = spec(id)?.practice;
    if (!lesson) return skip('No practice example declared.');
    const n = lesson.examples?.length ?? 0;
    return result(true, n ? 'Practice rule with ' + n + ' linked component' + (n === 1 ? '.' : 's.') : 'Practice rule supplied.', href + '#practice');
  }
  if (kind !== 'component') return skip('No usage reel expected.');
  const { use, not } = usage(id);
  if (!specimenOf(id)) {
    if (spec(id)?.kind === 'primitive') return skip('Reference page without a usage reel.');
    return result(!!use.length && !!not.length, use.length && not.length ? 'Text examples cover both usage lists.' : 'Add both usage lists under Purpose in the spec.', specDocHref(id)!);
  }
  const holes = not.flatMap((line, i) => line.shown ? [] : [i + 1]);
  if (!use.length || !not.length) return result(false, 'Add ' + [!use.length && '“Use it when”', !not.length && '“Not when”'].filter(Boolean).join(' and ') + ' examples to the spec.', specDocHref(id)!);
  if (holes.length) return result(false, 'No live alternative for “Not when” ' + (holes.length === 1 ? 'example ' : 'examples ') + holes.join(', ') + '.', href + '#avoid');
  return result(true, use.length + (use.length === 1 ? ' use' : ' uses') + ' and ' + not.length +
    (not.length === 1 ? ' alternative' : ' alternatives') + ' have live examples.', href + '#use');
}

export function catalog(): Entry[] {
  const mapped = new Set([...types.matchAll(/=> '([\w-]+)'/g)].map(m => m[1]!));
  return items.flatMap(item => {
    if (!item.href || item.tags?.includes('gallery')) return [];
    const { href, name } = item;
    const kind = item.tags![0] as Kind;
    const id = printId(href);
    const source = printSource(id);
    const definition = kind === 'feature' && feature(id);
    const editable = designRoute(href);
    const route = kind === 'feature' ? editable ?? href.split('/features/')[1]!.replace(/\/index\.html$/, '') : id;
    // Search has one result per design. A registered bench is still a live destination.
    const bench = editable && designs.some(d => d.feature + '/' + d.id === editable)
      ? pageHref('features/' + editable) : undefined;
    const doc = kind === 'feature' ? null : specDocHref(id);
    const section = kind === 'component' && document(id).headings.find(h => /accessib/i.test(h.text));
    return [{
      id, name, href, bench, kind, group: item.group ?? '', doc,
      files: [
        ...sourceFiles(kind, route, kind !== 'feature' ? spec(id)?.file : undefined, definition ? scenesOf(definition).map(scene => scene.id) : []),
        ...printFiles(id, source).map(path => ({ label: 'Artwork', path })),
      ],
      artwork: result(source !== 'Generic fallback', source === 'Generic fallback' ? 'Generic fallback. Supply a drawing or dark golden.' : source + ' for Draft and Afterlight.'),
      anatomy: anatomy(id, kind, href, mapped), usage: examples(id, kind, href),
      guidance: kind === 'component' ? result(!!section, section ? 'Accessibility guidance present.' : 'Review the spec for a missing accessibility heading.', doc! + (section ? '#' + section.slug : '')) : undefined,
    }];
  }).sort((a,b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
}
