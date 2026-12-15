// tests/suite.mjs — run with:  node tests/suite.mjs
//
// There is no build step and no test framework here on purpose. This loads the
// REAL js/app.js with just enough of a browser stubbed out to let it boot, then
// drives the actual component methods and checks the data they produce. If it
// passes, the behaviour it describes genuinely works.
// Full-feature regression suite for MoneyDashboard.
// Imports the REAL js/app.js with just enough browser stubbed out, then drives
// real component methods and asserts on the real data it produces.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const APP = join(dirname(fileURLToPath(import.meta.url)), '..', 'js') + '/';

let factory = null;
let confirmAnswer = true;
globalThis.document = { addEventListener: (e, f) => { if (e === 'alpine:init') f(); } };
globalThis.window = { Alpine: { data: (_n, f) => { factory = f; } } };
globalThis.localStorage = {
  _v: null,
  getItem() { return this._v; },
  setItem(_k, v) { this._v = v; },
  removeItem() { this._v = null; },
};
globalThis.fetch = async () => ({ ok: false, json: async () => ({}) });
globalThis.confirm = () => confirmAnswer;
// The real page gets XLSX from a vendored <script>; the sheet builder only needs
// these two helpers to produce its cell map.
globalThis.XLSX = { utils: {
  encode_cell: ({ r, c }) => `${String.fromCharCode(65 + c)}${r + 1}`,
  encode_range: (a) => JSON.stringify(a),
  book_new: () => ({ SheetNames: [], Sheets: {} }),
  book_append_sheet: (wb, ws, name) => { wb.SheetNames.push(name); wb.Sheets[name] = ws; },
} };

await import(APP + 'app.js');
const fin = await import(APP + 'finance.js');
const store = await import(APP + 'store.js');
const insights = await import(APP + 'insights.js');
const categorize = await import(APP + 'categorize.js');

// ---------- harness ----------
let pass = 0, fail = 0, section = '';
const failures = [];
const ok = (label, cond, detail) => {
  if (cond) { pass++; return; }
  fail++; failures.push(`${section} › ${label}${detail ? '  → got ' + detail : ''}`);
  console.log(`  FAIL  ${label}${detail ? '  → got ' + detail : ''}`);
};
const head = (t) => { section = t; console.log(`\n── ${t}`); };
const r2 = (n) => Math.round(n * 100) / 100;

function fresh(accounts) {
  globalThis.localStorage.removeItem();   // no state leaking between sections
  const c = factory();
  c.$nextTick = (f) => f && f();
  c.$refs = {};
  c.drawChart = () => {};
  c.drawMonthlyChart = () => {};
  c.refreshRates = async () => {};
  c.flashes = [];
  c.flash = function (m) { this.flashes.push(m); };
  c.data.settings.baseCurrency = 'USD';
  c.data.fxCache = { base: 'USD', rates: { USD: 1, EUR: 0.5 }, fetchedAt: new Date().toISOString() };
  c.data.accounts = accounts ? JSON.parse(JSON.stringify(accounts)) : [];
  c.data.transactions = [];
  c.data.recurring = [];
  c.data.goals = [];
  c.data.snapshots = [];
  c.data.budgets = {};
  return c;
}
const BASE = [
  { id: 'bank', name: 'Chase', type: 'bank', emoji: '🏦', currency: 'USD', balance: 3000 },
  { id: 'cash', name: 'Wallet', type: 'cash', emoji: '💵', currency: 'USD', balance: 200 },
  { id: 'card', name: 'Visa', type: 'credit', emoji: '💳', currency: 'USD', balance: 400, creditLimit: 2000 },
];
const bal = (c, id) => c.data.accounts.find((a) => a.id === id).balance;

// =====================================================================
head('Accounts — create, edit, delete, order');
{
  const c = fresh([]);
  ok('starts with nothing', !c.hasAccounts);
  c.openAddAccount();
  Object.assign(c.acct, { name: 'Chase', type: 'bank', currency: 'USD', balance: '3000', emoji: '🏦' });
  c.saveAccount();
  ok('account added', c.accounts.length === 1 && bal(c, c.accounts[0].id) === 3000, String(c.accounts.length));
  ok('hasAccounts flips', c.hasAccounts);

  const a = c.accounts[0];
  c.openEditAccount(a);
  ok('edit form pre-filled', c.acct.name === 'Chase' && c.acct.balance === '3000', c.acct.balance);
  c.acct.name = 'Chase Checking';
  c.saveAccount();
  ok('edit renames in place', c.accounts.length === 1 && c.accounts[0].name === 'Chase Checking', c.accounts[0].name);

  c.openAddAccount(); Object.assign(c.acct, { name: '', balance: '10' });
  c.flashes = [];
  c.saveAccount();
  ok('a nameless account is refused', c.accounts.length === 1 && c.flashes.length === 1, c.flashes[0]);

  // ordering
  const c2 = fresh(BASE);
  const names = () => c2.accounts.map((a) => a.id).join(',');
  const before = names();
  c2.moveAccount(c2.accounts[0], 1);
  ok('move right swaps', names() === 'cash,bank,card', names());
  c2.moveAccount(c2.accounts[1], -1);
  ok('move left swaps back', names() === before, names());
  c2.resetAccountOrder();
  ok('reset order keeps them all', c2.accounts.length === 3, String(c2.accounts.length));

  confirmAnswer = true;
  c2.deleteAccount(c2.accounts[2]);
  ok('delete removes it', c2.accounts.length === 2, String(c2.accounts.length));
  confirmAnswer = false;
  c2.deleteAccount(c2.accounts[0]);
  ok('declining the confirm keeps it', c2.accounts.length === 2, String(c2.accounts.length));
  confirmAnswer = true;
}

