const paths = {
  prev:'M14.5 5 7.5 12l7 7', next:'M9.5 5l7 7-7 7', check:'m5 12 4.5 4.5L19 7',
  pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  work:'M4 7h16a1 1 0 0 1 1 1v11H3V8a1 1 0 0 1 1-1ZM8 7V4h8v3m5 4c-6 2-12 2-18 0m9 1v3',
  calendar:'M4 5h16v15H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2',
};
export const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
export const status = `<div class="sc-status" aria-hidden="true">
  <b>9:41</b><i></i>
  <svg viewBox="0 0 77 14"><path d="M1 12V9m4 3V7m4 5V5m4 7V2" stroke-width="2.7"/>
  <path d="M22 5q8-7 16 0M25 8q5-5 10 0m-7 3q2-2 4 0m-2 1v.2" stroke-width="2.3"/>
  <rect x="47" y="1.5" rx="3" width="24" height="11" opacity=".7"/><path d="M74 6v2"/>
  <rect x="49" y="3.5" rx="1.4" width="19.5" height="7" fill="currentColor" stroke="none"/></svg>
</div>`;
