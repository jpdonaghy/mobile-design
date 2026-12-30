import type postgres from 'postgres';
import { deserialize, validSlug, type Document } from '../../site/lib/playground/document.ts';
import { newRowKey } from '../../site/lib/playground/record-review.ts';
import { entries } from '../../site/lib/playground/model.ts';
import { fieldProblems, liveTables } from '../../site/lib/playground/calculations.ts';
import { journeyLimit, journeyBytes, validationRules, type JourneySpec, type JourneySummary, type Checkpoint, type Expectation } from '../../site/lib/playground/journey-contract.ts';
import { validExpectations } from '../../site/lib/playground/journey-expectations.ts';
import { validId, valid, fail } from './validation.ts';
import { playerPath, retainedDomains, retainRuntime } from './runtime.ts';

type Tx = postgres.TransactionSql;
const only = (v: object, keys: string[]) => !!v && typeof v === 'object' && !Array.isArray(v) &&
  Object.keys(v).every(k => keys.includes(k));
function bad(): never { fail(422, 'Check the saved journey, its steps and the design revision.'); }

export function checkSteps(steps: Checkpoint[], document: Document, expectations?: Expectation[]) {
  if (!Array.isArray(steps) || !steps.length || steps.length > journeyLimit ||
      Buffer.byteLength(JSON.stringify(steps)) > journeyBytes) bad();
  const { design } = deserialize(document);
  if (design.layers[0]?.type === 'screen') bad();
  if (expectations !== undefined && !validExpectations(expectations, design)) bad();
  const controls = new Map(entries(design.layers).map(e => [e.item.id, e]));
  const pages = new Set(design.layers.map(p => p.id));
  const rows = new Set(design.tables.flatMap(t => t.rowIds ?? []));
  const known = (id: string) => rows.has(id) || newRowKey(id);
  for (const [index, step] of steps.entries()) {
    if (!only(step, ['page','action','actor','outcome','row','changes','offered','issues']) ||
        !pages.has(step.page) || (step.row !== undefined && !known(step.row)) ||
        !(design.roles?.length ? design.roles.some(r => r.id === step.actor) : step.actor === '') ||
        !Array.isArray(step.changes) || !Array.isArray(step.offered)) bad();
    const item = controls.get(step.action)?.item;
    if (!item || (item.availableTo && item.availableTo !== step.actor) ||
        !(item.type === 'modal' ? ['saved','invalid'] :
          item.type === 'record-action' ? ['changed','invalid','offline','fail','undo'] : []).includes(step.outcome)) bad();
    const source = design.tables.find(t => t.id === item.source);
    if (step.row && rows.has(step.row) && !source?.rowIds?.includes(step.row)) bad();
    if (step.issues !== undefined) {
      if (step.outcome !== 'invalid' || !Array.isArray(step.issues) || !step.issues.length ||
          JSON.stringify(step.changes) !== JSON.stringify(steps[index - 1]?.changes ?? [])) bad();
      const seen = new Set<string>();
      for (const issue of step.issues) {
        if (!only(issue, ['field','rule']) || typeof issue.field !== 'string' || seen.has(issue.field) ||
            typeof issue.rule !== 'string' || !Object.hasOwn(validationRules, issue.rule)) bad();
        seen.add(issue.field);
        if (item.type === 'record-action') {
          const history = design.tables.find(t => t.id === item.historyTable);
          if (issue.rule !== 'required' || !item.reasonLabel || issue.field !== item.historyReason ||
              !history?.fields.some(f => f.id === issue.field)) bad();
        } else if (issue.rule === 'timeRange') {
          if (!source?.fields.some(f => f.id === issue.field && f.timeRange)) bad();
        } else {
          const field = controls.get(issue.field);
          if (field?.parents[0] !== item || !['question','field-shell'].includes(field.item.type)) bad();
          const q = field.item;
          if (issue.rule === 'comparison' ? q.kind !== 'date' || !source?.fields.some(f => f.notBefore &&
              (f.id === q.writeField || f.notBefore === q.writeField)) :
              issue.rule === 'required' ? !q.required :
              issue.rule === 'option' ? !['choices','select','attachment'].includes(String(q.kind)) :
              issue.rule === 'date' || issue.rule === 'time' ? q.kind !== issue.rule : q.kind !== 'number') bad();
        }
      }
    }
    for (const action of step.offered) {
      if (!only(action, ['id','row']) || !controls.has(action.id) ||
        (action.row !== undefined && !known(action.row))) bad();
    }
    const seen = new Set();
    for (const change of step.changes) {
      if (!only(change, ['table','row','cells']) || !known(change.row)) bad();
      const table = design.tables.find(t => t.id === change.table);
      const key = JSON.stringify([change.table, change.row]);
      if (!table || seen.has(key) || (rows.has(change.row) && !table.rowIds?.includes(change.row))) bad();
      seen.add(key);
      if (change.cells !== undefined && (!only(change.cells, table.fields.filter(f => !f.derived).map(f => f.id)) ||
          Object.values(change.cells).some(v => typeof v !== 'string' || !v.isWellFormed() || v.includes('\0')))) bad();
    }
    // Validate each full committed state. A later correction cannot excuse
    // an earlier invalid date or a total based on an invalid amount.
    if (fieldProblems({ ...design, tables: liveTables(design, step) }).length) bad();
  }
}

