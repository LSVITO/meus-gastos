// Regras de negócio, sem DOM. Valores sempre em centavos (inteiros), datas em 'AAAA-MM-DD' locais.
export const CATEGORIES = [
  ['mercado', '🛒', 'Mercado'], ['alimentacao', '🍽️', 'Comer fora'], ['transporte', '🚗', 'Transporte'],
  ['moradia', '🏠', 'Moradia'], ['saude', '💊', 'Saúde'], ['lazer', '🎉', 'Lazer'],
  ['compras', '🛍️', 'Compras'], ['assinaturas', '📺', 'Assinaturas'], ['outros', '📦', 'Outros'],
].map(([id, emoji, name]) => ({ id, emoji, name }));

export const PAYMENTS = [['pix', 'Pix'], ['credito', 'Crédito'], ['debito', 'Débito'], ['dinheiro', 'Dinheiro']]
  .map(([id, name]) => ({ id, name }));

const pad = n => String(n).padStart(2, '0');
export const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function formatBRL(cents) {
  const [int, dec] = (Math.abs(cents) / 100).toFixed(2).split('.');
  return `${cents < 0 ? '-' : ''}R$ ${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}`;
}

// Teclado em centavos: 1, 2, 5, 0 -> R$ 12,50
export function pressKey(cents, key) {
  if (key === 'del') return Math.floor(cents / 10);
  const next = Number(String(cents) + key);
  return next <= 99999999 ? next : cents;
}

export function isValidItem(x) {
  if (!x || typeof x !== 'object') return false;
  if (typeof x.id !== 'string' || !/^[\w-]+$/.test(x.id)) return false;
  if (!Number.isSafeInteger(x.cents) || x.cents <= 0) return false;
  if (!CATEGORIES.some(c => c.id === x.cat) || !PAYMENTS.some(p => p.id === x.pay)) return false;
  if (typeof x.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return false;
  const [y, m, d] = x.date.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d)) === x.date;
}

export const total = items => items.reduce((s, x) => s + x.cents, 0);

export function summary(items, today) {
  const [y, m, d] = today.split('-').map(Number);
  const now = new Date(y, m - 1, d);
  const monday = isoDate(new Date(y, m - 1, d - ((now.getDay() + 6) % 7)));
  return {
    today: total(items.filter(x => x.date === today)),
    week: total(items.filter(x => x.date >= monday && x.date <= today)),
    month: total(items.filter(x => x.date.startsWith(today.slice(0, 7)))),
  };
}

export function shiftMonth(month, delta) {
  const [y, m] = month.split('-').map(Number);
  return isoDate(new Date(y, m - 1 + delta, 1)).slice(0, 7);
}

export const monthItems = (items, month) => items.filter(x => x.date.startsWith(month));

// No mês corrente compara com o mês anterior só até o mesmo dia; meses fechados, por inteiro.
export function compare(items, month, today) {
  const partial = month === today.slice(0, 7);
  const day = today.slice(8);
  const prev = monthItems(items, shiftMonth(month, -1)).filter(x => !partial || x.date.slice(8) <= day);
  return { current: total(monthItems(items, month)), previous: total(prev), partial };
}

export function groupBy(items, key, defs) {
  const all = total(items);
  return defs
    .map(def => ({ ...def, cents: total(items.filter(x => x[key] === def.id)) }))
    .filter(g => g.cents > 0)
    .sort((a, b) => b.cents - a.cents)
    .map(g => ({ ...g, share: g.cents / all }));
}

// Importação não duplica nem sobrescreve lançamentos que já existem.
export function merge(current, incoming) {
  const seen = new Set(current.map(x => x.id));
  const added = [];
  for (const x of incoming) {
    if (isValidItem(x) && !seen.has(x.id)) { seen.add(x.id); added.push(x); }
  }
  return { items: [...current, ...added], added: added.length };
}

// Formato que o Excel/Numbers em português abre direto: ';' e vírgula decimal.
export function toCSV(items) {
  const name = (defs, id) => defs.find(d => d.id === id).name;
  const rows = [...items].sort((a, b) => a.date.localeCompare(b.date)).map(x =>
    [x.date, name(CATEGORIES, x.cat), name(PAYMENTS, x.pay), (x.cents / 100).toFixed(2).replace('.', ',')].join(';'));
  return ['data;categoria;pagamento;valor', ...rows].join('\n');
}
