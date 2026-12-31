'use strict';
const KEY = 'cooplog', $ = s => document.querySelector(s), A = window.Android;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let S = newState(), view = 'today', day = keyOf(new Date()), lastToday = day, month = day.slice(0, 7), acts = [];
try { const t = localStorage.getItem(KEY); if (t) S = restoreOwn(t) || S; } catch (e) { /* start fresh */ }
function restoreOwn(t) { const ready = JSON.parse(t).ready, s = restore(t); if (s) s.ready = !!ready; return s; }

const today = () => keyOf(new Date());
const nowT = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
const n0 = n => Math.round(n).toLocaleString('en-US');
const kg = n => r1(n).toLocaleString('en-US') + ' kg';
const cash = (n, dec = 0) => (n < 0 ? '−' : '') + esc(S.cfg.currency) + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const pct = r => Math.round(r * 100) + '%';
const plural = (n, one, many = one + 's') => `${n0(n)} ${n === 1 ? one : many}`;
const dateText = (k, o = { weekday: 'short', month: 'short', day: 'numeric' }) => dateOf(k).toLocaleDateString('en-US', o);
const dayName = k => k === today() ? 'Today' : k === shift(today(), -1) ? 'Yesterday' : dateText(k, { weekday: 'short', month: 'short', day: 'numeric', ...(k.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) });
const span = d => d < 1 ? 'less than a day' : 'about ' + plural(Math.floor(d), 'day');

/* Every tap target registers its own function, so the markup only carries a number. */
const on = f => `data-a="${acts.push(f) - 1}"`;
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acts[b.dataset.a](b); });

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save. The phone may be out of storage.'); }
  if (A) A.setReminders(JSON.stringify(reminders(S, today())));
}
/* Change something, redraw, and offer to take it back. */
function change(f, said) {
  const before = JSON.stringify(S);
  f(); save(); draw();
  if (said) toast(said, () => { S = JSON.parse(before); save(); draw(); });
}
let tt;
function toast(text, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>Undo</button>' : ''}`;
  if (undo) t.lastChild.onclick = () => { t.classList.remove('on'); undo(); };
  t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 5000);
}
const edit = () => S.days[day] || (S.days[day] = blankDay());
const id = () => S.nextId++;
const drop = (list, x) => { const i = list.findIndex(y => y.id === x.id); if (i >= 0) list.splice(i, 1); };

/* bottom sheet form. fields: [name, label, type, value, hint, attrs] */
const field = ([name, label, type, value, hint, attrs = '']) => `<label class="f">${label}${hint ? `<small>${hint}</small>` : ''}` +
  (type === 'select' ? `<select name="${name}">${value.map(([v, t, s]) => `<option value="${v}"${s ? ' selected' : ''}>${t}</option>`).join('')}</select>`
    : type === 'area' ? `<textarea name="${name}" rows="4" maxlength="500">${esc(value)}</textarea>`
      : `<input name="${name}" type="${type}" value="${esc(value)}" ${type === 'number' ? 'inputmode="decimal" min="0" step="any"' : 'maxlength="60"'} ${attrs}>`) + '</label>';