export async function listJourneys(tx: Tx) {
  return tx<JourneySummary[]>`select j.id, j.feature, j.design, j.revision, r.number, j.title, j.layout,
    j.scale / 100.0::float8 as scale, j.author, j.created_at as "createdAt" from aura_workspace.journey j
    join aura_workspace.revision r using (feature, design, revision) order by j.created_at desc, j.id`;
}

// Keep the ordered JSON array and existing archives readable. Only this
// storage boundary attaches the plan to step one. A player cannot submit
// expectations in an observed checkpoint and never receives the plan.
type Stored = JourneySpec & JourneySummary & { document: Document; number: number; briefRevision: string | null };
export async function readJourney(tx: Tx, id: string) {
  if (!validId(id)) fail(400, 'Invalid journey link.');
  const [saved] = await tx<Stored[]>`select j.id,j.title,j.feature,j.design,j.revision,j.author,j.renderer,
    j.created_at as "createdAt", j.layout,j.scale / 100.0::float8 as scale,j.steps,r.number,r.document,r.brief_revision as "briefRevision"
    from aura_workspace.journey j join aura_workspace.revision r using(feature,design,revision) where j.id = ${id}`;
  if (!saved) fail(404, 'Journey unavailable in this workspace.');
  retainedDomains(saved.renderer);
  const first: Checkpoint & { expectations?: Expectation[] } = saved.steps[0]!;
  if (first.expectations) {
    saved.expectations = first.expectations;
    delete first.expectations;
  }
  return { ...saved, player: playerPath(saved.renderer) };
}

export async function createJourney(tx: Tx, author: string, id: string, input: JourneySpec) {
  if (!validId(id) || !only(input, ['feature','design','revision','title','layout','scale','renderer','steps','expectations']) ||
      !validSlug(input.feature) || !validSlug(input.design) || !validId(input.revision) || !valid(input.title, 120) ||
      !['phone','tablet'].includes(input.layout) || ![1,1.5].includes(input.scale) || !valid(input.renderer,64))
    fail(400, 'Choose a saved design, device and journey name.');
  await tx`select pg_advisory_xact_lock(418593708,hashtext(${id.toLowerCase()}))`;
  const [prior] = await tx`select id from aura_workspace.journey where id = ${id}`;
  if (!prior) {
    const [base] = await tx<{ document: Document; domain: string | null }[]>`select document, domain
      from aura_workspace.revision where feature=${input.feature} and design=${input.design} and revision=${input.revision}`;
    if (!base || base.domain) fail(422, 'Choose a saved design with local records.');
    checkSteps(input.steps, base.document, input.expectations);
    const steps = input.expectations
      ? [{ ...input.steps[0], expectations: input.expectations }, ...input.steps.slice(1)] : input.steps;
    if (Buffer.byteLength(JSON.stringify(steps)) > journeyBytes) bad();
    const { renderer } = await retainRuntime();
    if (renderer !== input.renderer) fail(409, 'The player changed. Record the journey again.');
    await tx`insert into aura_workspace.journey(id,feature,design,revision,title,layout,scale,renderer,steps,author)
      values (${id},${input.feature},${input.design},${input.revision},${input.title.trim()},${input.layout},
        ${input.scale*100},${renderer},${JSON.stringify(steps)}::text::json,${author})`;
  }
  const saved = await readJourney(tx, id);
  if (saved.author !== author || saved.title !== input.title.trim() || saved.renderer !== input.renderer ||
      saved.feature !== input.feature || saved.design !== input.design || saved.revision !== input.revision.toLowerCase() ||
      saved.layout !== input.layout || saved.scale !== input.scale || JSON.stringify(saved.steps) !== JSON.stringify(input.steps) ||
      JSON.stringify(saved.expectations) !== JSON.stringify(input.expectations))
    fail(409, 'That link already identifies a different journey.');
  return saved;
}