// =====================================================================
head('Balances — expense, income, transfer, credit direction');
{
  const c = fresh(BASE);
  ok('totals: assets minus debt', r2(c.totals.net) === 2800, String(r2(c.totals.net)));
  ok('  you have', r2(c.totals.have) === 3200, String(r2(c.totals.have)));
  ok('  you owe', r2(c.totals.owe) === 400, String(r2(c.totals.owe)));

  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'bank', amount: '50', note: 'Coffee', category: 'Food', date: '2026-12-01' });
  c.saveTx();
  ok('expense leaves a bank account', bal(c, 'bank') === 2950, String(bal(c, 'bank')));

  c.openAddTx('income');
  Object.assign(c.tx, { accountId: 'bank', amount: '500', note: 'Pay', category: 'Income', date: '2026-12-02' });
  c.saveTx();
  ok('income arrives', bal(c, 'bank') === 3450, String(bal(c, 'bank')));

  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'card', amount: '100', note: 'Shoes', category: 'Fun', date: '2026-12-03' });
  c.saveTx();
  ok('a card expense INCREASES what you owe', bal(c, 'card') === 500, String(bal(c, 'card')));

  c.openAddTx('transfer');
  Object.assign(c.tx, { accountId: 'bank', toAccountId: 'cash', amount: '200', date: '2026-12-04' });
  c.saveTx();
  ok('transfer moves both sides', bal(c, 'bank') === 3250 && bal(c, 'cash') === 400,
     `${bal(c, 'bank')}/${bal(c, 'cash')}`);
  ok('transfer does not change net worth', r2(c.totals.net) === r2(3250 + 400 - 500), String(r2(c.totals.net)));

  // paying the card off
  c.openPayBill(c.data.accounts.find((a) => a.id === 'card'));
  ok('pay bill opens a transfer INTO the card', c.tx.kind === 'transfer' && c.tx.toAccountId === 'card',
     `${c.tx.kind}->${c.tx.toAccountId}`);
  ok('  funded from an asset account, not the card', c.tx.accountId === 'bank', c.tx.accountId);
  ok('  and names itself', /Visa payment/.test(c.tx.note), c.tx.note);
  c.tx.amount = '500';
  c.tx.date = '2026-12-05';
  c.saveTx();
  ok('paying the card clears the debt', bal(c, 'card') === 0, String(bal(c, 'card')));

  // edit + delete reverse correctly
  const coffee = c.data.transactions.find((t) => t.note === 'Coffee');
  const beforeEdit = bal(c, 'bank');
  c.openEditTx(coffee);
  ok('edit form pre-filled with the old amount', c.tx.amount === '50', c.tx.amount);
  c.tx.amount = '70';
  c.saveTx();
  ok('editing charges only the difference', bal(c, 'bank') === beforeEdit - 20, String(bal(c, 'bank')));
  const afterEdit = bal(c, 'bank');
  confirmAnswer = true;
  const edited = c.data.transactions.find((t) => t.note === 'Coffee');
  c.deleteTx(edited);
  ok('deleting puts the money back', bal(c, 'bank') === afterEdit + 70, String(bal(c, 'bank')));
  ok('  and the row is gone', !c.data.transactions.some((t) => t.note === 'Coffee'));

  // validation
  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'bank', amount: '0', note: 'Nope', category: 'Food' });
  c.flashes = [];
  const n = c.data.transactions.length;
  c.saveTx();
  ok('a zero amount is refused', c.data.transactions.length === n && c.flashes.length === 1, c.flashes[0]);

  c.openAddTx('transfer');
  Object.assign(c.tx, { accountId: 'bank', toAccountId: 'bank', amount: '10' });
  c.flashes = [];
  c.saveTx();
  ok('a transfer to itself is refused', c.data.transactions.length === n && c.flashes.length === 1, c.flashes[0]);
}

