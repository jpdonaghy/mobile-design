import './preview.css';
// Local illustration of the gallery persona. The feature team can replace
// each example with a registered Flutter scene independently.
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const shifts = {
  0:[8,16], 1:[8,16], 2:[8,16], 3:[7,17], 4:[8,15],
  8:[8,16], 9:[8,16], 10:[7,17], 11:[9,16], 12:[9,13],
  14:[8,16], 15:[8,16], 16:[7,17], 18:[8,16],
};
const leave = {7:'Sick', 17:'Vacation'};
const dayOfMonth = d => d > 0 ? d : 30 + d;
const monthDay = d => (d > 0 ? 'Dec ' : 'Nov ') + dayOfMonth(d);
const weekday = d => weekdays[(d + 1) % 7];
const hour = n => (n % 12 || 12) + ':00' + (n < 12 ? ' AM' : ' PM');
const span = d => shifts[d]?.map(hour).join(' – ') || (leave[d] ? 'Full day' : 'No shift');
const duration = d => shifts[d] ? shifts[d][1] - shifts[d][0] : leave[d] ? 8 : 0;
const title = d => shifts[d] ? 'Delivery route' : leave[d] || 'Day off';
const paths = {
  prev:'M14.5 5 7.5 12l7 7', next:'M9.5 5l7 7-7 7', check:'m5 12 4.5 4.5L19 7',
  pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  work:'M4 7h16a1 1 0 0 1 1 1v11H3V8a1 1 0 0 1 1-1ZM8 7V4h8v3m5 4c-6 2-12 2-18 0m9 1v3',
  calendar:'M4 5h16v15H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const status = `<div class="sc-status" aria-hidden="true">
  <b>9:41</b><i></i>
  <svg viewBox="0 0 77 14"><path d="M1 12V9m4 3V7m4 5V5m4 7V2" stroke-width="2.7"/>
  <path d="M22 5q8-7 16 0M25 8q5-5 10 0m-7 3q2-2 4 0m-2 1v.2" stroke-width="2.3"/>
  <rect x="47" y="1.5" rx="3" width="24" height="11" opacity=".7"/><path d="M74 6v2"/>
  <rect x="49" y="3.5" rx="1.4" width="19.5" height="7" fill="currentColor" stroke="none"/></svg>
</div>`;

function dayButton(d, selected, calendar) {
  const stamp = `<span class="sc-stamp">${weekday(d).slice(0,3)}<b>${dayOfMonth(d)}</b></span>`;
  const attrs = `data-day="${d}" aria-pressed="${selected === d}" aria-label="${weekday(d)}, ${monthDay(d)}, ${title(d)}, ${span(d)}"`;
  if (!calendar) return `<button ${attrs}>${stamp}<span class="sc-job"><strong>${title(d)}
    ${leave[d] ? '<small>Approved</small>' : ''}</strong>${span(d)}</span>
    <b>${duration(d) ? duration(d) + ':00' : ''}</b>${icon('next')}</button>`;
  const pause = (at, length) => `<i class="sc-pause" style="--offset:${at - shifts[d][0]};--duration:${length}"></i>`;
  const event = shifts[d] ? `<span class="sc-event" style="--start:${shifts[d][0] - 6};--length:${duration(d)}">
      <strong>Delivery<br>route</strong><span>${duration(d)}h</span>
      ${duration(d) >= 6 ? pause(12,.5) : ''}${shifts[d][1] >= 15 ? pause(14.5,.25) : ''}</span>` : '';
  return `<button ${attrs}>${stamp}<span class="sc-away">${leave[d] || ''}</span>
    <span class="sc-track">${event}</span></button>`;
}

function calendar(days, selected) {
  const times = Array.from({length:7}, (_, i) => 6 + i * 2).map(n =>
    `<span>${n % 12 || 12} ${n < 12 ? 'AM' : 'PM'}</span>`).join('');
  return `<div class="sc-grid"><div class="sc-axis">${times}</div>
    ${days.map(d => dayButton(d, selected, true)).join('')}</div>`;
}

function weekView(week, selected, grid) {
  const first = 6 + week * 7;
  const days = Array.from({length:7}, (_, i) => first + i);
  const label = monthDay(first) + ' – ' + (week === -1 ? 'Dec ' : '') + dayOfMonth(first+6);
  return `<section class="sc-week" aria-label="Week of ${monthDay(first)}">
    <div class="sc-heading"><span class="sc-avatar">MA</span><b>Schedule</b>
      <button data-action="today">Today</button>
    </div>
    <div class="sc-range"><h3>${label}</h3><span>2026</span>
      <button aria-label="Previous week" data-action="prev" ${week === -1 ? 'disabled' : ''}>${icon('prev')}</button>
      <button aria-label="Next week" data-action="next" ${week === 1 ? 'disabled' : ''}>${icon('next')}</button>
    </div>
    ${grid ? calendar(days, selected) : `<div class="sc-list">${days.map(d => dayButton(d, selected, false)).join('')}</div>`}
    </section>`;
}

function timeline(day) {
  const [start, end] = shifts[day];
  const events = [['In', hour(start)]];
  if (day === 11) events.push(['Now','9:02 AM']);
  if (duration(day) >= 6) events.push(['Meal','12:00 – 12:30 PM', '30m']);
  if (end >= 15) events.push(['Break','2:30 – 2:45 PM','15m']);
  events.push(['Out',hour(end)]);
  return `<ol class="sc-timeline">${events.map(([name, time, length], i) =>
    `<li data-step="${name}" class="${day < 11 || (day === 11 && !i) ? 'sc-past' : ''}">
      <i>${icon('check')}</i><strong>${name}${length ? ` <span>${length}</span>` : ''}</strong>
      <span>${time}</span>
    </li>`).join('')}</ol>`;
}

function detail(d, cover) {
  const date = weekday(d) + ', ' + monthDay(d);
  return `<section class="sc-detail" aria-label="Selected day">
    ${cover ? `<button data-action="back">${icon('prev')}Schedule</button>` : ''}
    <div class="sc-date"><h3>${date}</h3>${shifts[d] ? `<small>${d === 11 ? 'In progress' : 'Scheduled'}</small>` : ''}</div>
    <div class="sc-shift">
      <div class="sc-route"><strong>${title(d)}</strong>${duration(d) ? `<b>${duration(d)}:00 hours</b>` : ''}</div>
      <p>${span(d)}</p>
      ${shifts[d] ? timeline(d) : `<div class="sc-free">${icon('calendar')}${leave[d] ? 'Time off approved' : 'No shifts scheduled'}</div>`}
    </div>
    ${shifts[d] ? `<div class="sc-labor"><strong>Labor allocation</strong>
      <div>${icon('pin')}Location <b>North depot</b></div><div>${icon('work')}Department <b>Delivery</b></div>
    </div>` : ''}
  </section>`;
}

const htmlSlots = [
  ['top-nav','.sc-heading'], ['avatar','.sc-avatar',0], ['sequence-rail','.sc-range'],
  ['timeline','.sc-list',0], ['week-picker','.sc-grid',0], ['sheet-header','.sc-date'],
  ['badge','.sc-date small',0], ['card','.sc-shift',0], ['step-indicator','.sc-timeline li',8],
  ['definition-row','.sc-labor div'],
];
const calendarSlots = htmlSlots.filter(([key])=>key !== 'timeline');
const listSlots = htmlSlots.filter(([key])=>key !== 'week-picker');

export function createPreview(host) {
  let selected = 11, week = 0, profile, showDay = true;
  const calendarLayout = () => profile === 'ipad' || profile === 'portrait';
  function draw(focus) {
    host.dataset.selectedDay = selected;
    const cover = profile === 'cover';
    host.innerHTML = status + `<div class="sc-layout">
      ${!cover || !showDay ? weekView(week, selected, calendarLayout()) : ''}
      ${!cover || showDay ? detail(selected, cover) : ''}
    </div><i class="sc-home" aria-hidden="true"></i>`;
    if (focus) host.querySelector(focus)?.focus({preventScroll:true});
  }
  host.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    const {action, day} = button.dataset;
    let focus = `[data-action="${action}"]`;
    if (day) {
      selected = Number(day);
      showDay = true;
      focus = profile === 'cover' ? '[data-action=back]' : `[data-day="${day}"]`;
    } else if (action === 'back') {
      showDay = false;
      focus = `[data-day="${selected}"]`;
    } else if (action === 'today') {
      week = 0;
      selected = 11;
    } else {
      week += action === 'next' ? 1 : -1;
      selected += action === 'next' ? 7 : -7;
      if (Math.abs(week) === 1) focus = '[data-action=today]';
    }
    draw(focus);
  };
  return {
    // The week uses a calendar on iPad and a timeline on Duo. Both poses
    // share one set of possible rows, even on the single-pane cover.
    get slots() { return calendarLayout() ? calendarSlots : listSlots; },
    lanes: () => [...host.querySelectorAll('.sc-range,.sc-list button')].map(el=>el.getBoundingClientRect().top),
    save: () => ({ selected, week, showDay }),
    restore(state) { ({ selected, week, showDay } = state); draw(); },
    show(next) {
      profile = next;
      showDay = true;
      draw();
      return { duo:'Week and day', cover:'Cover display', ipad:'Week calendar', portrait:'Week calendar' }[next];
    },
  };
}
