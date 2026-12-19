const $ = (id) => document.getElementById(id);
const { subjects, scenes, titles } = JSON.parse($('data').textContent);
const params = new URLSearchParams(location.search);
let theme = params.get('theme') === 'Afterlight' ? 'Afterlight' : 'Draft';
const select = $('subject'),
  frame = document.querySelector('iframe');
for (const key of scenes) select.add(new Option(titles[key], key));
select.value = scenes.includes(params.get('scene')) ? params.get('scene') : 'signature';
function picture(url) {
  const img = new Image(300, 180);
  img.alt = '';
  img.src = url;
  return img;
}
function press(group, current) {
  for (const button of $(group).querySelectorAll('button'))
    button.setAttribute('aria-pressed', String(button.textContent === current));
}
function examples(current) {
  press('round', current ? 'Measured' : 'First pass');
  $('examples').replaceChildren(
    ...subjects.map(({ name, href, id, detail, variant }) => {
      const row = document.createElement('article');
      row.className = 'columns';
      const title = document.createElement('div'),
        h = document.createElement('h2'),
        link = document.createElement('a');
      link.textContent = name;
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener';
      const sub = document.createElement('p');
      sub.textContent = variant;
      const note = document.createElement('small');
      note.textContent = detail;
      h.append(link);
      title.append(h, sub, note);
      row.append(title);
      const ref = '/geometry/Flutter/' + id;
      for (const style of ['Flutter', 'Draft', 'Afterlight']) {
        const slot = document.createElement('div');
        slot.className = 'art ' + style;
        const pic = picture(style === 'Flutter' ? ref : (current ? '/geometry/' : '/art/') + style + '/' + id);
        pic.alt = name + ' · ' + style;
        slot.append(pic);
        if (style !== 'Flutter') {
          const overlay = picture(ref);
          overlay.className = 'overlay';
          slot.append(overlay);
        }
        row.append(slot);
      }
      return row;
    }),
  );
  for (const a of document.querySelectorAll('.key a')) {
    const url = new URL(a.href);
    url.searchParams.set('measured', current ? '1' : '0');
    a.href = url;
  }
}
function blend() {
  $('examples').style.setProperty('--reference', $('opacity').value / 100);
  document.querySelector('output').value = $('opacity').value + '%';
}
$('opacity').oninput = blend;
for (const b of $('round').children) b.onclick = () => examples(b.textContent === 'Measured');
let observer;
function display(show) {
  $('sheet').hidden = $('blend').hidden = show;
  $('room').hidden = $('sceneStyle').hidden = !show;
  $('components').setAttribute('aria-pressed', String(!show));
  $('scenes').setAttribute('aria-pressed', String(show));
  press('sceneStyle', theme);
  observer?.disconnect();
  $('room').classList.remove('searching');
  if (show) {
    const q = new URLSearchParams({
      study: theme,
      backdrop: select.value,
      measured: '1',
      stage: '1',
    });
    frame.src = '/sub/path/index.html?' + q;
  } else frame.removeAttribute('src');
  const url = new URL(location.href);
  url.searchParams.set('view', show ? 'scenes' : 'components');
  url.searchParams.set('theme', theme);
  url.searchParams.set('scene', select.value);
  history.replaceState(null, '', url);
}
frame.onload = () => {
  observer?.disconnect();
  const dialog = frame.contentDocument?.querySelector('[data-search-field]');
  if (!dialog) return;
  const check = () => $('room').classList.toggle('searching', dialog.open);
  observer = new MutationObserver(check);
  observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
  check();
  frame.contentDocument.addEventListener('keydown', (e) => {
    if (!dialog.open) shortcut(e);
  });
};
$('scenes').onclick = () => display(true);
$('components').onclick = () => display(false);
for (const b of $('sceneStyle').querySelectorAll('button'))
  b.onclick = () => {
    theme = b.textContent;
    display(true);
  };
select.onchange = () => display(true);
function step(by) {
  select.selectedIndex = (select.selectedIndex + by + scenes.length) % scenes.length;
  display(true);
}
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
function shortcut(e) {
  if (
    $('room').hidden ||
    $('room').classList.contains('searching') ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.repeat
  )
    return;
  if (e.target === select && e.key.toLowerCase() !== 't') return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    step(e.key === 'ArrowLeft' ? -1 : 1);
  }
  if (e.key.toLowerCase() === 't') {
    e.preventDefault();
    theme = theme === 'Draft' ? 'Afterlight' : 'Draft';
    display(true);
  }
  if (e.key === '/' && e.target.ownerDocument === document) {
    e.preventDefault();
    frame.contentDocument.querySelector('[data-search-trigger][data-size="lg"]')?.click();
  }
}
document.addEventListener('keydown', shortcut);
examples(true);
blend();
display(params.get('view') === 'scenes');
