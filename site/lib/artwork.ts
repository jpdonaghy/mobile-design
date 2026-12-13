/**
 * Demo only: a stand-in for each artifact's render, drawn from its name. A sketch in the
 * card's own ink, sized to fit by the SVG's viewBox, so nothing is scaled with CSS.
 */
const ink = (opacity: number) => `fill="currentColor" fill-opacity="${opacity}"`;
const accent = `style="fill: var(--chrome-accent)"`;
const line = (x: number, y: number, w: number, o = 0.18, h = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" ${ink(o)}/>`;

function sketch(name: string): string {
  if (/Page|Flow|View|Detail|Dashboard/.test(name))
    return `<rect x="14" y="10" width="132" height="14" rx="5" ${ink(0.12)}/>${line(20, 15, 34, 0.4, 4)}<rect x="14" y="30" width="40" height="80" rx="6" ${ink(0.08)}/>${[38, 50, 62, 74].map((y) => line(20, y, 26, 0.2, 4)).join('')}<rect x="60" y="30" width="86" height="36" rx="6" ${ink(0.1)}/><rect x="60" y="72" width="40" height="38" rx="6" ${ink(0.08)}/><rect x="106" y="72" width="40" height="38" rx="6" ${accent} fill-opacity="0.85"/>`;
  if (/Button|Fab/.test(name)) return `<rect x="42" y="46" width="76" height="28" rx="14" ${accent}/><rect x="62" y="57" width="36" height="6" rx="3" fill="#fff" fill-opacity="0.9"/>`;
  if (/Toggle|Switch/.test(name)) return `<rect x="56" y="46" width="48" height="28" rx="14" ${accent}/><circle cx="90" cy="60" r="10" fill="#fff"/>`;
  if (/Check|Radio/.test(name))
    return [34, 54, 74].map((y, n) => `<rect x="44" y="${y}" width="14" height="14" rx="${/Radio/.test(name) ? 7 : 4}" ${n === 0 ? accent : ink(0.16)}/>${line(66, y + 4, 50 - n * 8, 0.22, 6)}`).join('');
  if (/Slider|Progress|Meter|Stepper/.test(name)) return `<rect x="26" y="57" width="108" height="6" rx="3" ${ink(0.14)}/><rect x="26" y="57" width="62" height="6" rx="3" ${accent}/><circle cx="88" cy="60" r="9" fill="#fff" stroke="currentColor" stroke-opacity="0.2"/>`;
  if (/Field|Area|Select|Picker|Search|Autocomplete|Input/.test(name)) return `${line(30, 38, 30, 0.3, 4)}<rect x="30" y="48" width="100" height="30" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.5"/>${line(40, 60, 46, 0.22, 6)}`;
  if (/Chip|Badge|Tag/.test(name)) return `<rect x="26" y="50" width="34" height="20" rx="10" ${ink(0.14)}/><rect x="66" y="50" width="42" height="20" rx="10" ${accent}/><rect x="114" y="50" width="24" height="20" rx="10" ${ink(0.14)}/>`;
  if (/Avatar/.test(name)) return `<circle cx="62" cy="60" r="18" ${ink(0.16)}/><circle cx="86" cy="60" r="18" ${accent}/><circle cx="110" cy="60" r="18" ${ink(0.28)}/>`;
  if (/Spinner|Ring|Chart|Graph/.test(name)) return `<circle cx="80" cy="60" r="24" fill="none" stroke="currentColor" stroke-opacity="0.14" stroke-width="7"/><path d="M80 36a24 24 0 0 1 22.6 32" fill="none" style="stroke: var(--chrome-accent)" stroke-width="7" stroke-linecap="round"/>`;
  if (/List|Menu|Tree|Table|Inbox|Feed|Rail|Sidebar|Cart|Timeline|Accordion/.test(name))
    return [22, 42, 62, 82].map((y, n) => `<rect x="24" y="${y}" width="16" height="16" rx="5" ${n === 1 ? accent : ink(0.14)}/>${line(48, y + 2, 70 - n * 6, 0.24, 5)}${line(48, y + 10, 44, 0.12, 4)}`).join('');
  if (/Bar|Tabs|Header|Footer|Toolbar|Breadcrumb|Pagination|Segmented/.test(name)) return `<rect x="16" y="46" width="128" height="28" rx="10" ${ink(0.1)}/><rect x="22" y="51" width="38" height="18" rx="7" ${accent}/>${line(70, 58, 26, 0.26)}${line(106, 58, 26, 0.26)}`;
  if (/Card|Sheet|Dialog|Modal|Banner|Toast|Snack|Popover|Tooltip|Drawer|Coachmark/.test(name))
    return `<rect x="26" y="24" width="108" height="72" rx="12" ${ink(0.08)}/>${line(38, 38, 52, 0.34, 6)}${line(38, 52, 84, 0.16)}${line(38, 62, 64, 0.16)}<rect x="92" y="74" width="32" height="14" rx="7" ${accent}/><rect x="54" y="74" width="32" height="14" rx="7" ${ink(0.14)}/>`;
  return `<rect x="34" y="34" width="40" height="52" rx="10" ${ink(0.12)}/><rect x="82" y="34" width="44" height="22" rx="8" ${accent}/><rect x="82" y="64" width="44" height="22" rx="8" ${ink(0.18)}/>`;
}

export function artwork(name: string): string {
  return `<svg viewBox="0 0 160 120" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${sketch(name)}</svg>`;
}
