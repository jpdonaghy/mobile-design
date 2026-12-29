/** Measure the actual face once per selection. SVG scales the whole specimen on resize. */
function specimen(root: HTMLElement) {
  const pair = root.querySelector<SVGTextElement>('.type-pair')!;
  const face = root.querySelector<HTMLElement>('[data-type-face]')!;
  const brush = document.createElement('canvas').getContext('2d');
  const size = Number(pair.getAttribute('font-size'));
  const baseline = Number(pair.getAttribute('y'));
  let revision = 0;
  async function measure() {
    if (!brush) return;
    const current = ++revision;
    const style = getComputedStyle(pair);
    const font = style.fontWeight + ' ' + size + 'px ' + style.fontFamily;
    face.textContent = style.fontFamily.split(',')[0]!.replace(/['"]/g, '');
    await document.fonts.load(font).catch(() => []);
    if (!root.isConnected || current !== revision) return;
    brush.font = font;
    const offsets: Record<string, number> = {
      cap: -brush.measureText('H').actualBoundingBoxAscent,
      x: -brush.measureText('x').actualBoundingBoxAscent,
      base: 0,
      desc: brush.measureText('g').actualBoundingBoxDescent,
    };
    for (const guide of root.querySelectorAll<SVGGElement>('[data-guide]')) {
      const offset = offsets[guide.dataset.guide!]!;
      guide.setAttribute('transform', 'translate(0,' + (baseline + offset) + ')');
      guide.querySelector('.type-measurement')!.textContent = Math.abs(offset / size).toFixed(3) + ' em';
    }
    const box = pair.getBBox();
    root.querySelectorAll('.type-bearings path').forEach((mark, i) => {
      mark.setAttribute('transform','translate(' + (box.x + i * box.width) + ',0)');
    });
  }
  for (const attr of ['pair', 'weight']) {
    const buttons = root.querySelectorAll<HTMLButtonElement>('[data-' + attr + ']');
    for (const button of buttons) button.onclick = () => {
      for (const other of buttons) other.ariaPressed = String(button === other);
      const value = button.dataset[attr]!;
      if (attr === 'weight') pair.setAttribute('font-weight', value);
      else {
        pair.textContent = value;
        pair.ownerSVGElement!.setAttribute('aria-label', value + ' with typeface measurements');
      }
      void measure();
    };
  }
  void measure();
}

/** Keep punctuation proportional, even in faces that make it as wide as a tabular digit. */
function write(target: HTMLElement, value: string, tabular: boolean) {
  if (!tabular) { target.textContent = value; return; }
  target.replaceChildren(...value.split(/([0-9]+)/).map((run, i) => {
    if (!(i % 2)) return run;
    const digits = document.createElement('span');
    digits.className = 'type-digits';
    digits.textContent = run;
    return digits;
  }));
}

function typeScale(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('[data-type-input]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-type-reset]')!;
  const name = root.querySelector<HTMLElement>('[data-role-name]')!;
  const copy = root.querySelector<HTMLButtonElement>('[data-copy-role]')!;
  const rows = root.querySelectorAll<HTMLButtonElement>('[data-role]');
  const lists = root.querySelectorAll<HTMLElement>('[data-type-list]');
  const groups = root.querySelectorAll<HTMLButtonElement>('[data-type-group]');
  function show(button: HTMLButtonElement) {
    const { role, size, line, weightName, track, tabular, use } = button.dataset;
    for (const row of rows) row.ariaPressed = String(row === button);
    name.textContent = role!;
    copy.textContent = 'Copy name';
    root.querySelector('[data-role-size]')!.textContent = size + ' / ' + line + ' px';
    root.querySelector('[data-role-weight]')!.textContent = weightName!;
    root.querySelector('[data-role-track]')!.textContent = track + ' em';
    root.querySelector('[data-role-figures]')!.textContent = tabular === 'true' ? 'Tabular' : 'Proportional';
    root.querySelector('[data-role-use]')!.textContent = use!;
  }
  for (const row of rows) row.onclick = () => show(row);
  for (const button of groups) button.onclick = () => {
    for (const other of groups) other.ariaPressed = String(other === button);
    for (const list of lists) {
      list.hidden = list.dataset.typeList !== button.dataset.typeGroup;
      if (!list.hidden) show(list.querySelector<HTMLButtonElement>('[data-role]')!);
    }
  };
  function update() {
    reset.hidden = !input.value;
    for (const row of rows) write(row.querySelector('.type-set')!, input.value || row.dataset.example!, row.dataset.tabular === 'true');
  }
  input.oninput = update;
  reset.onclick = () => { input.value = ''; update(); input.focus(); };
  copy.onclick = async () => {
    const id = name.textContent!;
    try {
      await navigator.clipboard.writeText(id);
      if (name.textContent === id) copy.textContent = 'Copied';
    } catch {
      const selection = window.getSelection();
      selection?.selectAllChildren(name);
      copy.textContent = 'Name selected';
    }
  };
  update();
}

function setup() {
  const root = document.querySelector<HTMLElement>('[data-exhibit=typography]');
  if (!root || root.dataset.typeReady) return;
  root.dataset.typeReady = 'true';
  specimen(root);
  typeScale(root);
  const slider = root.querySelector<HTMLInputElement>('[data-type-scale-input]')!;
  const row = root.querySelector<HTMLElement>('[data-type-row]')!;
  const scale = () => {
    const percent = slider.valueAsNumber;
    slider.style.setProperty('--progress', (percent - Number(slider.min)) / (Number(slider.max) - Number(slider.min)) * 100 + '%');
    row.style.setProperty('--text-scale', String(percent / 100));
    row.toggleAttribute('data-stacked', percent >= 150);
    slider.setAttribute('aria-valuetext', percent + '%');
    root.querySelector('output[data-type-scale-out]')!.textContent = percent + '%';
  };
  slider.oninput = scale;
  scale();

  const amounts = ['$1,111.11', '$8,888.88', '$2,479.06', '$4,003.15'];
  let i = 0;
  root.querySelector<HTMLButtonElement>('[data-number-change]')!.onclick = () => {
    i = (i + 1) % amounts.length;
    for (const target of root.querySelectorAll<HTMLElement>('[data-amount]')) {
      write(target, amounts[i]!, target.dataset.amount === '1');
    }
  };
}

// The controls are owned by the page and leave with it on an Astro swap.
document.addEventListener('astro:page-load', setup);
setup();
export {};