function sheet({ title, text = '', fields = [], ok = 'Save', save: done, remove, removeText = 'Remove', live }) {
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog" novalidate><h2>${title}</h2>${text ? `<p class="soft">${text}</p>` : ''}${fields.map(field).join('')}<p class="err" role="alert"></p>
    <button class="btn" type="submit">${ok}</button>${remove ? `<button class="btn d" type="button" data-x>${removeText}</button>` : ''}<button class="btn d" style="color:var(--soft)" type="button" data-c>Cancel</button></form>`;
  const f = d.firstChild;
  const read = () => Object.fromEntries([...f.elements].filter(e => e.name).map(e => [e.name, e.type === 'number' ? (e.value === '' ? NaN : Number(e.value)) : e.value.trim()]));
  f.onsubmit = e => {
    e.preventDefault();
    const err = done(read()); // a string means "not yet, because..."
    if (typeof err === 'string') f.querySelector('.err').textContent = err; else d.close();
  };
  if (live) f.oninput = e => live(f, read(), e.target.name);
  f.querySelector('[data-c]').onclick = () => d.close();
  if (remove) f.querySelector('[data-x]').onclick = () => { d.close(); remove(); };
  d.showModal(); d.scrollTop = 0;
}
const whole = n => Number.isInteger(n) && n >= 0;

/* ---------- Today ---------- */
const stamp = slotTime => day === today() ? nowT() : slotTime; // filling in an old day uses the planned time

function eggSheet(e) {
  sheet({
    title: e ? 'Change this egg count' : 'Add eggs',
    fields: [['n', 'Eggs picked up', 'number', e ? e.n : '', '', 'class="huge" inputmode="numeric" autofocus'],
      ['bad', 'Cracked, out of those', 'number', e ? e.bad : 0, '', 'inputmode="numeric"'], ['t', 'Time', 'time', e ? e.t : stamp(S.cfg.eggTime)]],
    save(v) {
      if (!whole(v.n)) return 'Enter the number of eggs. Zero is fine.';
      const bad = v.bad || 0;
      if (!whole(bad) || bad > v.n) return 'Cracked eggs cannot be more than the eggs picked up.';
      if (!v.t) return 'Enter a time.';
      change(() => { const o = { n: v.n, bad, t: v.t }; if (e) Object.assign(edit().eggs.find(x => x.id === e.id), o); else edit().eggs.push({ id: id(), ...o }); }, `${plural(v.n, 'egg')} saved`);
    },
    remove: e && (() => change(() => drop(edit().eggs, e), 'Egg count removed'))
  });
}
function feedSheet(slot, f) {
  sheet({
    title: f ? 'Change this feeding' : 'Extra feeding',
    fields: [['kg', 'Feed given, kg', 'number', f ? f.kg : mealKg(S, day, S.cfg.split.length - 1)], ['t', 'Time', 'time', f ? f.t : stamp('12:00')]],
    save(v) {
      if (!(v.kg > 0)) return 'Enter the feed in kg.'; if (!v.t) return 'Enter a time.';
      change(() => { if (f) Object.assign(edit().feed.find(x => x.id === f.id), { kg: v.kg, t: v.t }); else edit().feed.push({ id: id(), slot, kg: v.kg, t: v.t }); }, 'Feeding saved');
    },
    remove: f && (() => change(() => drop(edit().feed, f), 'Feeding removed'))
  });
}
function waterSheet(w) {
  sheet({
    title: 'Change this water', fields: [['L', 'Litres', 'number', w.L], ['t', 'Time given', 'time', w.t]],
    save(v) {
      if (!v.t) return 'Enter a time.'; if (!(v.L > 0)) return 'Enter the litres.';
      change(() => Object.assign(edit().water.find(x => x.id === w.id), { t: v.t, L: v.L }), 'Water saved');
    },
    remove: () => change(() => drop(edit().water, w), 'Water removed')
  });
}
function vitSheet() {
  const last = S.money.filter(m => m.k === 'vit').pop();
  sheet({
    title: 'Vitamins given', fields: [['name', 'What you gave', 'text', last ? last.name : 'Vitamins'], ['t', 'Time', 'time', stamp(S.cfg.waterTimes[0])]],
    save(v) { if (!v.t) return 'Enter a time.'; change(() => edit().vit.push({ id: id(), name: v.name || 'Vitamins', t: v.t }), 'Vitamins saved'); }
  });
}
const whyText = { died: 'died', left: 'sold or removed', added: 'added' };
function flockSheet() {
  sheet({
    title: 'Hens changed', text: `${plural(hensOn(S, day), 'hen')} now. The laying rate uses the new number from this day on.`,
    fields: [['why', 'What happened', 'select', [['died', 'Died'], ['left', 'Sold or removed'], ['added', 'Added new hens']]], ['n', 'How many', 'number', 1, '', 'inputmode="numeric"']],
    save(v) {
      if (!whole(v.n) || !v.n) return 'Enter how many hens.';
      if (v.why !== 'added' && v.n > hensOn(S, day)) return `You only have ${plural(hensOn(S, day), 'hen')}.`;
      change(() => S.flock.push({ id: id(), d: day, why: v.why, n: v.why === 'added' ? v.n : -v.n }), `${plural(v.n, 'hen')} ${whyText[v.why]}`);
    }
  });
}
function noteSheet() {
  sheet({ title: 'Note', fields: [['note', 'Anything worth remembering', 'area', dayAt(S, day).note, 'Heat, noise, new feed, a sick hen, a broken cage.']], save(v) { change(() => { edit().note = v.note; }, 'Note saved'); } });
}
function stockSheet() {
  const s = stockKg(S), k = S.cfg.sackKg;
  sheet({
    title: 'Feed on hand', text: `Count what is really there. One sack is ${kg(k)}.`,
    fields: [['sacks', 'Full sacks', 'number', s === null ? '' : Math.floor(Math.max(0, s) / k)], ['loose', 'Loose feed, kg', 'number', s === null ? '' : r1(Math.max(0, s) % k)]],
    save(v) {
      const t = (v.sacks || 0) * k + (v.loose || 0);
      if (!(t >= 0) || (v.sacks || 0) < 0 || (v.loose || 0) < 0) return 'Enter the feed you have.';
      change(() => setStock(S, t), 'Feed on hand updated');
    }
  });
}

const jug = (full, extra) => `<svg viewBox="0 0 64 92" aria-hidden="true"><path d="M25 2h14v11c0 4 17 7 17 19v50q0 8-8 8H16q-8 0-8-8V32c0-12 17-15 17-19z" fill="${full ? '#1a62a3' : '#dbe9f5'}" stroke="#1a62a3" stroke-width="2.5"${full || extra ? '' : ' stroke-dasharray="5 4"'}/>${full ? '<path d="M9 48h46M9 64h46" stroke="#dbe9f5" stroke-width="2.5" opacity=".55"/><path d="M20 38v40" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"/>' : ''}</svg>`;
function trays(eggs, hens) {
  const cells = Math.max(hens, eggs);
  if (cells > 420 || !cells) return '';
  let h = '';
  for (let t = 0; t < Math.ceil(cells / 30); t++) {
    h += '<div class="tray">';
    for (let i = t * 30; i < t * 30 + 30; i++) h += `<i class="${i < eggs ? 'on' : i >= cells ? 'no' : ''}"></i>`;
    h += '</div>';
  }
  return `<div class="trays" aria-hidden="true">${h}</div>`;
}
function warnings() {
  if (day !== today()) return '';
  const w = [], d = diedBetween(S, shift(day, -2), day), fall = layingDrop(S, day);
  if (d >= 3) w.push([`${plural(d, 'hen')} died in three days`, 'Keep sick hens apart from the rest, wash your hands and boots after the coop, and report it to a vet or your local agriculture office today.']);
  if (fall) w.push([`Laying fell from ${pct(fall.from)} to ${pct(fall.to)}`, 'Check that every cage gets water first. Then look at feed, heat, and any hen that looks unwell.', 1]);
  const low = avgRate(S, shift(day, -1), 7), age = ageWeeks(S, day);
  if (!fall && low.days >= 3 && low.rate < .8 && (age === null || (age >= 24 && age <= 72))) w.push([`Laying is at ${pct(low.rate)} this week`, 'Check light, water and heat first. The full list is in Care.', 1]);
  if (S.vitOut) w.push(['Vitamins have run out', `Marked empty ${dayName(S.vitOut).replace('Today', 'today').replace('Yesterday', 'yesterday')}. Record the purchase in Money when you buy more.`]);
  return w.map(([a, b, link]) => `<section class="warn"><h2>${a}</h2><p>${b}</p>${link ? `<button class="btn o" style="margin-top:12px;background:#fff" ${on(() => go('care'))}>Open the checklist</button>` : ''}</section>`).join('');
}
function vToday() {
  const d = dayAt(S, day), hens = hensOn(S, day), eggs = eggsOn(S, day), rate = rateOn(S, day), bad = badOn(S, day), c = S.cfg;
  const isT = day === today(), avg = avgRate(S, shift(day, -1), 7), age = ageWeeks(S, day);
  const stock = stockKg(S), left = feedDaysLeft(S, day), v = vitamins(S);
  const meals = c.feedTimes.map((t, i) => {
    const f = d.feed.find(x => x.slot === i), m = mealKg(S, day, i);
    return `<div class="row"><span><b>${clock(t)} feeding</b><small>${f ? `${kg(f.kg)} at ${clock(f.t)}` : `${n0(cageGrams(S, i))} g per cage of ${c.perCage}<br>${kg(m)} for all hens`}</small></span>` + (f
      ? `<button class="tick done" ${on(() => feedSheet(i, f))}>Fed, edit</button>`
      : `<button class="tick" ${on(() => change(() => edit().feed.push({ id: id(), slot: i, kg: m, t: stamp(t) }), 'Feeding saved'))}>Mark fed</button>`) + '</div>';
  }).join('') + d.feed.filter(f => f.slot < 0 || f.slot >= c.feedTimes.length).map(f =>
    `<div class="row"><span><b>Extra feeding</b><small>${kg(f.kg)} at ${clock(f.t)}</small></span><button class="tick done" ${on(() => feedSheet(f.slot, f))}>Fed, edit</button></div>`).join('');
  const fill = (slot, t) => () => change(() => edit().water.push({ id: id(), slot, t: stamp(t), L: c.jugL }), 'Water saved');
  const jugBtn = (w, f, name) => `<button class="jug" ${on(f)} aria-label="${name}, ${w ? `${w.L} litres given at ${clock(w.t)}. Change` : 'not given yet. Mark as given'}">${jug(w)}${name}<small>${w ? `${w.L} L at ${clock(w.t)}` : `Tap, ${c.jugL} L`}</small></button>`;
  const jugs = c.waterTimes.map((t, i) => { const w = d.water.find(x => x.slot === i); return jugBtn(w, w ? () => waterSheet(w) : fill(i, t), clock(t)); }).join('') +
    d.water.filter(w => w.slot < 0 || w.slot >= c.waterTimes.length).map(w => jugBtn(w, () => waterSheet(w), 'Extra')).join('');
  const lines = d.vit.map(x => [`${esc(x.name)}`, `Given ${clock(x.t)}`, () => change(() => drop(edit().vit, x), 'Removed')])
    .concat(S.flock.filter(f => f.d === day).map(f => [`${plural(Math.abs(f.n), 'hen')} ${whyText[f.why]}`, '', () => change(() => drop(S.flock, f), 'Removed')]));
  return `<div class="top"><button aria-label="Day before" ${on(() => { day = shift(day, -1); draw(); })}>${arrow('l')}</button><h1>${dayName(day)}</h1>
    <button aria-label="Day after" ${isT ? 'disabled' : ''} ${on(() => { day = shift(day, 1); draw(); })}>${arrow('r')}</button></div>
  <section class="hero">
    ${rate === null ? `<h2>No eggs counted ${isT ? 'yet' : 'this day'}</h2><p>${plural(hens, 'hen')}${age === null ? '' : `, ${age} weeks old`}${avg.rate === null ? '' : `. Last 7 days: ${pct(avg.rate)} laying`}</p>`
      : `<div class="big num"><b>${pct(rate)}</b><span>laying rate<br>${plural(eggs, 'egg')} from ${plural(hens, 'hen')}</span></div>`}
    ${trays(eggs, hens)}
    ${rate === null ? '' : `<p>${eggs >= 30 ? `${plural(Math.floor(eggs / 30), 'tray')}${eggs % 30 ? ` and ${plural(eggs % 30, 'egg')}` : ''}. ` : ''}${bad ? `${n0(bad)} cracked. ` : ''}${avg.rate === null ? '' : `7 days before: ${pct(avg.rate)}.`}</p>`}
    ${d.eggs.length ? `<div class="log">${d.eggs.map(e => `<button ${on(() => eggSheet(e))}>${clock(e.t)}: ${plural(e.n, 'egg')}</button>`).join('')}</div>` : ''}
    <button class="btn" ${on(() => eggSheet())}>Add eggs</button>
  </section>${warnings()}
  <section><h2>Feeding</h2>${meals}<button class="btn o" style="margin-top:14px" ${on(() => feedSheet(-1))}>Add an extra feeding</button></section>
  <section><h2>Water</h2><div class="jugs">${jugs}</div>
    <p>${n0(litresOn(S, day))} L given of ${n0(c.jugL * c.waterTimes.length)} L planned. ${plural(hens, 'hen')} can drink about ${n0(hens * WATER_MILD)} L on a mild day and ${n0(hens * WATER_HOT)} L when it reaches 32 °C.</p>
    <button class="btn o" style="margin-top:14px" ${on(fill(-1, '12:00'))}>Add extra water, ${c.jugL} L</button></section>
  ${isT ? `<section><h2>Supplies</h2>
    <button class="row" ${on(stockSheet)}><span><b>Feed</b><small>${stock === null ? 'Tap to enter how much you have' : stock <= 0 ? 'Empty by the records. Tap to correct it, or record a purchase in Money' : `${kg(stock)} left, enough for ${span(left)}`}</small>
      ${stock === null ? '' : `<span class="gauge" style="display:block"><i style="width:${Math.min(100, Math.max(0, stock / Math.max(c.sackKg * 2, stock) * 100))}%"></i></span>`}</span></button>
    <div class="row"><span><b>Vitamins</b><small>${S.vitOut ? 'Run out' : v.last ? `Last bought ${dateText(v.last)}${v.lasted ? `. The one before lasted ${plural(v.lasted, 'day')}` : ''}` : 'No purchase recorded yet'}</small></span>
      ${S.vitOut ? `<button class="tick" ${on(() => buySheet('vit'))}>Bought</button>` : `<button class="tick done" ${on(() => change(() => { S.vitOut = day; }, 'Marked as run out'))}>Ran out</button>`}</div></section>` : ''}
  ${isT ? careToday() : ''}
  <section><h2>Also ${isT ? 'today' : 'this day'}</h2>
    ${lines.map(([a, b, f]) => `<div class="row"><span><b>${a}</b>${b ? `<small>${b}</small>` : ''}</span><button class="soft" ${on(f)}>Remove</button></div>`).join('')}
    ${d.note ? `<button class="row" ${on(noteSheet)}><span>${esc(d.note)}</span></button>` : ''}
    <div class="pair"><button class="btn o" ${on(vitSheet)}>Gave vitamins</button><button class="btn o" ${on(flockSheet)}>Hens changed</button></div>
    ${d.note ? '' : `<button class="btn o" style="margin-top:10px" ${on(noteSheet)}>Write a note</button>`}</section>`;
}
function careToday() {
  const t = today(), l = JOBS.filter(j => jobDue(S, j) <= t || S.care[j.id] === t);
  return l.length ? `<section><h2>Cleaning and checks</h2>${l.map(jobRow).join('')}</section>` : '';
}
const arrow = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;

/* ---------- Care ---------- */
const dueText = (S, j) => { const n = daysBetween(jobDue(S, j), today()); return n > 0 && jobDays(S, j) > 1 && S.care[j.id] ? `Late by ${plural(n, 'day')}` : n >= 0 ? 'Due today' : n === -1 ? 'Due tomorrow' : `Due ${dateText(jobDue(S, j))}`; };
const every = n => n === 1 ? 'Every day' : `Every ${n} days`;
function jobSheet(j) {
  sheet({
    title: j.name, text: `${j.how}${S.care[j.id] ? ` Last done ${dayName(S.care[j.id]).replace('Today', 'today').replace('Yesterday', 'yesterday')}.` : ''}`,
    fields: [['n', 'Repeat every how many days', 'number', jobDays(S, j), '', 'inputmode="numeric"']],
    save(v) { if (!whole(v.n) || !v.n || v.n > 365) return 'Enter 1 to 365 days.'; change(() => { S.cfg.careDays[j.id] = v.n; }, 'Schedule saved'); }
  });
}
function jobRow(j) {
  const t = today(), did = S.care[j.id] === t;
  return `<div class="row"><button style="flex:1;min-width:0" ${on(() => jobSheet(j))}><b>${j.name}</b><small>${j.how}<br>${every(jobDays(S, j))}. ${did ? 'Done today' : dueText(S, j)}</small></button>${did ? '<span class="tick done" style="padding:12px 0">Done</span>'
    : `<button class="tick" ${on(() => change(() => { S.care[j.id] = t; }, `${j.name}: done`))}>Mark done</button>`}</div>`;
}
let openTip = -1;
function vCare() {
  const t = today(), a = avgRate(S, shift(t, -1), 7), hens = hensOn(S, t), age = ageWeeks(S, t), goal = Math.ceil(hens * .9);
  const sorted = JOBS.slice().sort((x, y) => jobDue(S, x) < jobDue(S, y) ? -1 : jobDue(S, x) > jobDue(S, y) ? 1 : 0);
  const ageLine = age === null ? 'Add the hatch date in Setup to see what is normal for their age.' : age < 18 ? `They are ${age} weeks old, so most have not started laying.` : age < 24 ? `They are ${age} weeks old, so the rate should still be climbing.`
    : age <= 45 ? `They are ${age} weeks old, the best laying age.` : age <= 72 ? `They are ${age} weeks old. The rate slowly falls at this age, to about 80% by week 72.` : `They are ${age} weeks old. Under 80% is normal at this age.`;
  return `<div class="plain"><h1>Care</h1></div>
  <section class="hero">${a.rate === null ? `<h2>90% is ${plural(goal, 'egg')} a day</h2>` : `<div class="big num"><b>${pct(a.rate)}</b><span>last 7 days<br>90% is ${plural(goal, 'egg')} a day</span></div>`}<p style="margin-top:12px">${ageLine}</p></section>
  <section><h2>Cleaning and checks</h2><p class="soft">Tap a job to change how often it repeats.</p>${sorted.map(jobRow).join('')}</section>
  <section><h2>When laying is below 80%</h2><p class="soft">Go down the list in order. Light, water and heat come first.</p>${GUIDE.map(([h, l], i) => `<details data-i="${i}"${i === openTip ? ' open' : ''}><summary>${h}</summary><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></details>`).join('')}</section>`;
}

/* ---------- History ---------- */
function chart() {
  const W = 350, H = 190, L = 34, B = 164, T = 10, n = 30, end = today(), step = (W - L) / n, y = r => B - Math.min(1, r) * (B - T);
  let g = [0, .25, .5, .75, 1].map(r => `<path d="M${L} ${y(r)}H${W}" stroke="#c6d0ce" stroke-width="1"/><text x="${L - 6}" y="${y(r) + 4}" text-anchor="end">${r * 100}%</text>`).join('');
  for (let i = 0; i < n; i++) {
    const k = shift(end, i - n + 1), r = rateOn(S, k), x = L + i * step;
    if (r !== null) g += `<rect x="${(x + 1).toFixed(1)}" y="${Math.min(y(r), B - 1.5).toFixed(1)}" width="${(step - 2).toFixed(1)}" height="${Math.max(1.5, B - y(r)).toFixed(1)}" fill="${i === n - 1 ? '#c08a63' : '#7d3219'}"/>`;
    if (i % 7 === 1 && i < 28) g += `<text x="${(x + step / 2).toFixed(1)}" y="${B + 18}" text-anchor="middle">${dateText(k, { month: 'short', day: 'numeric' })}</text>`;
  }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Laying rate for each of the last 30 days">${g}</svg>`;
}
let shown = 30;
function vHistory() {
  const t = today(), y = shift(t, -1), w = avgRate(S, y, 7), m = avgRate(S, y, 30), dead = diedBetween(S, shift(t, -29), t);
  const keys = [...new Set(Object.keys(S.days).filter(k => { const d = S.days[k]; return d.feed.length || d.water.length || d.eggs.length || d.vit.length || d.note; }).concat(S.flock.map(f => f.d)))].sort().reverse();
  const p = a => a.rate === null ? 'None' : pct(a.rate);
  return `<div class="plain"><h1>History</h1></div>
  <section><div class="stats num"><div><b>${p(w)}</b><span>laying, last 7 days</span></div><div><b>${p(m)}</b><span>laying, last 30 days</span></div><div><b>${n0(dead)}</b><span>hens died, last 30 days</span></div></div></section>
  <section><h2>Laying rate, last 30 days</h2>${chart()}<p class="soft">Eggs divided by hens. The lighter bar is today, which may not be finished. A gap means no count was saved.</p></section>
  <section><h2>Daily records</h2>${keys.length ? keys.slice(0, shown).map(k => {
    const d = dayAt(S, k), r = rateOn(S, k), gone = diedBetween(S, k, k);
    return `<button class="row" ${on(() => { day = k; go('today'); })}><span><b>${dayName(k)}</b><small>${[fedOn(S, k) ? kg(fedOn(S, k)) + ' feed' : 'No feeding saved', litresOn(S, k) ? n0(litresOn(S, k)) + ' L water' : 'no water saved', gone ? `${gone} died` : ''].filter(Boolean).join(', ')}${d.note ? '<br>' + esc(d.note.slice(0, 80)) : ''}</small></span><b class="r">${r === null ? '' : `${plural(eggsOn(S, k), 'egg')}<small>${pct(r)}</small>`}</b></button>`;
  }).join('') + (keys.length > shown ? `<button class="btn o" style="margin-top:14px" ${on(() => { shown += 60; draw(); })}>Show older days</button>` : '') : '<p class="soft" style="margin-top:8px">Your days will be listed here once you save a feeding, water or eggs.</p>'}</section>`;
}