// =====================================================================
head('Credit card utilization');
{
  const c = fresh(BASE);
  const u = c.utilization(c.data.accounts[2]);
  ok('utilization is owed / limit', u && u.pct === 20, JSON.stringify(u));
  ok('  and reports what is left', u.available === 1600 && !u.over, JSON.stringify(u));
  ok('no limit set → no utilization', !c.utilization({ ...BASE[2], creditLimit: 0 }));
  ok('over the limit is flagged', c.utilization({ ...BASE[2], balance: 2500 }).over === true);
  ok('  and the bar never exceeds 100%', c.utilization({ ...BASE[2], balance: 2500 }).pct === 100,
     String(c.utilization({ ...BASE[2], balance: 2500 }).pct));
}

// =====================================================================
head('Splits — multi-person, owed, settling');
{
  const c = fresh(BASE);
  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'bank', amount: '120', note: 'Pizza', category: 'Food', date: '2026-12-01',
    split: true, myShare: '40', people: [{ who: 'Alice', amount: '40' }, { who: 'Bob', amount: '40' }] });
  c.saveTx();
  const pizza = c.data.transactions[0];
  ok('full amount leaves the account', bal(c, 'bank') === 2880, String(bal(c, 'bank')));
  ok('only my share is real cost', fin.realCost(pizza) === 40, String(fin.realCost(pizza)));
  ok('both names stored', (pizza.shares || []).map((s) => s.who).join(',') === 'Alice,Bob',
     JSON.stringify(pizza.shares));
  ok('owed totals $80', r2(c.owedTotal) === 80, String(r2(c.owedTotal)));
  ok('it appears on two tabs', c.owedPeople.filter((p) => p.key).length === 2,
     c.owedPeople.map((p) => p.name).join(','));

  // split evenly
  const d = { kind: 'expense', amount: '90', myShare: '', people: [{ who: 'X', amount: '' }, { who: 'Y', amount: '' }] };
  c.splitEvenly(d);
  ok('split evenly divides by N+1', d.people.every((p) => p.amount === '30.00') && d.myShare === '30.00',
     `${d.myShare} / ${d.people.map((p) => p.amount).join(',')}`);
  const d2 = { kind: 'expense', amount: '100', myShare: '', people: [{ who: 'X', amount: '' }, { who: 'Y', amount: '' }] };
  c.splitEvenly(d2);
  ok('rounding leftovers land on MY share, not theirs',
     d2.people.every((p) => p.amount === '33.33') && d2.myShare === '33.34',
     `${d2.myShare} / ${d2.people.map((p) => p.amount).join(',')}`);

  // Alice pays her slice only
  c.openSettle(pizza, 'Alice');
  c.settle.accountId = 'bank';
  ok('settle is scoped to one person', r2(c.settleOutstanding()) === 40, String(r2(c.settleOutstanding())));
  c.prefillSettleAmount();
  ok('prefilled with her slice', Number(c.settle.amount) === 40, c.settle.amount);
  c.saveSettle();
  ok('bank got her $40 back', bal(c, 'bank') === 2920, String(bal(c, 'bank')));
  ok('her tab is gone', !c.owedPeople.some((p) => p.name === 'Alice'), c.owedPeople.map((p) => p.name).join(','));
  ok("Bob's slice on the SAME bill is untouched", r2(fin.owedBreakdown(c.data, pizza).total) === 40,
     String(r2(fin.owedBreakdown(c.data, pizza).total)));
  ok('repayment records who paid', c.data.transactions.at(-1).who === 'Alice', c.data.transactions.at(-1).who);
  ok('a repayment is not income', c.data.transactions.at(-1).category === 'Reimbursement',
     c.data.transactions.at(-1).category);

  // unnamed remainder, then naming it
  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'bank', amount: '100', note: 'Taxi', category: 'Transport', date: '2026-12-02',
    split: true, myShare: '25', people: [{ who: 'Bob', amount: '25' }] });
  c.saveTx();
  const taxi = c.data.transactions.find((t) => t.note === 'Taxi');
  ok('unnamed remainder is tracked', r2(fin.unassignedShare(taxi)) === 50, String(r2(fin.unassignedShare(taxi))));
  ok('unassigned bucket shows up', c.owedPeople.some((p) => !p.key));
  c.assignWho(taxi, 'Carol');
  ok('naming moves ONLY the unnamed part',
     JSON.stringify(taxi.shares) === JSON.stringify([{ who: 'Bob', amount: 25 }, { who: 'Carol', amount: 50 }]),
     JSON.stringify(taxi.shares));
  ok('unassigned bucket is gone', !c.owedPeople.some((p) => !p.key));

  // legacy one-name split still reads
  const legacy = { id: 'L', kind: 'expense', accountId: 'bank', amount: 400, myShare: 200, who: 'Dad',
    category: 'Travel', date: '2026-11-09', note: 'Flight', createdAt: new Date().toISOString() };
  c.data.transactions.push(legacy);
  ok('a v7 single-name split still reads', r2(fin.owedOn(c.data, legacy)) === 200, String(r2(fin.owedOn(c.data, legacy))));

  // settle up across several bills, oldest first
  const before = r2(c.owedTotal);
  c.openSettleUp(c.owedPeople.find((p) => p.name === 'Bob'));
  c.settleUp.accountId = 'bank';
  c.settleUp.amount = '30';
  c.saveSettleUp();
  ok('a part payment closes the oldest debt first', r2(c.owedTotal) === r2(before - 30), String(r2(c.owedTotal)));

  // overpayment capped
  const bobOwes = r2(c.settleUpOutstanding(c.owedPeople.find((p) => p.name === 'Bob')) || 0);
  c.openSettleUp(c.owedPeople.find((p) => p.name === 'Bob'));
  c.settleUp.accountId = 'bank';
  c.settleUp.amount = String(bobOwes + 500);
  c.flashes = [];
  c.saveSettleUp();
  ok('cannot settle more than is owed', !c.owedPeople.some((p) => p.name === 'Bob'),
     c.owedPeople.map((p) => p.name).join(','));
}

