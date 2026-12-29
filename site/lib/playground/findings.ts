// Authored work can be incomplete. These diagnostics travel with the same
// validated design in the editor, local workspace and Gallery report.
import { checkDesign, type Finding } from './checks.ts';
import { scenarioFindings, type Scenario } from './document.ts';
import { entries, isSplit, layouts, type Design } from './model.ts';
import { pointFindings } from './points.ts';
import { domainFor, previewRun, sourceFindings, type Domain } from './provenance.ts';

export function layoutFindings(design: Design, scenarios: Scenario[], extra: Finding[]) {
  const findings = [...extra, ...scenarioFindings(design, scenarios)];
  const phone = isSplit(design) ? design.alternate : design;
  const splits = isSplit(design) ? design : design.alternate;
  for (const page of phone?.layers ?? []) {
    if (page.duo && !splits?.layers.some((p) => p.id === page.duo))
      findings.push({
        id: page.id,
        split: false,
        key: 'duo',
        path: page.label,
        message: 'This Duo layout is missing. Choose another layout.',
      });
  }
  for (const layout of layouts(design)) {
    if (layout !== design && isSplit(layout) && !layout.layers.some((p) => p.children?.length)) continue;
    for (const f of checkDesign({ ...layout, tables: design.tables, roles: design.roles })) {
      findings.push({
        ...f,
        split: isSplit(layout),
        path: (layout !== design ? (isSplit(layout) ? 'Duo / ' : 'Phone / ') : '') + f.path,
      });
    }
  }
  return findings;
}

export function operationFindings(design: Design, run: ReturnType<typeof previewRun>) {
  const findings: Finding[] = [];
  for (const board of design.layers) {
    const controls = entries([board]).filter((e) => e.item.operation);
    if (!controls.length) continue;
    const result = run.screen(design, board);
    if (result.conflict)
      findings.push({
        id: board.id,
        key: 'domain',
        path: board.label,
        message: 'Conflict · ' + result.conflict,
      });
    for (const { item } of controls) {
      const why = result.blocked[String(item.operation)];
      if (why?.startsWith('Connect '))
        findings.push({
          id: item.id,
          key: 'domain',
          path: board.label + ' / ' + item.label,
          message: why,
        });
    }
  }
  return findings;
}

// A saved design opens in the provider's default context. The live editor
// reuses the current simulation and caches checks while the selection changes.
export function designFindings(design: Design, scenarios: Scenario[], base?: Domain) {
  const domain = base && domainFor(base, design);
  const findings = sourceFindings(design, domain);
  if (domain && entries(design.layers).some(({ item }) => item.operation)) {
    const context = Object.fromEntries(domain.options.map(o => [o.key, Object.keys(o.values)[0]!]));
    const run = previewRun(domain, { mode: 'design', ...context });
    try {
      findings.push(...operationFindings(design, run));
    } finally {
      run.close();
    }
  }
  return layoutFindings(design, scenarios, [...findings, ...pointFindings(design, domain)]);
}
