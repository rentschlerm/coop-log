/* Records and arithmetic for Coop Log. No screen code here, so it can be tested alone. */
'use strict';
const EGGS_PER_TRAY = 30;
// Laying hens, litres per bird per day: about 0.21 at 20 °C and 0.40 at 32 °C (University of Kentucky, table 12.1).
const WATER_MILD = 0.21, WATER_HOT = 0.40;

const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const shift = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
const daysBetween = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 864e5);
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const r1 = n => Math.round(n * 10) / 10;

function newState() {
  return {
    v: 1, ready: false, nextId: 1,
    cfg: {
      hens: 190, hatch: '', gram: 110, sackKg: 50, sackPrice: 1800, trayPrice: 0, currency: '₱',
      perCage: 4, jugL: 16, waterTimes: ['06:00', '12:00', '16:00'], feedTimes: ['06:00', '16:00'], split: [60, 40], eggTime: '16:30', careTime: '07:00', careDays: {}, remind: false
    },
    stockAdj: null, vitOut: '', days: {}, flock: [], money: [],
    care: {}, careStart: keyOf(new Date())
  };
}
const evenSplit = n => n === 1 ? [100] : n === 2 ? [60, 40] : [40, 30, 30];
const blankDay = () => ({ feed: [], water: [], eggs: [], vit: [], note: '' });
const dayAt = (S, k) => S.days[k] || blankDay();

/* flock */
const hensOn = (S, k) => Math.max(0, S.cfg.hens + sum(S.flock.filter(f => f.d <= k), f => f.n));
const diedBetween = (S, a, b) => sum(S.flock.filter(f => f.why === 'died' && f.d >= a && f.d <= b), f => Math.abs(f.n));
const ageWeeks = (S, k) => S.cfg.hatch && S.cfg.hatch <= k ? Math.floor(daysBetween(S.cfg.hatch, k) / 7) : null;

/* eggs: every entry counts all eggs picked up; "bad" is how many of those were cracked */
const hasEggs = (S, k) => dayAt(S, k).eggs.length > 0;
const eggsOn = (S, k) => sum(dayAt(S, k).eggs, e => e.n);
const badOn = (S, k) => sum(dayAt(S, k).eggs, e => e.bad);
const rateOn = (S, k) => hasEggs(S, k) && hensOn(S, k) ? eggsOn(S, k) / hensOn(S, k) : null;
/* Average over the n days ending on k. Days with no egg count are left out, not treated as zero. */
function avgRate(S, k, n) {
  let e = 0, h = 0, days = 0;
  for (let i = 0; i < n; i++) {
    const d = shift(k, -i);
    if (hasEggs(S, d) && hensOn(S, d)) { e += eggsOn(S, d); h += hensOn(S, d); days++; }
  }
  return { rate: h ? e / h : null, days };
}
/* Three finished days against the seven before them. */
function layingDrop(S, today) {
  const now = avgRate(S, shift(today, -1), 3), was = avgRate(S, shift(today, -4), 7);
  return now.days >= 2 && was.days >= 4 && was.rate - now.rate >= 0.08 ? { from: was.rate, to: now.rate } : null;
}
/* Good eggs not yet sold or used. A sale bigger than the records allow cannot push this below zero for later days. */
function eggsOnHand(S, k) {
  const keys = new Set(Object.keys(S.days).concat(S.money.filter(m => m.k === 'sale').map(m => m.d)));
  let left = 0;
  [...keys].sort().filter(d => d <= k).forEach(d => {
    left = Math.max(0, left + eggsOn(S, d) - badOn(S, d) - sum(S.money.filter(m => m.k === 'sale' && m.d === d), m => m.qty));
  });
  return left;
}

/* feed */
const dailyKg = (S, k) => hensOn(S, k) * S.cfg.gram / 1000;
const mealKg = (S, k, i) => r1(dailyKg(S, k) * S.cfg.split[i] / 100);
/* Grams to put in front of one full cage at feeding i. */
const cageGrams = (S, i) => Math.round(S.cfg.gram * S.cfg.perCage * S.cfg.split[i] / 100);
const fedOn = (S, k) => sum(dayAt(S, k).feed, f => f.kg);
const kgPrice = S => S.cfg.sackKg ? S.cfg.sackPrice / S.cfg.sackKg : 0;
const flow = S => sum(S.money.filter(m => m.k === 'feed'), m => m.kg) - sum(Object.keys(S.days), k => fedOn(S, k));
const stockKg = S => S.stockAdj === null ? null : S.stockAdj + flow(S);
function setStock(S, kg) { S.stockAdj = kg - flow(S); }
function feedDaysLeft(S, k) {
  const s = stockKg(S), d = dailyKg(S, k);
  return s === null || !d ? null : Math.max(0, s) / d;
}
function buyFeed(S, m) {
  const had = stockKg(S);
  S.money.push(m);
  if (had === null || had < 0) setStock(S, m.kg); // the store was empty, whatever the records said
}

/* water */
const litresOn = (S, k) => sum(dayAt(S, k).water, w => w.L);