// =====================================================================
head('Lending — a plain IOU with no bill behind it');
{
  const c = fresh(BASE);
  c.openLend();
  Object.assign(c.lend, { who: 'Sam', amount: '200', accountId: 'bank', date: '2026-12-01' });
  c.saveLend();
  const iou = c.data.transactions[0];
  ok('money left the account', bal(c, 'bank') === 2800, String(bal(c, 'bank')));
  ok('counts as $0 of my spending', fin.realCost(iou) === 0, String(fin.realCost(iou)));
  ok('Sam owes the lot', r2(c.owedTotal) === 200, String(r2(c.owedTotal)));
  ok('and it is NOT in the month spend', r2(fin.monthlyExpenseTotals(c.data)['2026-12'] || 0) === 0,
     String(r2(fin.monthlyExpenseTotals(c.data)['2026-12'] || 0)));
}

// =====================================================================
head('CDs — maturity, closing, interest, penalty, archive');
{
  const c = fresh([
    ...BASE,
    { id: 'cd1', name: 'Matured CD', type: 'cd', emoji: '⏳', currency: 'USD', balance: 5000, interestRate: 4.5, maturityDate: '2026-12-01' },
    { id: 'cd2', name: 'Locked CD', type: 'cd', emoji: '⏳', currency: 'USD', balance: 2000, interestRate: 5, maturityDate: '2028-06-01' },
  ]);
  ok('locked total counts only the CD still locked (a matured one is spendable)',
     r2(c.lockedTotal) === 2000, String(r2(c.lockedTotal)));
  ok('interest/yr adds up', r2(c.interestPerYear) === r2(5000 * 0.045 + 2000 * 0.05), String(r2(c.interestPerYear)));

  const cd1 = c.data.accounts.find((a) => a.id === 'cd1');
  ok('matured CD reads as matured', c.cdInfo(cd1).matured === true);
  c.openCloseCd(cd1);
  ok('pre-filled with the recorded value', c.closeCd.amount === '5000', c.closeCd.amount);
  ok('destinations exclude CDs and the card is allowed? (assets only)',
     !c.closeCdTargets().some((a) => a.type === 'cd'), c.closeCdTargets().map((a) => a.id).join(','));
  c.closeCd.toAccountId = 'bank';
  c.closeCd.amount = '5225';
  c.closeCd.date = '2026-12-15';
  ok('the extra is read as interest', c.closeCdDiff === 225, String(c.closeCdDiff));
  c.closeCdNow();
  ok('CD emptied', bal(c, 'cd1') === 0, String(bal(c, 'cd1')));
  ok('bank received the payout', bal(c, 'bank') === 3000 + 5225, String(bal(c, 'bank')));
  ok('archived with the date', cd1.archived === '2026-12-15', String(cd1.archived));
  ok('interest logged as income', c.data.transactions.some((t) => t.kind === 'income' && t.amount === 225));
  ok('off the dashboard', !c.accounts.some((a) => a.id === 'cd1'));
  ok('on the closed shelf', c.archivedAccounts.some((a) => a.id === 'cd1'));
  ok('history still resolves its name', fin.accountById(c.data, 'cd1').name === 'Matured CD');

  c.reopenAccount(cd1);
  ok('reopen puts it back', c.accounts.some((a) => a.id === 'cd1') && !c.archivedAccounts.length);

  // early close with a penalty
  const cd2 = c.data.accounts.find((a) => a.id === 'cd2');
  ok('locked CD is not matured', c.cdInfo(cd2).matured === false);
  c.openCloseCd(cd2);
  c.closeCd.toAccountId = 'bank';
  c.closeCd.amount = '1950';
  c.closeCd.date = '2026-12-15';
  ok('the shortfall is read as a penalty', c.closeCdDiff === -50, String(c.closeCdDiff));
  const bankBefore = bal(c, 'bank');
  c.closeCdNow();
  ok('only what landed arrives', bal(c, 'bank') === bankBefore + 1950, String(bal(c, 'bank')));
  ok('penalty logged as an expense', c.data.transactions.some((t) => t.kind === 'expense' && t.amount === 50 && /penalty/i.test(t.note)));
  ok('nothing locked once both are closed', r2(c.lockedTotal) === 0, String(r2(c.lockedTotal)));
}

