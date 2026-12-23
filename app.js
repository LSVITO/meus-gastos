import * as L from './lib.js';

const KEY = 'meus-gastos:v1';
const $ = id => document.getElementById(id);
const today = () => L.isoDate(new Date());

let items = [];
let readOnly = false; // dados ilegíveis: nunca sobrescrever
let cents = 0;
let category = null;
let month = today().slice(0, 7);
let lastToday = today();
let undoAction = null;
let toastTimer;

function warn(text) { $('warning').textContent = text; $('warning').hidden = false; }

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return;
    const data = JSON.parse(raw);
    if (!Array.isArray(data.items) || !data.items.every(L.isValidItem)) throw new Error('formato');
    items = data.items;
  } catch {
    readOnly = true;
    warn('Não consegui ler os dados salvos. Nada será sobrescrito; não apague o app antes de recuperá-los.');
  }
}

function save(next) {
  if (readOnly) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, items: next }));
  } catch {
    warn('Não foi possível salvar: o armazenamento está cheio ou bloqueado.');
    return false;
  }
  items = next;
  return true;
}

function toast(text, undo) {
  clearTimeout(toastTimer);
  undoAction = undo;
  $('toast-text').textContent = text;
  $('undo').hidden = !undo;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}

function renderForm() {
  $('amount').textContent = L.formatBRL(cents);
  for (const b of $('categories').children) b.setAttribute('aria-pressed', b.dataset.id === category);
  const ready = cents > 0 && category && !readOnly;
  for (const b of $('payments').children) b.disabled = !ready;
  $('pay-hint').textContent = ready ? 'Toque na forma de pagamento para salvar'
    : cents === 0 ? 'Pagamento (digite o valor)' : 'Pagamento (escolha a categoria)';
}

function renderSummary() {
  const s = L.summary(items, today());
  $('sum-today').textContent = L.formatBRL(s.today);
  $('sum-week').textContent = L.formatBRL(s.week);
  $('sum-month').textContent = L.formatBRL(s.month);
}

// Só recebe valores de listas fixas ou já validados por isValidItem.
function bars(groups) {
  if (!groups.length) return '<p class="muted">Nenhum gasto neste mês.</p>';
  const max = groups[0].cents;
  return groups.map(g => `<div class="bar"><div><span>${g.emoji ?? ''} ${g.name}</span><span><b>${L.formatBRL(g.cents)}</b> <span class="muted">${Math.round(g.share * 100)}%</span></span></div>
    <div class="track"><div class="fill" style="width:${(g.cents / max) * 100}%"></div></div></div>`).join('');
}

function renderDash() {
  const list = L.monthItems(items, month);
  const [y, m] = month.split('-').map(Number);
  $('month-title').textContent = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  $('next').disabled = month >= today().slice(0, 7);
  const c = L.compare(items, month, today());
  $('month-total').textContent = L.formatBRL(c.current);
  const diff = c.current - c.previous;
  const ref = c.partial ? 'que no mesmo período do mês passado' : 'que no mês anterior';
  $('month-delta').textContent = !c.previous ? 'Sem gastos anteriores para comparar.'
    : diff === 0 ? 'Igual ao período anterior.'
    : `${diff > 0 ? '▲' : '▼'} ${L.formatBRL(Math.abs(diff))} a ${diff > 0 ? 'mais' : 'menos'} ${ref}`;
  $('by-cat').innerHTML = bars(L.groupBy(list, 'cat', L.CATEGORIES));
  $('by-pay').innerHTML = bars(L.groupBy(list, 'pay', L.PAYMENTS));
  $('list').innerHTML = [...list].reverse().sort((a, b) => b.date.localeCompare(a.date)).map(x => {
    const cat = L.CATEGORIES.find(k => k.id === x.cat);
    const pay = L.PAYMENTS.find(k => k.id === x.pay);
    return `<li><span>${cat.emoji}</span><div>${cat.name}<div class="muted">${x.date.slice(8)}/${x.date.slice(5, 7)} · ${pay.name}</div></div>
      <b>${L.formatBRL(x.cents)}</b><button data-id="${x.id}" aria-label="Apagar ${cat.name} ${L.formatBRL(x.cents)}">✕</button></li>`;
  }).join('') || '<li class="muted">Nada por aqui ainda.</li>';
}

function render() { renderForm(); renderSummary(); renderDash(); }

function resetDate() { $('date').value = today(); $('date').max = today(); }

for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del']) {
  const b = document.createElement('button');
  b.textContent = key === 'del' ? '⌫' : key;
  if (key === 'del') b.setAttribute('aria-label', 'Apagar dígito');
  b.onclick = () => { cents = L.pressKey(cents, key); renderForm(); };
  $('keypad').append(b);
}

for (const c of L.CATEGORIES) {
  const b = document.createElement('button');
  b.dataset.id = c.id;
  b.innerHTML = `<span>${c.emoji}</span>${c.name}`;
  b.onclick = () => { category = c.id; renderForm(); };
  $('categories').append(b);
}

for (const p of L.PAYMENTS) {
  const b = document.createElement('button');
  b.textContent = p.name;
  b.onclick = () => {
    const date = $('date').value || today();
    const item = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, cents, cat: category, pay: p.id, date };
    if (!L.isValidItem(item) || date > today()) return toast('Confira o valor e a data.');
    if (!save([...items, item])) return;
    const text = `${L.formatBRL(cents)} em ${L.CATEGORIES.find(c => c.id === category).name} salvo`;
    cents = 0; category = null; month = date.slice(0, 7);
    resetDate(); render();
    toast(text, () => save(items.filter(x => x.id !== item.id)));
  };
  $('payments').append(b);
}

$('undo').onclick = () => { undoAction?.(); $('toast').hidden = true; render(); };

$('list').onclick = e => {
  const id = e.target.closest('button')?.dataset.id;
  const item = items.find(x => x.id === id);
  if (!item || !save(items.filter(x => x.id !== id))) return;
  render();
  toast('Lançamento apagado', () => save([...items, item]));
};

$('prev').onclick = () => { month = L.shiftMonth(month, -1); renderDash(); };
$('next').onclick = () => { month = L.shiftMonth(month, 1); renderDash(); };

for (const tab of document.querySelectorAll('nav button')) {
  tab.onclick = () => {
    for (const other of document.querySelectorAll('nav button')) other.removeAttribute('aria-current');
    tab.setAttribute('aria-current', 'page');
    $('view-add').hidden = tab.dataset.view !== 'add';
    $('view-dash').hidden = tab.dataset.view !== 'dash';
    render();
    scrollTo(0, 0);
  };
}

async function share(name, content, type) {
  const file = new File([content], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('export-json').onclick = () => share(`gastos-${today()}.json`, JSON.stringify({ version: 1, items }), 'application/json');
$('export-csv').onclick = () => share(`gastos-${today()}.csv`, '\ufeff' + L.toCSV(items), 'text/csv');
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const result = L.merge(items, data.items);
    if (!save(result.items)) return;
    render();
    toast(`${result.added} lançamento(s) restaurado(s)`);
  } catch {
    toast('Esse arquivo não é um backup válido.');
  }
};

// O app pode ficar aberto de um dia para o outro.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || today() === lastToday) return;
  lastToday = today();
  month = today().slice(0, 7);
  resetDate();
  render();
});

load();
resetDate();
render();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