/* ---------- Money ---------- */
function buySheet(k) {
  const T = { feed: 'Bought feed', vit: 'Bought vitamins', other: 'Other expense' }[k], c = S.cfg, last = S.money.filter(m => m.k === 'vit').pop();
  const when = ['d', 'Date', 'date', today(), '', `max="${today()}"`];
  sheet({
    title: T,
    fields: k === 'feed' ? [['qty', `Sacks of ${kg(c.sackKg)}`, 'number', 1], ['price', `Price per sack, ${esc(c.currency)}`, 'number', c.sackPrice], when]
      : [['name', 'What you bought', 'text', k === 'vit' ? (last ? last.name : 'Vitamins') : ''], ['amt', `Cost, ${esc(c.currency)}`, 'number', k === 'vit' && last ? last.amt : ''], when],
    save(v) {
      if (!v.d || v.d > today()) return 'Choose a date up to today.';
      if (k === 'feed') {
        if (!(v.qty > 0)) return 'Enter how many sacks.'; if (!(v.price >= 0)) return 'Enter the price per sack.';
        change(() => { buyFeed(S, { id: id(), d: v.d, k, amt: v.qty * v.price, qty: v.qty, kg: v.qty * c.sackKg, name: '' }); S.cfg.sackPrice = v.price; }, 'Feed purchase saved');
      } else {
        if (!(v.amt >= 0)) return 'Enter the cost.'; if (!v.name) return 'Enter what you bought.';
        change(() => { S.money.push({ id: id(), d: v.d, k, amt: v.amt, qty: 0, kg: 0, name: v.name }); if (k === 'vit' && v.d >= S.vitOut) S.vitOut = ''; }, 'Purchase saved');
      }
    }
  });
}
function saleSheet() {
  const c = S.cfg, have = eggsOnHand(S, today());
  let own = false; // stop filling in the total once the user types one
  sheet({
    title: 'Eggs sold or used', text: `${plural(have, 'egg')} on hand. For eggs you ate or gave away, set the total to 0.`,
    fields: [['tr', 'Trays of 30', 'number', '', '', 'inputmode="numeric"'], ['n', 'Loose eggs', 'number', '', '', 'inputmode="numeric"'], ['amt', `Total received, ${esc(c.currency)}`, 'number', '', c.trayPrice ? `Filled in at ${cash(c.trayPrice)} a tray. Change it if you sold for less or more.` : ''], ['d', 'Date', 'date', today(), '', `max="${today()}"`]],
    live(f, v, name) { if (name === 'amt') own = true; else if (!own && c.trayPrice && name !== 'd') f.elements.amt.value = Math.round(((v.tr || 0) + (v.n || 0) / 30) * c.trayPrice * 100) / 100; },
    save(v) {
      const tr = v.tr || 0, n = v.n || 0, qty = tr * 30 + n;
      if (!whole(tr) || !whole(n) || !qty) return 'Enter the trays or loose eggs.';
      if (!(v.amt >= 0)) return 'Enter the total received, or 0.'; if (!v.d || v.d > today()) return 'Choose a date up to today.';
      change(() => { S.money.push({ id: id(), d: v.d, k: 'sale', amt: v.amt, qty, kg: 0, name: '' }); if (!c.trayPrice && v.amt > 0) c.trayPrice = Math.round(v.amt / qty * 30 * 100) / 100; }, `${plural(qty, 'egg')} saved`);
    }
  });
}
function vMoney() {
  const t = today(), M = monthMoney(S, month), now = month === t.slice(0, 7), f = feedCost(S, t, 7), b = breakEven(S, t);
  const step = n => { const d = dateOf(month + '-01'); d.setMonth(d.getMonth() + n); month = keyOf(d).slice(0, 7); draw(); };
  const label = m => m.k === 'feed' ? `Feed, ${m.qty} ${m.qty === 1 ? 'sack' : 'sacks'}` : m.k === 'sale' ? `${plural(m.qty, 'egg')} ${m.amt ? 'sold' : 'used at home'}` : esc(m.name);
  return `<div class="top"><button aria-label="Month before" ${on(() => step(-1))}>${arrow('l')}</button><h1>${dateText(month + '-01', { month: 'long', year: 'numeric' })}</h1><button aria-label="Month after" ${now ? 'disabled' : ''} ${on(() => step(1))}>${arrow('r')}</button></div>
  <section class="hero"><p>${M.left < 0 ? 'Spent more than earned' : 'Earned after costs'}</p><div class="big num"><b style="font-size:58px">${cash(Math.abs(M.left))}</b></div><p style="margin-top:12px">${cash(M.sold)} from eggs, ${cash(M.spent)} spent</p>
    <button class="btn" ${on(saleSheet)}>Sold eggs</button></section>
  <section><h2>Add a cost</h2><button class="btn o" style="margin-top:12px" ${on(() => buySheet('feed'))}>Bought feed</button><div class="pair" style="margin-top:10px"><button class="btn o" ${on(() => buySheet('vit'))}>Vitamins</button><button class="btn o" ${on(() => buySheet('other'))}>Other</button></div></section>
  <section><h2>Feed against eggs</h2><div class="row"><span>Feed for one day<small>${kg(dailyKg(S, t))} at ${cash(S.cfg.sackPrice)} a sack</small></span><b class="r">${cash(b.cost)}</b></div>
    <div class="row"><span>Eggs needed to pay for it<small>${b.eggs === null ? 'Enter your price per tray in Setup' : `At ${cash(S.cfg.trayPrice)} a tray. That is ${pct(b.rate)} laying`}</small></span><b class="r">${b.eggs === null ? '' : n0(b.eggs)}</b></div>
    <div class="row"><span>Feed cost per egg<small>${f ? `From ${plural(f.days, 'recorded day')} in the last 7` : 'Needs a finished day with feed and eggs saved'}</small></span><b class="r">${f ? cash(f.perEgg, 2) : ''}</b></div>
    <div class="row"><span>Feed per dozen eggs<small>Lower is better</small></span><b class="r">${f ? kg(f.kgDozen) : ''}</b></div>
    <div class="row"><span>Eggs on hand</span><b class="r">${n0(eggsOnHand(S, t))}</b></div></section>
  <section><h2>${now ? 'This month' : 'That month'}</h2>${M.list.length ? M.list.slice().sort((a, c) => a.d < c.d ? 1 : a.d > c.d ? -1 : c.id - a.id).map(m => `<button class="row" ${on(() => sheet({
    title: label(m), text: `${dateText(m.d)}, ${cash(m.amt)}`, ok: 'Keep', save() { }, remove: () => change(() => drop(S.money, m), 'Entry removed')
  }))}><span>${label(m)}<small>${dateText(m.d)}</small></span><b class="r">${m.k === 'sale' ? '+' : '−'}${cash(m.amt)}</b></button>`).join('') : '<p class="soft" style="margin-top:8px">Nothing saved for this month.</p>'}</section>`;
}