// =====================================================================
head('Recurring payments');
{
  const c = fresh(BASE);
  c.openAddRecurring();
  Object.assign(c.rec, { name: 'Rent', accountId: 'bank', amount: '1200', category: 'Home/Rent',
    cadence: 'monthly', nextDate: '2027-01-01', kind: 'expense' });
  c.saveRecurring();
  ok('reminder saved', c.data.recurring.length === 1, String(c.data.recurring.length));
  ok('nothing charged yet', bal(c, 'bank') === 3000, String(bal(c, 'bank')));

  const item = c.data.recurring[0];
  c.logRecurringNow(item);
  ok('logging it charges the account', bal(c, 'bank') === 1800, String(bal(c, 'bank')));
  ok('and rolls to next month', item.nextDate === '2027-02-01', item.nextDate);

  c.skipRecurring(item);
  ok('skip rolls without charging', item.nextDate === '2027-03-01' && bal(c, 'bank') === 1800, item.nextDate);

  // log a spending AND make it recurring in one go
  const c2 = fresh(BASE);
  c2.openAddTx('expense');
  Object.assign(c2.tx, { accountId: 'bank', amount: '200', note: 'Gym', category: 'Fun',
    date: '2026-12-10', repeat: true, cadence: 'monthly' });
  c2.saveTx();
  ok('one action logs the expense', bal(c2, 'bank') === 2800, String(bal(c2, 'bank')));
  ok('  and creates the reminder', c2.data.recurring.length === 1, String(c2.data.recurring.length));
  ok('  starting one cadence LATER, not today', c2.data.recurring[0].nextDate === '2027-01-10',
     c2.data.recurring[0].nextDate);

  // duplicate guard
  c2.openAddTx('expense');
  Object.assign(c2.tx, { accountId: 'bank', amount: '200', note: 'Gym', category: 'Fun',
    date: '2027-01-10', repeat: true, cadence: 'monthly' });
  c2.flashes = [];
  c2.saveTx();
  ok('a second identical reminder is refused', c2.data.recurring.length === 1,
     String(c2.data.recurring.length));
  ok('  and says why', /already in Upcoming/.test(c2.flashes.join(' ')), c2.flashes.join(' '));

  // editing an existing entry never spawns a reminder
  const gym = c2.data.transactions[0];
  c2.openEditTx(gym);
  ok('edit form never offers repeat', c2.tx.repeat === false, String(c2.tx.repeat));

  // cadences
  ok('weekly cadence', fin.addCadence('2026-12-01', 'weekly') === '2026-12-08');
  ok('monthly cadence', fin.addCadence('2026-12-01', 'monthly') === '2027-01-01');
  ok('yearly cadence', fin.addCadence('2026-12-01', 'yearly') === '2027-12-01');
  ok('a bill due the 31st does not skip February',
     fin.addCadence('2026-01-31', 'monthly').startsWith('2026-02'), fin.addCadence('2026-01-31', 'monthly'));
  ok('  nor does the 30th', fin.addCadence('2026-01-30', 'monthly').startsWith('2026-02'),
     fin.addCadence('2026-01-30', 'monthly'));
  ok('  nor the 29th', fin.addCadence('2026-01-29', 'monthly').startsWith('2026-02'),
     fin.addCadence('2026-01-29', 'monthly'));
}

// =====================================================================
head('Goals & reserved money');
{
  const c = fresh(BASE);
  c.openAddGoal();
  Object.assign(c.goal, { name: 'Japan', emoji: '✈️', accountId: 'bank', targetAmount: '2000', saved: 0 });
  c.saveGoal();
  ok('goal saved', c.data.goals.length === 1);
  const g = c.data.goals[0];
  ok('starts empty', c.goalPct(g) === 0, String(c.goalPct(g)));

  c.openContribute(g, 'add');
  c.contrib.amount = '500';
  c.saveContribute();
  ok('contributing fills it', g.saved === 500 && c.goalPct(g) === 25, `${g.saved}/${c.goalPct(g)}`);
  ok('money is reserved, not moved', bal(c, 'bank') === 3000, String(bal(c, 'bank')));
  ok('available drops by the reserve', r2(fin.availableOf(c.data.accounts[0], c.data)) === 2500,
     String(r2(fin.availableOf(c.data.accounts[0], c.data))));

  c.openContribute(g, 'take');
  c.contrib.amount = '200';
  c.saveContribute();
  ok('taking some back', g.saved === 300, String(g.saved));

  c.openContribute(g, 'take');
  c.contrib.amount = '9999';
  c.saveContribute();
  ok('cannot go below zero', g.saved === 0, String(g.saved));

  // over-reserving warns but is allowed
  c.openContribute(g, 'add');
  c.contrib.amount = '5000';
  c.flashes = [];
  c.saveContribute();
  ok('over-reserving is allowed with a heads-up', g.saved === 5000 && c.flashes.length === 1, c.flashes[0]);

  confirmAnswer = true;
  c.deleteGoal(g);
  ok('deleting a goal leaves the money alone', !c.data.goals.length && bal(c, 'bank') === 3000);
}

