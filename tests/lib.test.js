import * as L from '../lib.js';
let failed = 0, ran = 0;
const eq = (name, a, b) => { ran++; if (JSON.stringify(a) !== JSON.stringify(b)) { failed++; print(`FALHOU ${name}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); } };
const item = (id, cents, date, cat = 'mercado', pay = 'pix') => ({ id, cents, date, cat, pay });

eq('brl', L.formatBRL(123456789), 'R$ 1.234.567,89');
eq('brl zero', L.formatBRL(0), 'R$ 0,00');
eq('teclado', ['1', '2', '5', '0'].reduce(L.pressKey, 0), 1250);
eq('apagar', L.pressKey(1250, 'del'), 125);
eq('00', L.pressKey(5, '00'), 500);
eq('limite', L.pressKey(99999999, '1'), 99999999);
eq('valido', L.isValidItem(item('a', 1, '2026-12-23')), true);
eq('data impossivel', L.isValidItem(item('a', 1, '2026-02-30')), false);
eq('valor negativo', L.isValidItem(item('a', -1, '2026-12-23')), false);
eq('id perigoso', L.isValidItem(item('"><img>', 1, '2026-12-23')), false);
eq('categoria desconhecida', L.isValidItem(item('a', 1, '2026-12-23', 'x')), false);

// 2026-12-23 é quarta; a semana começa na segunda, 21.
const s = [item('1', 100, '2026-12-23'), item('2', 200, '2026-12-21'), item('3', 400, '2026-12-20'), item('4', 800, '2026-11-30')];
eq('resumo', L.summary(s, '2026-12-23'), { today: 100, week: 300, month: 700 });
eq('semana cruza o ano', L.summary([item('1', 5, '2026-12-28')], '2027-01-01'), { today: 0, week: 5, month: 0 });
eq('mes anterior', L.shiftMonth('2027-01', -1), '2026-12');
const c = [item('1', 100, '2026-12-01'), item('2', 50, '2026-11-23'), item('3', 70, '2026-11-24')];
eq('comparacao parcial', L.compare(c, '2026-12', '2026-12-23'), { current: 100, previous: 50, partial: true });
eq('comparacao fechada', L.compare(c, '2026-12', '2027-01-05'), { current: 100, previous: 120, partial: false });
const g = L.groupBy([item('1', 100, '2026-12-01', 'lazer'), item('2', 300, '2026-12-01')], 'cat', L.CATEGORIES);
eq('agrupamento', g.map(x => [x.id, x.cents, x.share]), [['mercado', 300, 0.75], ['lazer', 100, 0.25]]);
eq('grupo vazio', L.groupBy([], 'pay', L.PAYMENTS), []);
const m = L.merge([item('1', 100, '2026-12-01')], [item('1', 999, '2026-12-01'), item('2', 5, '2026-12-02'), item('2', 5, '2026-12-02'), { id: 'x' }]);
eq('merge', [m.added, m.items.length, m.items[0].cents], [1, 2, 100]);
eq('csv', L.toCSV([item('1', 1250, '2026-12-23')]), 'data;categoria;pagamento;valor\n2026-12-23;Mercado;Pix;12,50');
print(`${ran - failed}/${ran} testes passaram`);