/* ---------- Setup ---------- */
const setupFields = first => {
  const c = S.cfg, t = today();
  return [
    ['hens', 'Hens now', 'number', hensOn(S, t), first ? '' : 'Only to correct a mistake. If hens died, were sold or added, use Today, Hens changed.', 'inputmode="numeric"'],
    ['hatch', 'Hatch date, if you know it', 'date', c.hatch, 'Shows their age. Most hens start laying at 18 to 20 weeks.', `max="${t}"`],
    ['perCage', 'Hens in one cage', 'number', c.perCage, '', 'inputmode="numeric"'],
    ['gram', 'Feed per hen per day, grams', 'number', c.gram, 'Laying hens usually eat 100 to 150 g.'],
    ['f0', 'First feeding', 'time', c.feedTimes[0]], ['s0', 'First feeding, % of the day', 'number', c.split[0]],
    ['f1', 'Second feeding', 'time', c.feedTimes[1] || '', 'Leave empty if you feed once a day.'], ['s1', 'Second feeding, % of the day', 'number', c.split[1] || ''],
    ['f2', 'Third feeding', 'time', c.feedTimes[2] || '', 'Leave empty if you feed twice.'], ['s2', 'Third feeding, % of the day', 'number', c.split[2] || ''],
    ['sackKg', 'One sack of feed, kg', 'number', c.sackKg], ['sackPrice', `Price per sack, ${esc(c.currency)}`, 'number', c.sackPrice],
    ['jugL', 'Water each time, litres', 'number', c.jugL], ['w0', 'First water', 'time', c.waterTimes[0]],
    ...['Second', 'Third', 'Fourth'].map((n, i) => ['w' + (i + 1), n + ' water', 'time', c.waterTimes[i + 1] || '', i ? '' : 'Leave the ones you do not use empty.']),
    ['eggTime', 'Egg collecting time', 'time', c.eggTime], ['careTime', 'Cleaning reminder', 'time', c.careTime], ['trayPrice', `You sell a tray of 30 for, ${esc(c.currency)}`, 'number', c.trayPrice || '', 'Leave empty if you do not sell yet.'],
    ['currency', 'Currency sign', 'text', c.currency, '', 'maxlength="4"']
  ];
};
function applySetup(v) {
  const c = S.cfg;
  if (!whole(v.hens) || !v.hens) return 'Enter how many hens you have.';
  if (!whole(v.perCage) || !v.perCage) return 'Enter how many hens are in one cage.';
  const meals = [0, 1, 2].filter(i => v['f' + i]).map(i => [v['f' + i], v['s' + i]]).sort((a, b) => a[0] < b[0] ? -1 : 1);
  const water = [0, 1, 2, 3].map(i => v['w' + i]).filter(Boolean).sort();
  if (!meals.length) return 'Enter a feeding time.';
  if (meals.some(m => !(m[1] > 0)) || Math.abs(sum(meals, m => m[1]) - 100) > 0.01) return 'The feeding percentages must add up to 100.';
  if (new Set(meals.map(m => m[0])).size < meals.length || new Set(water).size < water.length) return 'Two feedings or two waters have the same time.';
  if (!water.length || !v.eggTime || !v.careTime) return 'Enter the water, egg and cleaning times.';
  if (!(v.gram > 0) || !(v.sackKg > 0) || !(v.sackPrice >= 0)) return 'Check the feed amount, sack size and price.';
  if (!(v.jugL > 0)) return 'Enter the litres you give each time.';
  if (v.hatch && v.hatch > today()) return 'The hatch date cannot be in the future.';
  if (v.trayPrice < 0) return 'Check the tray price.';
  c.hens += v.hens - hensOn(S, today());
  Object.assign(c, { hatch: v.hatch, gram: v.gram, sackKg: v.sackKg, sackPrice: v.sackPrice, perCage: v.perCage, jugL: v.jugL, waterTimes: water, eggTime: v.eggTime, careTime: v.careTime, trayPrice: v.trayPrice || 0, currency: v.currency || '₱',
    feedTimes: meals.map(m => m[0]), split: meals.map(m => m[1]) });
}
const saveSetup = f => {
  const v = Object.fromEntries([...f.elements].filter(e => e.name).map(e => [e.name, e.type === 'number' ? (e.value === '' ? NaN : Number(e.value)) : e.value.trim()]));
  const err = applySetup(v);
  if (err) { f.querySelector('.err').textContent = err; return false; }
  return true;
};
function vSetup(first) {
  const c = S.cfg;
  const form = `<form ${on(() => { })} novalidate>${setupFields(first).map(field).join('')}<p class="err" role="alert"></p><button class="btn" type="button" ${on(b => {
    if (!saveSetup(b.form)) return;
    S.ready = true; save(); if (first) go('today'); else draw(); toast(first ? 'All set' : 'Setup saved');
  })}>${first ? 'Start using Coop Log' : 'Save setup'}</button></form>`;
  if (first) return `<div class="plain"><h1>Coop Log</h1><p>Check these numbers, then start. You can change them later in Setup.</p></div><section>${form}</section>`;
  return `<div class="plain"><h1>Setup</h1></div>
  <section><div class="row"><span><b>Reminders</b><small>Rings at your feeding, water, egg and cleaning times. It stays quiet if you already saved that job.</small></span><button class="tog" role="switch" aria-checked="${c.remind}" aria-label="Reminders" ${on(() => {
    if (c.remind) change(() => { c.remind = false; }); else if (A) A.askNotify(); else toast('Reminders work in the installed app.');
  })}></button></div>${c.remind && A ? `<button class="btn o" style="margin-top:14px" ${on(() => A.testReminder())}>Send a test reminder</button><button class="btn o" style="margin-top:10px" ${on(() => A.battery())}>Reminders late? Turn off battery saving</button>` : ''}</section>
  <section><h2>Your coop</h2>${form}</section>
  <section><h2>Your records</h2><p class="soft">Everything stays on this phone. Save a backup now and then, and keep it in Google Drive or send it to yourself.</p>
    <button class="btn o" style="margin-top:14px" ${on(() => out(`coop-log-backup-${today()}.json`, 'application/json', JSON.stringify(S)))}>Save a backup</button>
    <button class="btn o" style="margin-top:10px" ${on(() => A ? A.openFile() : toast('Restoring works in the installed app.'))}>Restore a backup</button>
    <button class="btn o" style="margin-top:10px" ${on(() => out(`coop-log-${today()}.csv`, 'text/csv', csv(S)))}>Export daily records for Excel or Sheets</button></section>`;
}
function out(name, type, text) {
  if (A) return A.saveFile(name, type, text);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
}