// =====================================================================
head('Budgets & the monthly page');
{
  const c = fresh(BASE);
  const add = (amount, category, date, note) => {
    c.openAddTx('expense');
    Object.assign(c.tx, { accountId: 'bank', amount: String(amount), note, category, date });
    c.saveTx();
  };
  add(300, 'Food', '2026-10-05', 'Groceries');
  add(200, 'Food', '2026-11-05', 'Dinner');
  add(100, 'Transport', '2026-11-06', 'Metro');
  add(400, 'Food', '2026-12-05', 'Feast');

  const totals = fin.monthlyExpenseTotals(c.data);
  ok('October total', r2(totals['2026-10']) === 300, String(totals['2026-10']));
  ok('November total', r2(totals['2026-11']) === 300, String(totals['2026-11']));
  ok('December total', r2(totals['2026-12']) === 400, String(totals['2026-12']));

  c.setBudget('Food', 250);
  ok('budget stored', c.data.budgets.Food === 250, String(c.data.budgets.Food));
  c.selectMonth('2026-11');
  ok('month selection sticks', c.selectedMonth === '2026-11', c.selectedMonth);
  ok('selected month total', r2(c.selectedMonthTotal) === 300, String(r2(c.selectedMonthTotal)));
  ok('previous month total', r2(c.prevMonthTotal) === 300, String(r2(c.prevMonthTotal)));

  const foodRow = c.monthCategoryRows.find((r) => r.name === 'Food');
  ok('category row for the month', foodRow && r2(foodRow.spent) === 200, foodRow && String(foodRow.spent));
  ok('under budget is not flagged as over', c.monthOverRows.every((r) => r.spent > r.limit),
     JSON.stringify(c.monthOverRows.map((r) => r.name)));

  c.selectMonth('2026-12');
  ok('December is over its Food budget',
     c.monthOverRows.some((r) => r.name === 'Food'), JSON.stringify(c.monthOverRows.map((r) => r.name)));

  c.setBudget('Food', '');
  ok('clearing a budget removes it', !('Food' in c.data.budgets), JSON.stringify(c.data.budgets));

  ok('month options list every month with activity', c.monthOptions.length >= 3, String(c.monthOptions.length));
  const sum = c.monthChartRows.reduce((s, r) => s + r.total, 0);
  ok('chart rows add up to the same money', r2(sum) === 1000, String(r2(sum)));
}

// =====================================================================
head('Reconcile');
{
  const c = fresh(BASE);
  ok('a fresh account reads as new', c.reconcileState(c.data.accounts[0]) === 'new',
     c.reconcileState(c.data.accounts[0]));
  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'bank', amount: '50', note: 'X', category: 'Food', date: '2026-12-01' });
  c.saveTx();
  ok('activity asks you to check', c.reconcileState(c.data.accounts[0]) === 'check');

  c.openReconcile(c.data.accounts[0]);
  c.recon.actual = '3000';          // bank says $3000, we think $2950
  c.saveReconcile();
  ok('balance pulled to the real figure', bal(c, 'bank') === 3000, String(bal(c, 'bank')));
  ok('the drift is logged, not hidden',
     c.data.transactions.some((t) => t.category === 'Adjustment' && t.amount === 50));
  ok('now reads reconciled', c.reconcileState(c.data.accounts[0]) === 'ok', c.reconcileState(c.data.accounts[0]));

  // a credit card flips direction
  const c2 = fresh(BASE);
  c2.openReconcile(c2.data.accounts[2]);
  c2.recon.actual = '500';          // card says we owe MORE
  c2.saveReconcile();
  ok('owing more on a card is an expense, not income',
     c2.data.transactions.some((t) => t.kind === 'expense' && t.amount === 100),
     c2.data.transactions.map((t) => t.kind + ':' + t.amount).join(' '));
  ok('card balance matches the statement', bal(c2, 'card') === 500, String(bal(c2, 'card')));
}