/* money */
const monthMoney = (S, ym) => {
  const l = S.money.filter(m => m.d.startsWith(ym));
  const sold = sum(l.filter(m => m.k === 'sale'), m => m.amt), spent = sum(l.filter(m => m.k !== 'sale'), m => m.amt);
  return { sold, spent, left: sold - spent, list: l };
};
/* Feed cost of the eggs, over the n days before today that have both feed and eggs recorded. */
function feedCost(S, today, n) {
  let kg = 0, eggs = 0, days = 0;
  for (let i = 1; i <= n; i++) {
    const d = shift(today, -i);
    if (hasEggs(S, d) && fedOn(S, d) > 0) { kg += fedOn(S, d); eggs += eggsOn(S, d); days++; }
  }
  return eggs ? { days, perEgg: kg * kgPrice(S) / eggs, kgDozen: kg / eggs * 12 } : null;
}
function breakEven(S, k) {
  const cost = dailyKg(S, k) * kgPrice(S), egg = S.cfg.trayPrice / EGGS_PER_TRAY, hens = hensOn(S, k);
  const eggs = egg > 0 ? Math.ceil(cost / egg - 1e-9) : null;
  return { cost, eggs, rate: eggs !== null && hens ? eggs / hens : null };
}
/* How long the last vitamins lasted: gap between the two latest purchase days. */
function vitamins(S) {
  const d = [...new Set(S.money.filter(m => m.k === 'vit').map(m => m.d))].sort();
  return { last: d[d.length - 1] || null, lasted: d.length > 1 ? daysBetween(d[d.length - 2], d[d.length - 1]) : null };
}

/* Cleaning and checks: id, name, what to do, every n days, and how many days after the start it first comes up. */
const JOBS = [
  ['drinkers', 'Wash the drinkers', 'Pour out old water and scrub off slime before the first refill.', 1, 0],
  ['look', 'Look at every cage', 'Check for sick hens, dripping or blocked drinkers, and wet droppings.', 1, 0],
  ['waste', 'Clear the droppings', 'Scrape everything out, then spread 3 to 5 cm of dry rice hull or sawdust. No lime under live hens.', 3, 0],
  ['jugs', 'Scrub the water containers', 'Brush the inside, rinse well, and dry them in the sun.', 7, 1],
  ['feeders', 'Empty and brush the feeders', 'Throw away wet, caked or mouldy feed. Fill only when dry.', 7, 2],
  ['mites', 'Check for mites and lice', 'Look around the vent of five to ten hens, and at the cage joints at night.', 7, 3],
  ['dust', 'Sweep webs and dust', 'Clean wires, fans, bulbs and the roof. Look for sharp wire and rat holes.', 30, 5],
  ['tank', 'Clean the water tank', 'Drain, scrub and rinse it. Keep it covered so birds, leaves and mosquitoes stay out.', 30, 6],
  ['layers', 'Find hens that do not lay', 'Check the cages that gave few eggs. The Care guide shows what to look for.', 30, 9],
  ['vet', 'Review vaccines with a vet', 'Ask about the Newcastle booster, and whether a droppings test for worms is needed.', 90, 12]
].map(([id, name, how, days, first]) => ({ id, name, how, days, first }));
const jobDays = (S, j) => S.cfg.careDays[j.id] || j.days;
const jobDue = (S, j) => S.care[j.id] ? shift(S.care[j.id], jobDays(S, j)) : shift(S.careStart, j.first);
/* Jobs that would be waiting on day k if nothing more is ticked before then. Daily jobs do not need a reminder. */
const careText = (S, k) => JOBS.filter(j => jobDays(S, j) > 1 && jobDue(S, j) <= k).map(j => j.name).join('. ');

/* What the phone needs to ring the reminders, including what is already done today. */
function reminders(S, today) {
  const c = S.cfg, day = dayAt(S, today), hens = hensOn(S, today), left = feedDaysLeft(S, today);
  const list = c.feedTimes.map((t, i) => ({ id: 'feed' + i, time: t, title: 'Time to feed the hens', text: `${cageGrams(S, i)} g per cage of ${c.perCage}. ${mealKg(S, today, i)} kg for all ${hens} hens.` }));
  c.waterTimes.forEach((t, i) => list.push({ id: 'water' + i, time: t, title: 'Water for the hens', text: `Bring ${c.jugL} L.` }));
  list.push({ id: 'eggs', time: c.eggTime, title: 'Collect and count the eggs',
    text: left !== null && left < 2 ? 'Feed is running low too. Buy a sack soon.' : 'Write down the count while you are there.' });
  const byDate = {};
  for (let i = 0; i < 30; i++) { const k = shift(today, i), x = careText(S, k); if (x) byDate[k] = x + '.'; }
  list.push({ id: 'care', time: c.careTime, title: 'Coop cleaning and checks', text: '', byDate });
  const done = day.feed.filter(f => f.slot >= 0).map(f => 'feed' + f.slot);
  day.water.forEach(w => { if (w.slot >= 0) done.push('water' + w.slot); });
  if (day.eggs.length) done.push('eggs');
  return { on: c.remind, list, date: today, done };
}

