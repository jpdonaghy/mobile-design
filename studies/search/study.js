import { rank } from './rank.js';

const $ = (id) => document.getElementById(id);
const { items, styles } = JSON.parse($('model').textContent);
const params = new URLSearchParams(location.search);
const query = $('query'),
  dialog = $('detail');
let style = styles.includes(params.get('style')) ? params.get('style') : styles[0];
let filtered = items,
  focusIndex = 0;
const btn = (text, click) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = text;
  el.onclick = click;
  return el;
};
const picture = (item, direction) => {
  const img = new Image(300, 180);
  img.alt = '';
  img.src = '/art/' + direction + '/' + item.id;
  img.decoding = 'async';
  return img;
};
function save() {
  const url = new URL(location.href);
  url.searchParams.set('style', style);
  if (query.value) url.searchParams.set('q', query.value);
  else url.searchParams.delete('q');
  const preview = new URLSearchParams({ study: style });
  if (query.value) preview.set('q', query.value);
  $('preview').href = '/sub/path/index.html?' + preview;
  history.replaceState(null, '', url);
}
function choose(direction) {
  style = direction;
  for (const b of $('styles').children) b.setAttribute('aria-pressed', String(b.textContent === style));
  document.documentElement.dataset.style = style;
  draw();
}
for (const direction of styles) $('styles').append(btn(direction, () => choose(direction)));

function draw() {
  const text = query.value.trim();
  filtered = text ? rank(text, items).map((m) => m.item) : items;
  $('grid').replaceChildren(
    ...filtered.map((item, index) => {
      const card = btn('', () => inspect(index));
      card.className = 'tile';
      card.dataset.subject = item.id;
      card.setAttribute('aria-haspopup', 'dialog');
      const well = document.createElement('span');
      well.className = 'well';
      const img = picture(item, style);
      img.loading = 'lazy';
      well.append(img);
      const title = document.createElement('strong');
      title.textContent = style === 'Current' ? item.name : item.title;
      const note = document.createElement('span');
      note.className = 'note';
      note.textContent = style === 'Current' ? item.summary : item.note;
      card.append(well, title, note);
      return card;
    }),
  );
  $('empty').hidden = !!filtered.length;
  $('compare').disabled = !filtered.length;
  $('count').textContent = filtered.length + ' subjects in ' + style;
  focusIndex = 0;
  save();
}
function inspect(index) {
  if (!filtered.length) return;
  focusIndex = (index + filtered.length) % filtered.length;
  const item = filtered[focusIndex];
  $('subject').textContent = item.title;
  $('summary').textContent = item.summary;
  $('position').textContent = focusIndex + 1 + ' / ' + filtered.length;
  $('actual').href = item.href;
  $('prev').disabled = $('next').disabled = filtered.length === 1;
  $('plates').replaceChildren(
    ...styles.slice(0, 3).map((direction) => {
      const figure = document.createElement('figure'),
        cap = document.createElement('figcaption');
      figure.className = direction;
      cap.textContent = direction;
      figure.append(picture(item, direction), cap);
      return figure;
    }),
  );
  if (!dialog.open) dialog.showModal();
}
$('compare').onclick = () => inspect(focusIndex);
$('close').onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
$('prev').onclick = () => inspect(focusIndex - 1);
$('next').onclick = () => inspect(focusIndex + 1);
$('reset').onclick = () => {
  query.value = '';
  draw();
  query.focus();
};
query.oninput = draw;
query.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.isComposing) inspect(0);
  if (e.key === 'ArrowDown' && filtered.length) {
    e.preventDefault();
    $('grid').firstElementChild.focus();
  }
};
document.addEventListener('keydown', (e) => {
  if (dialog.open) {
    if (e.key === 'ArrowRight') inspect(focusIndex + 1);
    if (e.key === 'ArrowLeft') inspect(focusIndex - 1);
    return;
  }
  if ((e.key === '/' && e.target !== query) || ((e.metaKey || e.ctrlKey) && e.key === 'k')) {
    e.preventDefault();
    query.focus();
    query.select();
    return;
  }
  if (e.target === query || e.altKey || e.ctrlKey || e.metaKey) return;
  if (['1', '2', '3', '4'].includes(e.key)) {
    choose(styles[Number(e.key) - 1]);
    return;
  }
  if (e.target.classList.contains('tile') && e.key.startsWith('Arrow')) {
    const cols = getComputedStyle($('grid')).gridTemplateColumns.split(' ').length;
    const next =
      [...$('grid').children].indexOf(e.target) +
      { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    e.preventDefault();
    if (next < 0) query.focus();
    else $('grid').children[next]?.focus();
  }
});
query.value = params.get('q') || '';
choose(style);