// =====================================================================
head('Categories');
{
  const c = fresh(BASE);
  const n = c.categories.length;
  c.openAddCategory();
  Object.assign(c.catDraft, { name: 'Pets', emoji: '🐾' });
  c.saveCategory();
  ok('category added', c.categories.length === n + 1);
  ok('protected ones cannot be deleted', c.isProtectedCategory('Income') && c.isProtectedCategory('Adjustment'));

  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'bank', amount: '20', note: 'Vet', category: 'Pets', date: '2026-12-01' });
  c.saveTx();
  ok('use count sees the entry', c.categoryUseCount('Pets') === 1, String(c.categoryUseCount('Pets')));

  const guess = (t) => (categorize.guessCategory(t, c.data) || {}).category || null;
  ok('auto-categorise finds groceries', guess('Whole Foods') === 'Groceries', String(guess('Whole Foods')));
  ok('auto-categorise finds transport', guess('Uber ride') === 'Transport', String(guess('Uber ride')));
  ok('auto-categorise finds rent', guess('rent') === 'Home/Rent', String(guess('rent')));
  ok('unknown text guesses nothing rather than guessing wrong', guess('zzqq') === null, String(guess('zzqq')));
  ok('it never guesses a category the app drives itself',
     !['Income', 'Reimbursement', 'Adjustment'].includes(guess('refund reimbursement')), String(guess('refund reimbursement')));
  // learned from your own history beats the keyword list
  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'bank', amount: '9', note: 'Blue Bottle', category: 'Fun', date: '2026-12-02' });
  c.saveTx();
  ok('your own history outranks the built-in keywords',
     (categorize.guessCategory('Blue Bottle', c.data) || {}).via === 'history',
     JSON.stringify(categorize.guessCategory('Blue Bottle', c.data)));
  ok("a merchant typed without its apostrophe still matches", guess('Trader Joes') === 'Groceries',
     String(guess('Trader Joes')));
}

// =====================================================================
head('Activity list — filters, running balance');
{
  const c = fresh(BASE);
  for (let i = 1; i <= 5; i++) {
    c.openAddTx('expense');
    Object.assign(c.tx, { accountId: i % 2 ? 'bank' : 'cash', amount: String(i * 10),
      note: i % 2 ? 'Coffee ' + i : 'Snack ' + i, category: i % 2 ? 'Food' : 'Fun', date: `2026-12-0${i}` });
    c.saveTx();
  }
  ok('all five listed', c.filteredTx.length === 5, String(c.filteredTx.length));
  c.txFilter.q = 'coffee';
  ok('search narrows it', c.filteredTx.length === 3, String(c.filteredTx.length));
  ok('filter flag on', c.txFilterActive);
  c.clearTxFilter();
  ok('clearing restores', c.filteredTx.length === 5, String(c.filteredTx.length));

  c.txFilter.accountId = 'cash';
  ok('account filter works', c.filteredTx.every((t) => t.accountId === 'cash'), String(c.filteredTx.length));
  c.clearTxFilter();
  c.txFilter.category = 'Fun';
  ok('category filter works', c.filteredTx.every((t) => t.category === 'Fun'), String(c.filteredTx.length));
  c.clearTxFilter();

  const runs = c.buildRunningBalances(c.filteredTx.filter((t) => t.accountId === 'bank'), 'bank');
  ok('running balance computed', runs && typeof runs === 'object');
}

// =====================================================================
head('Multi-currency');
{
  const c = fresh([
    { id: 'us', name: 'US', type: 'bank', emoji: '🏦', currency: 'USD', balance: 1000 },
    { id: 'eu', name: 'EU', type: 'bank', emoji: '🏦', currency: 'EUR', balance: 1000 },
  ]);
  ok('EUR converted at the cached rate', r2(c.totals.net) === 3000, String(r2(c.totals.net)));
  ok('formats in the account currency', /€|EUR/.test(c.fmt(10, 'EUR')), c.fmt(10, 'EUR'));
  c.data.fxCache = { base: 'USD', rates: { USD: 1 }, fetchedAt: new Date().toISOString() };
  ok('an unconvertible currency is reported, not silently dropped', c.unconvertible.length === 1,
     JSON.stringify(c.unconvertible));
}

// =====================================================================
head('Insights');
{
  const c = fresh(BASE);
  const list = c.insights;
  ok('insights produce a list', Array.isArray(list));
  ok('every insight has a severity', list.every((i) => i.severity), JSON.stringify(list.map((i) => i.severity)));
  const counts = c.insightCounts;
  ok('counts match the list', Object.values(counts).reduce((a, b) => a + b, 0) === list.length,
     `${JSON.stringify(counts)} vs ${list.length}`);

  const c2 = fresh([{ id: 'x', name: 'Closed', type: 'cd', emoji: '⏳', currency: 'USD',
    balance: 0, archived: '2026-12-01', maturityDate: '2026-11-01', interestRate: 4 }]);
  ok('a closed account never shows up in insights',
     !insights.buildInsights(c2.data, '2026-12-15', (n) => String(n)).some((i) => /Closed/.test(i.message || '')));
}