/* files */
function csv(S) {
  const q = v => { let s = String(v); if (/^[=+\-@]/.test(s) && isNaN(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = [['Date', 'Hens', 'Eggs', 'Cracked', 'Laying %', 'Feed kg', 'Feed times', 'Water L', 'Water times', 'Vitamins', 'Hens died', 'Note']];
  const keys = new Set(Object.keys(S.days).concat(S.flock.map(f => f.d)));
  [...keys].sort().forEach(k => {
    const d = dayAt(S, k), r = rateOn(S, k), had = hasEggs(S, k);
    rows.push([k, hensOn(S, k), had ? eggsOn(S, k) : '', had ? badOn(S, k) : '', r === null ? '' : r1(r * 100), r1(fedOn(S, k)), d.feed.map(f => f.t).join(' '),
      r1(litresOn(S, k)), d.water.map(w => w.t).join(' '), d.vit.map(v => v.name).join('; '), diedBetween(S, k, k), d.note]);
  });
  return '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n');
}
/* Rebuild a backup field by field, so a damaged or foreign file cannot break the app. Returns null if it is not a backup. */
function restore(text) {
  let o; try { o = JSON.parse(text); } catch (e) { return null; }
  if (!o || o.v !== 1 || !o.cfg || typeof o.days !== 'object' || !o.days || !Array.isArray(o.flock) || !Array.isArray(o.money)) return null;
  const S = newState(), D = /^\d{4}-\d\d-\d\d$/, T = /^\d\d:\d\d$/;
  const num = (v, f = 0) => Number.isFinite(v) ? v : f, str = v => typeof v === 'string' ? v.slice(0, 500) : '';
  const arr = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object'), tm = v => T.test(v) ? v : '00:00';
  for (const k in S.cfg) {
    const v = o.cfg[k];
    if (k === 'feedTimes' || k === 'waterTimes') { const l = (Array.isArray(v) ? v : []).filter(t => T.test(t)).slice(0, k === 'feedTimes' ? 3 : 4); if (l.length) S.cfg[k] = l; }
    else if (k === 'split' || k === 'careDays') continue;
    else if (typeof v === typeof S.cfg[k] && (typeof v !== 'number' || (Number.isFinite(v) && v >= 0))) S.cfg[k] = v;
  }
  if (!D.test(S.cfg.hatch)) S.cfg.hatch = '';
  S.cfg.eggTime = tm(S.cfg.eggTime); S.cfg.careTime = tm(S.cfg.careTime);
  JOBS.forEach(j => {
    const n = (o.cfg.careDays || {})[j.id], d = (o.care || {})[j.id];
    if (Number.isInteger(n) && n > 0 && n <= 365) S.cfg.careDays[j.id] = n;
    if (D.test(d)) S.care[j.id] = d;
  });
  if (D.test(o.careStart)) S.careStart = o.careStart;
  if (!S.cfg.perCage) S.cfg.perCage = 4;
  const n = S.cfg.feedTimes.length, sp = o.cfg.split;
  S.cfg.split = Array.isArray(sp) && sp.length === n && sp.every(x => Number.isFinite(x) && x > 0) && Math.abs(sum(sp, x => x) - 100) < 0.01 ? sp.slice() : evenSplit(n);
  // Records from the first version had one water time and a guessed 20 L container.
  if (!Array.isArray(o.cfg.waterTimes) && S.cfg.jugL === 20) S.cfg.jugL = 16;
  let id = 1;
  for (const k of Object.keys(o.days)) {
    if (!D.test(k) || !o.days[k]) continue;
    const d = o.days[k];
    S.days[k] = {
      feed: arr(d.feed).map(f => ({ id: id++, t: tm(f.t), slot: num(f.slot, -1), kg: num(f.kg) })),
      water: arr(d.water).map((w, i) => ({ id: id++, slot: num(w.slot, i), t: tm(w.t), L: num(w.L) })),
      eggs: arr(d.eggs).map(e => ({ id: id++, t: tm(e.t), n: num(e.n), bad: num(e.bad) })),
      vit: arr(d.vit).map(v => ({ id: id++, t: tm(v.t), name: str(v.name) })), note: str(d.note)
    };
  }
  S.flock = arr(o.flock).filter(f => D.test(f.d)).map(f => ({ id: id++, d: f.d, n: num(f.n), why: ['died', 'left', 'added'].includes(f.why) ? f.why : 'left' }));
  S.money = arr(o.money).filter(m => D.test(m.d) && ['feed', 'vit', 'other', 'sale'].includes(m.k))
    .map(m => ({ id: id++, d: m.d, k: m.k, amt: num(m.amt), qty: num(m.qty), kg: num(m.kg), name: str(m.name) }));
  S.nextId = id; S.ready = true; S.vitOut = D.test(o.vitOut) ? o.vitOut : '';
  S.stockAdj = Number.isFinite(o.stockAdj) ? o.stockAdj : null;
  return S;
}