/* ---------- shell ---------- */
function draw() {
  acts = [];
  const views = { today: vToday, care: vCare, history: vHistory, money: vMoney, setup: () => vSetup(false) };
  $('#nav').hidden = !S.ready; $('#nav').style.display = S.ready ? '' : 'none';
  $('#app').innerHTML = S.ready ? views[view]() : vSetup(true);
  $('#nav').innerHTML = Object.keys(views).map(v => `<button ${v === view ? 'aria-current="page"' : ''} ${on(() => { if (v === 'today') day = today(); if (v === 'money') month = today().slice(0, 7); go(v); })}>${v[0].toUpperCase() + v.slice(1)}</button>`).join('');
}
function go(v) { view = v; draw(); scrollTo(0, 0); }

document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.i) { if (d.open) openTip = Number(d.dataset.i); else if (openTip === Number(d.dataset.i)) openTip = -1; } }, true);

/* called by the phone */
window.onNotify = ok => { if (ok) change(() => { S.cfg.remind = true; }); else toast('Allow notifications for Coop Log in your phone settings.'); };
window.onSaved = ok => toast(ok ? 'File saved' : 'The file could not be saved.');
window.onFile = text => {
  const n = restore(text);
  if (!n) return toast('That file is not a Coop Log backup.');
  sheet({ title: 'Replace everything with this backup?', text: `It has ${plural(Object.keys(n.days).length, 'day')} of records. What is on this phone now will be replaced.`, ok: 'Replace', save() { change(() => { S = n; }, 'Backup restored'); } });
};
window.onShow = () => { const t = today(); if (t !== lastToday) { if (day === lastToday) day = t; lastToday = t; } if (!$('#dlg').open && view !== 'setup' && S.ready) draw(); if (S.ready) save(); };
window.handleBack = () => { if ($('#dlg').open) { $('#dlg').close(); return true; } if (S.ready && (view !== 'today' || day !== today())) { day = today(); go('today'); return true; } return false; };
draw();
if (S.ready) save();