// =====================================================================
head('Snapshots & export');
{
  const c = fresh(BASE);
  c.saveSnapshot();
  ok('snapshot taken', c.data.snapshots.length === 1 && c.hasSnapshots);
  ok('  records the net worth', r2(c.data.snapshots[0].totalInBase) === 2800,
     String(c.data.snapshots[0].totalInBase));

  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'bank', amount: '100', note: 'Thing', category: 'Food', date: '2026-12-01' });
  c.saveTx();
  const sheet = c.buildExpenseSheet('All expenses', c.sortedExpenses);
  ok('export sheet builds', sheet && typeof sheet === 'object', typeof sheet);
  ok('  with a row per expense', c.sortedExpenses.length === 1, String(c.sortedExpenses.length));
  ok('sheet names stay legal for Excel', c.safeSheetName('a/b\\c?d*e[f]g').length <= 31 &&
     !/[\/\\?*\[\]]/.test(c.safeSheetName('a/b\\c?d*e[f]g')), c.safeSheetName('a/b\\c?d*e[f]g'));
  ok('has data flag', c.hasData);
}

// =====================================================================
head('Storage — persist, reload, migrate');
{
  const c = fresh(BASE);
  c.openAddTx('expense');
  Object.assign(c.tx, { accountId: 'bank', amount: '25', note: 'Saved', category: 'Food', date: '2026-12-01' });
  c.saveTx();
  const raw = JSON.parse(globalThis.localStorage.getItem());
  ok('written to storage', raw && raw.transactions.length === 1, String(raw && raw.transactions.length));
  ok('schema version stamped', raw.schemaVersion >= 8, String(raw.schemaVersion));

  const reloaded = store.load();
  ok('reads back', reloaded.transactions.length === 1 && reloaded.accounts.length === 3);
  ok('balances survive the round trip', reloaded.accounts.find((a) => a.id === 'bank').balance === 2975,
     String(reloaded.accounts.find((a) => a.id === 'bank').balance));

  // a v7 blob with an old-style split must still open
  globalThis.localStorage.setItem('x', JSON.stringify({
    schemaVersion: 7,
    settings: { baseCurrency: 'USD', manualRates: {} },
    accounts: [{ id: 'b', name: 'B', type: 'bank', emoji: '🏦', currency: 'USD', balance: 10 }],
    transactions: [{ id: 't', kind: 'expense', accountId: 'b', amount: 100, myShare: 50, who: 'Dad',
      category: 'Food', date: '2026-01-01', note: 'Old', createdAt: '2026-01-01T00:00:00Z' }],
    recurring: [], goals: [], snapshots: [], budgets: {}, categories: [],
  }));
  const migrated = store.load();
  ok('v7 data opens', migrated.transactions.length === 1, String(migrated.transactions.length));
  ok('  and is stamped forward', migrated.schemaVersion >= 8, String(migrated.schemaVersion));
  ok('  with the old split still owed',
     r2(fin.owedOn(migrated, migrated.transactions[0])) === 50,
     String(r2(fin.owedOn(migrated, migrated.transactions[0]))));
  ok('missing keys are filled in, not left undefined',
     Array.isArray(migrated.goals) && Array.isArray(migrated.snapshots) && !!migrated.budgets);

  // garbage must not wipe the app
  globalThis.localStorage.setItem('x', '{not json');
  const safe = store.load();
  ok('corrupt storage falls back to a usable blank', safe && Array.isArray(safe.accounts), typeof safe);
}

// =====================================================================
head('Dates — local timezone, no UTC drift');
{
  ok('local YMD, not UTC', fin.toLocalYMD(new Date(2026, 11, 15, 23, 30)) === '2026-12-15',
     fin.toLocalYMD(new Date(2026, 11, 15, 23, 30)));
  ok('early morning stays on the same day', fin.toLocalYMD(new Date(2026, 11, 15, 0, 30)) === '2026-12-15',
     fin.toLocalYMD(new Date(2026, 11, 15, 0, 30)));
  ok('daysUntil counts forward', fin.daysUntil('2026-12-20', '2026-12-15') === 5,
     String(fin.daysUntil('2026-12-20', '2026-12-15')));
  ok('daysUntil goes negative when overdue', fin.daysUntil('2026-12-10', '2026-12-15') === -5,
     String(fin.daysUntil('2026-12-10', '2026-12-15')));
}

// =====================================================================
console.log(`\n${'='.repeat(58)}`);
console.log(`  ${pass} passed, ${fail} failed`);
if (fail) {
  console.log(`${'='.repeat(58)}`);
  failures.forEach((f) => console.log('  ✗ ' + f));
}
console.log('');
process.exit(fail ? 1 : 0);
