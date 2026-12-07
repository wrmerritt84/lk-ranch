// LK Ranch: screens, taps and the main loop.
const $ = sel => document.querySelector(sel);
let tab = 'ranch';
let sheet = null;           // { type, arg } of the open bottom sheet
let adoptChoices = [];
const lastPop = {};

function fmt(n) {
  n = Math.floor(n);
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k';
  return n.toLocaleString();
}
function setHTML(el, html) { if (el && el._html !== html) { el.innerHTML = html; el._html = html; } }
function coin(n) { return `<span class="coinv">🪙 ${fmt(n)}</span>`; }
function costBtn(act, arg, label, cost) {
  return `<button class="btn buy" data-act="${act}" data-arg="${arg}" data-cost="${cost}">${label} ${coin(cost)}</button>`;
}

// ---------- kitty faces ----------
function kittySVG(k, size = 44, sleepy = false) {
  const c = KITTY_COLORS[k.color] || KITTY_COLORS[0];
  const line = '#5b4636';
  const eyes = sleepy
    ? `<path d="M30 52 q6 5 12 0 M58 52 q6 5 12 0" stroke="${line}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="36" cy="52" rx="5" ry="6.5" fill="#2d2420"/><ellipse cx="64" cy="52" rx="5" ry="6.5" fill="#2d2420"/>
       <circle cx="38" cy="49.5" r="1.8" fill="#fff"/><circle cx="66" cy="49.5" r="1.8" fill="#fff"/>`;
  const patch = c.patch ? `<path d="M22 40 q10 -16 26 -10 q-6 14 -24 18 z" fill="${c.patch}"/><path d="M66 70 q12 -4 16 -14 q4 10 -4 18 z" fill="${c.ear}"/>` : '';
  const stripes = c.stripes ? `<path d="M44 24 l3 10 M52 22 l0 11 M60 24 l-3 10" stroke="${c.stripes}" stroke-width="3.5" stroke-linecap="round"/>` : '';
  return `<svg class="kitty" width="${size}" height="${size}" viewBox="0 0 100 100">
    <path d="M14 46 L18 8 L44 26 Z" fill="${c.fur}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M86 46 L82 8 L56 26 Z" fill="${c.fur}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M21 36 L23 17 L36 27 Z" fill="#f7b6c2"/><path d="M79 36 L77 17 L64 27 Z" fill="#f7b6c2"/>
    <ellipse cx="50" cy="56" rx="38" ry="33" fill="${c.fur}" stroke="${line}" stroke-width="2.5"/>
    ${patch}${stripes}${eyes}
    <ellipse cx="26" cy="64" rx="6" ry="3.5" fill="#f7b6c2" opacity=".7"/><ellipse cx="74" cy="64" rx="6" ry="3.5" fill="#f7b6c2" opacity=".7"/>
    <path d="M46 61 L54 61 L50 66 Z" fill="#f08aa0"/>
    <path d="M50 66 q-4 6 -9 3 M50 66 q4 6 9 3" stroke="${line}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M14 60 L30 62 M14 68 L30 66 M86 60 L70 62 M86 68 L70 66" stroke="${line}" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`;
}

// ---------- sound ----------
let actx = null;
function beep(freqs, dur = 0.08, type = 'sine', vol = 0.08) {
  if (!S.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    let t = actx.currentTime;
    for (const f of freqs) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
      t += dur * 0.8;
    }
  } catch (e) { /* no audio: fine */ }
}
const SOUNDS = {
  coin: () => beep([988, 1319], 0.07, 'square', 0.04),
  buy: () => beep([523, 659, 784], 0.09, 'triangle'),
  build: () => beep([523, 659, 784, 1047], 0.1, 'triangle'),
  meow: () => beep([700, 900, 650], 0.09, 'sine', 0.06),
  woof: () => beep([220, 180], 0.07, 'square', 0.04),
  pop: () => beep([660], 0.05, 'sine', 0.05),
  howl: () => beep([400, 500, 600, 520], 0.18, 'sine', 0.05),
  brush: () => beep([1200, 1400, 1250, 1450], 0.05, 'triangle', 0.035),
  munch: () => beep([300, 260, 310], 0.06, 'square', 0.03),
};

// ---------- top bar, goal, banner ----------
function renderTop() {
  setHTML($('#top'), `
    <div class="stat big">🪙 <b>${fmt(S.coins)}</b></div>
    <div class="stat" data-act="tab" data-arg="kitties">😺 ${S.kitties.length}/${kittyCap()}</div>
    <div class="stat" data-act="tab" data-arg="market">📦 ${fmt(ITEM_ORDER.reduce((a, i) => a + have(i), 0))}</div>
    <button class="icon-btn" data-act="settings">⚙️</button>`);
  const g = GOALS[S.goal];
  if (!g) setHTML($('#goal'), `<div class="goal">🏆 You built the best kitty ranch ever!</div>`);
  else if (g.done(S)) setHTML($('#goal'), `<button class="goal ready" data-act="claim">⭐ ${g.text} <b>Tap for +${fmt(g.reward)} 🪙</b></button>`);
  else setHTML($('#goal'), `<div class="goal">⭐ <span>Goal: ${g.text}</span> <small>+${fmt(g.reward)} 🪙</small></div>`);
  const ban = $('#raidBanner');
  if (S.raid && tab !== 'guard') setHTML(ban, `<button class="raid-banner" data-act="tab" data-arg="guard">🐺 Coyotes are coming! Tap to help the dogs!</button>`);
  else setHTML(ban, '');
}

// ---------- ranch ----------
function animalRow(icon, n, max = 14) {
  let s = '';
  for (let i = 0; i < Math.min(n, max); i++) s += `<span class="ani" style="animation-delay:${(i * 0.37) % 2}s">${icon}</span>`;
  if (n > max) s += `<span class="more">+${n - max}</span>`;
  return s;
}
function workerBadge(bid) {
  const b = S.b[bid];
  if (!B[bid].worker) return '';
  const k = b.worker && kittyById(b.worker);
  return k ? `<span class="worker">${kittySVG(k, 30)}</span>` : `<span class="worker need">😿 needs a kitty</span>`;
}
function happyText(bid) {
  const ps = S.b[bid].pets || [];
  return `❤️ ${ps.filter(p => heartsOf(p) === 3).length} of ${ps.length} super happy`;
}
function cardBody(bid) {
  const d = B[bid], b = S.b[bid];
  if (d.kind === 'house') return S.kitties.slice(0, 6).map(k => kittySVG(k, 26, !k.job)).join('') +
    `<span class="sub">${S.kitties.length} of ${cap('house')} rooms</span>`;
  if (d.kind === 'animal') return animalRow(ANIMALS[d.animal].icon, b.n) + `<span class="sub" data-happy="${bid}">${happyText(bid)}</span>`;
  if (d.kind === 'stand') return `<span class="ani">🧺</span><span class="sub">Sells ${cap('stand')}/sec</span>`;
  if (d.kind === 'workshop') {
    const r = selectedRecipe(bid);
    return r ? `<span class="ani">${ITEMS[r.out].icon}</span><span class="sub">Making ${ITEMS[r.out].name}</span>` : '';
  }
  if (d.kind === 'fields') return S.plots.map(p => `<span class="plot-mini">${plotIcon(p)}</span>`).join('');
  return '';
}
function renderRanch() {
  let h = '<div class="grid">';
  for (const d of BUILDINGS) {
    const b = S.b[d.id];
    if (b) {
      h += `<div class="card" data-act="open" data-arg="${d.id}" data-card="${d.id}">
        <div class="card-top"><span class="cname">${d.name}</span><span class="lvl">Lv ${b.lvl}</span></div>
        <div class="card-mid">${cardBody(d.id)}</div>
        <div class="card-bot">${workerBadge(d.id)}<div class="bar"><i data-prog="${d.id}"></i></div></div>
      </div>`;
    } else if (unlocked(d.id)) {
      h += `<div class="card locked">
        <div class="card-top"><span class="cname">${d.name}</span></div>
        <div class="card-mid"><span class="ani ghost">${d.icon}</span></div>
        <div class="blurb">${d.blurb}</div>
        ${costBtn('build', d.id, 'Build', d.build)}
      </div>`;
    } else {
      h += `<div class="card locked dim"><div class="card-top"><span class="cname">🔒 ${d.name}</span></div>
        <div class="card-mid"><span class="ani ghost">${d.icon}</span></div>
        <div class="blurb">Needs ${B[d.needs.b].name}${d.needs.lvl > 1 ? ' level ' + d.needs.lvl : ''}</div></div>`;
    }
  }
  return h + '</div>';
}
function progOf(bid) {
  const b = S.b[bid]; if (!b) return 0;
  const d = B[bid];
  if (d.worker && !b.worker) return 0;
  if (d.kind === 'fields') return S.plots.length ? S.plots.filter(p => p.s === 'growing' || p.s === 'ready').length / S.plots.length : 0;
  if (d.kind === 'workshop') return b.busy ? b.acc : 0;
  if (d.kind === 'house') return S.kitties.length / cap('house');
  if (bid === 'pasture' || bid === 'doghouse') return 1;
  return Math.min(1, b.acc || 0);
}
function plotIcon(p) {
  if (p.s === 'empty') return '🟩';
  if (p.s === 'plowed') return '🟫';
  if (p.s === 'growing') return '🌱';
  return ITEMS[p.crop].icon;
}

// ---------- kitties ----------
function jobName(k) {
  return k.job && S.b[k.job] ? `${B[k.job].icon} ${B[k.job].name}` : '💤 Napping';
}
function skillLine(k) { const s = SKILLS[k.skill]; return s ? `⭐ ${s.icon} ${s.name}` : ''; }
function adoptButton() {
  const no = adoptBlock();
  if (!no) return costBtn('adoptOpen', '', '😺 Adopt a kitty', hireCost());
  return S.kitties.length >= cap('house')
    ? `<button class="btn" data-act="open" data-arg="house">🏠 Add rooms to the Ranch House for more kitties</button>`
    : `<button class="btn" data-act="open" data-arg="pasture">🐐 Get more goats to adopt more kitties</button>`;
}
function renderKitties() {
  let h = `<div class="panel">
    <h2>Your Kitties</h2>
    <p class="hint">🐐 Goat milk for <b>${milkFor()}</b> kitties (${KITTIES_PER_GOAT} per goat). 🏠 Rooms for <b>${cap('house')}</b>.</p>
    ${adoptButton()}
    <button class="btn" data-act="computer">💻 Kitty Computer: learn new skills</button>
  </div><div class="klist">`;
  for (const k of S.kitties) {
    h += `<div class="kcard" data-act="kitty" data-arg="${k.id}">${kittySVG(k, 64, !k.job)}
      <div><div class="kname">${esc(k.name)}</div><div class="kjob">${jobName(k)}${k.job && k.job === k.skill ? ' ⭐' : ''}</div>
      <div class="kskill">${skillLine(k)}</div></div></div>`;
  }
  return h + '</div>';
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }

// ---------- market ----------
function renderMarket() {
  const items = ITEM_ORDER.filter(i => S.stats.made[i]);
  let h = `<div class="panel"><h2>🧺 Market</h2><p class="hint">Sell your goods for coins!${S.b.stand.worker ? ' Your farm stand kitty sells some by itself, and keeps what your kitchens need.' : ''}</p></div>`;
  if (!items.length) return h + `<p class="empty">Nothing yet. Your chickens are laying eggs! 🐔</p>`;
  h += '<div class="mlist">';
  for (const it of items) {
    const I = ITEMS[it];
    h += `<div class="mrow"><span class="micon">${I.icon}</span>
      <div class="minfo"><b>${I.name}</b><small>${coin(I.price)} each</small></div>
      <span class="mcount" data-inv="${it}">${fmt(have(it))}</span>
      <button class="btn sm" data-act="sell1" data-arg="${it}">Sell 1</button>
      <button class="btn sm go" data-act="sellall" data-arg="${it}">Sell all</button></div>`;
  }
  return h + '</div>';
}

// ---------- guard ----------
function renderGuard() {
  return `<div class="panel guard-top">
    <div>🐕 Dogs: <b>${dogCount()}</b> &nbsp; 🥓 Bacon: <b data-inv="bacon">${have('bacon')}</b></div>
    <div class="hint" data-raidinfo></div></div>
    <canvas id="def"></canvas>
    <p class="hint center">Tap a circle to place or move a dog. Tap coyotes to shoo them! Dogs with bacon bark twice as hard.</p>`;
}
function raidInfo() {
  if (S.raid) return `🐺 Coyotes coming! Chased off: ${S.raid.chased}`;
  if (!raidsActive()) return 'All quiet. Coyotes come when you have 5 chickens.';
  return `All quiet. Coyotes might come in about ${Math.ceil(S.nextRaid / 60)} min.`;
}
function sizeCanvas() {
  const cv = $('#def'); if (!cv) return;
  const w = cv.clientWidth, h = Math.round(w * 1.2);
  cv.style.height = h + 'px';
  const r = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
}

// ---------- sheets ----------
// back = the sheet to return to with the ◀ button (or none)
function openSheet(type, arg, back = null) { sheet = { type, arg, back }; renderSheet(); }
function closeSheet() { sheet = null; renderSheet(); }
const here = () => (sheet ? { type: sheet.type, arg: sheet.arg, back: sheet.back } : null);
function renderSheet() {
  const el = $('#sheet');
  if (!sheet) { el.hidden = true; setHTML(el, ''); return; }
  el.hidden = false;
  let body = '';
  if (sheet.type === 'b') body = buildingSheet(sheet.arg);
  else if (sheet.type === 'pick') body = pickSheet(sheet.arg);
  else if (sheet.type === 'kitty') body = kittySheet(sheet.arg);
  else if (sheet.type === 'ani') body = animalSheet(sheet.arg);
  else if (sheet.type === 'computer') body = computerSheet(sheet.arg);
  else if (sheet.type === 'adopt') body = adoptSheet();
  else if (sheet.type === 'msg') body = sheet.arg;
  else if (sheet.type === 'settings') body = settingsSheet();
  const back = sheet.back ? `<button class="back" data-act="back">◀ Back</button>` : '';
  setHTML(el, `<div class="scrim" data-act="close"></div><div class="sheet-body${back ? ' has-back' : ''}">${back}<button class="x" data-act="close">✕</button>${body}</div>`);
}

// ---------- inside a building ----------
function heartsHTML(h) { return '❤️'.repeat(h) + '<i class="nh">❤️</i>'.repeat(3 - h); }
function stallsHTML(bid) {
  const b = S.b[bid], a = ANIMALS[B[bid].animal];
  let h = b.pets.map(p => `<button class="stall" data-act="ani" data-arg="${bid}|${p.id}">
      <span class="sani">${a.icon}</span><span class="sname">${esc(p.name)}</span><span class="hearts">${heartsHTML(heartsOf(p))}</span></button>`).join('');
  for (let i = b.n; i < cap(bid); i++) {
    h += i === b.n
      ? `<button class="stall empty buyable" data-act="buy" data-arg="${bid}" data-cost="${animalCost(bid)}"><span class="sani">＋</span><span class="sname">Buy a ${a.name.toLowerCase()}</span><small>${coin(animalCost(bid))}</small></button>`
      : `<div class="stall empty"><span class="sname">Empty ${a.home}</span></div>`;
  }
  return h;
}
function insideHint(bid) {
  if (bid === 'pasture') return `Happy goats give creamy milk, so <b>every kitty works ${Math.round((goatBoost() - 1) * 100)}% faster</b> right now. Milk for ${milkFor()} kitties.`;
  if (bid === 'doghouse') return 'Happy dogs bark faster at coyotes! Each ❤️ = 25% faster.';
  return 'Happy animals work faster! Each ❤️ = 25% faster.';
}
function roomsHTML() {
  let h = '';
  for (let i = 0; i < cap('house'); i++) {
    const k = S.kitties[i];
    if (k) {
      const star = `⭐${SKILLS[k.skill].icon}`;
      const line = !k.job ? `${star} · 💤` : k.job === k.skill ? `${star} working!` : `${star} · at ${B[k.job].icon}`;
      h += `<button class="room r${i % 6}" data-act="kittyH" data-arg="${k.id}">${kittySVG(k, 50, !k.job)}
        <span class="sname">${esc(k.name)}</span><small>${line}</small></button>`;
    } else if (i === S.kitties.length && !adoptBlock()) {
      h += `<button class="room empty buyable" data-act="adoptOpen" data-cost="${hireCost()}"><span class="sani">＋</span><span class="sname">Adopt a kitty</span><small>${coin(hireCost())}</small></button>`;
    } else h += `<div class="room empty"><span class="sname">Empty room</span>${i === S.kitties.length ? '<small>🐐 needs more goat milk</small>' : ''}</div>`;
  }
  return h;
}

function buildingSheet(bid) {
  const d = B[bid], b = S.b[bid];
  let h = `<h2>${d.icon} ${d.name} <span class="lvl">Lv ${b.lvl}</span></h2><p class="hint">${d.blurb}</p>`;
  if (d.kind === 'house') {
    h += `<div class="inside s-house"><div class="rooms">${roomsHTML()}</div></div>
      <p class="hint center">Tap a kitty to visit. ⭐ = what each kitty is great at. On that job they work 50% faster!</p>
      <button class="btn computer" data-act="computer">💻 Kitty Computer: learn new skills</button>`;
  }
  if (d.kind === 'animal') {
    const a = ANIMALS[d.animal];
    h += `<div class="inside s-${bid}" data-popzone="${bid}"><div class="stalls" data-stalls="${bid}">${stallsHTML(bid)}</div></div>
      <p class="center"><b>${b.n} / ${cap(bid)}</b> ${a.homes} full${a.product ? ` &nbsp;·&nbsp; makes ${ITEMS[a.product].icon}` : ''}</p>
      <p class="hint center">${insideHint(bid)} Tap an animal to pet, brush and feed it.</p>`;
  }
  if (d.kind === 'stand') h += `<div class="pen" data-popzone="stand"><span class="pet">🧺</span></div><p class="center">Sells <b>${cap('stand')}</b> things every second</p>`;
  if (d.kind === 'workshop') h += workshopPart(bid);
  if (d.kind === 'fields') h += fieldsPart();
  if (bid === 'doghouse') h += `<button class="btn" data-act="tab" data-arg="guard">🛡️ Go guard the ranch</button>`;
  if (d.worker) {
    const k = b.worker && kittyById(b.worker);
    const star = k && k.skill === bid ? `<br><small class="kskill">⭐ Great at this! Works 50% faster</small>` : '';
    h += `<div class="wrow">${k ? kittySVG(k, 52) + `<div><b>${esc(k.name)}</b> works here${star}</div>` : '<div>😿 <b>No kitty works here yet!</b></div>'}
      <button class="btn sm" data-act="pick" data-arg="${bid}">${k ? 'Change' : 'Pick a kitty'}</button></div>`;
  }
  const uc = upCost(bid);
  if (uc != null) {
    const nextCap = d.caps[b.lvl];
    const what = d.kind === 'animal' ? `${nextCap} ${ANIMALS[d.animal].homes}` : d.kind === 'house' ? `${nextCap} rooms` : d.kind === 'fields' ? `${nextCap} fields` : d.kind === 'stand' ? `sells ${nextCap}/sec` : `${nextCap}x faster`;
    h += costBtn('up', bid, `⭐ Make it bigger (${what})`, uc);
  } else h += `<p class="center">⭐ Biggest size!</p>`;
  return h;
}

function workshopPart(wid) {
  const w = S.b[wid], sel = selectedRecipe(wid);
  let h = `<div class="pen" data-popzone="${wid}"><span class="pet">${sel ? ITEMS[sel.out].icon : '❔'}</span></div>
    <div class="bar wide"><i data-prog="${wid}"></i></div><div class="recipes">`;
  for (const r of RECIPES[wid]) {
    const ok = recipeUnlocked(r);
    const need = Object.entries(r.need).map(([it, n]) => `<span class="${have(it) >= n ? '' : 'short'}">${ITEMS[it].icon}×${n}</span>`).join(' ');
    if (!ok) { h += `<div class="recipe locked">🔒 ${ITEMS[r.out].icon} ${ITEMS[r.out].name}<small>Make the ${B[r.unlock.b].name} level ${r.unlock.lvl}</small></div>`; continue; }
    h += `<button class="recipe ${sel && sel.out === r.out ? 'on' : ''}" data-act="recipe" data-arg="${wid}|${r.out}">
      <span class="ricon">${ITEMS[r.out].icon}</span><b>${ITEMS[r.out].name}</b><small>${need}</small><small>${coin(ITEMS[r.out].price)}</small></button>`;
  }
  return h + `</div><p class="hint center">Tap what to make. The kitty keeps making it while there's enough.</p>`;
}

function fieldsPart() {
  let h = `<div class="plots" data-plots>${plotsHTML()}</div><p class="hint center">🟩 needs plowing by a horse · 🟫 ready to plant · 🌱 growing</p><div class="crops">`;
  for (const c of Object.keys(CROPS)) {
    const ok = cropUnlocked(c);
    h += ok ? `<button class="crop ${S.crop === c ? 'on' : ''}" data-act="crop" data-arg="${c}">${ITEMS[c].icon}<small>${ITEMS[c].name}</small></button>`
            : `<span class="crop locked">🔒<small>Level ${CROPS[c].unlock}</small></span>`;
  }
  return h + '</div>';
}
function plotsHTML() {
  return S.plots.map((p, i) => `<button class="plot ${p.s}" data-act="plot" data-arg="${i}">${plotIcon(p)}</button>`).join('');
}

function pickSheet(bid) {
  let h = `<h2>Who works at the ${B[bid].name}?</h2>
    <p class="hint">⭐ Kitties who are great at this work 50% faster.</p><div class="klist">`;
  const list = S.kitties.slice().sort((a, b) => (b.skill === bid) - (a.skill === bid));
  for (const k of list) {
    const on = S.b[bid].worker === k.id;
    h += `<button class="kcard ${on ? 'on' : ''}" data-act="assign" data-arg="${k.id}|${bid}">${kittySVG(k, 54, !k.job)}
      <div><div class="kname">${esc(k.name)}</div><div class="kjob">${on ? '✅ Works here' : jobName(k)}</div>
      ${k.skill === bid ? '<div class="kskill">⭐ Great at this!</div>' : ''}</div></button>`;
  }
  h += '</div>';
  if (!adoptBlock()) h += costBtn('adoptOpen', '', '😺 Adopt a new kitty', hireCost());
  return h;
}

function kittySheet(kid) {
  const k = kittyById(kid); if (!k) return '';
  let h = `<div class="center">${kittySVG(k, 120, !k.job)}</div>
    <div class="rename"><input id="kname" maxlength="16" value="${esc(k.name)}"><button class="btn sm" data-act="rename" data-arg="${k.id}">Save name</button></div>
    <div class="skillbox">${esc(k.name)} is great at: <b>${SKILLS[k.skill].icon} ${SKILLS[k.skill].name}</b>
      <button class="btn sm" data-act="computer" data-arg="${k.id}">💻 Learn a new skill</button></div>
    <h3>Pick a job for ${esc(k.name)}</h3><div class="jobs">`;
  for (const d of BUILDINGS) {
    if (!d.worker || !S.b[d.id]) continue;
    const w = S.b[d.id].worker, who = w && w !== k.id ? kittyById(w) : null;
    h += `<button class="job ${k.job === d.id ? 'on' : ''}" data-act="assign" data-arg="${k.id}|${d.id}">${d.icon} ${d.name}${k.skill === d.id ? ' ⭐' : ''}${who ? `<small>${esc(who.name)} is there</small>` : ''}</button>`;
  }
  h += `<button class="job ${!k.job ? 'on' : ''}" data-act="assign" data-arg="${k.id}|">💤 Take a nap</button></div>`;
  return h;
}

// ---------- one animal ----------
function careHTML(bid, p) {
  const a = ANIMALS[B[bid].animal], h = heartsOf(p);
  const why = bid === 'pasture' ? 'Happy goats help every kitty work faster!'
    : bid === 'doghouse' ? `${esc(p.name)} barks ${h * 25}% faster at coyotes!`
    : `${esc(p.name)} works ${h * 25}% faster!`;
  let s = `<div class="hearts big">${heartsHTML(h)}</div>
    <p class="center hint">${h === 3 ? `Super happy! ${why}` : h ? why + ' Fill all 3 hearts!' : 'Pet, brush and feed to fill the hearts!'}</p><div class="care">`;
  for (const k of CARE_KEYS) {
    const on = p.c[k] > 0;
    s += `<button class="carebtn ${on ? 'done' : ''}" data-act="care" data-arg="${bid}|${p.id}|${k}">
      <span>${k === 'feed' ? a.food : CARE[k].icon}</span>${CARE[k].label}${on ? ' ✓' : ''}</button>`;
  }
  return s + '</div>';
}
function animalSheet(arg) {
  const [bid, pid] = arg.split('|'); const p = petById(bid, pid); if (!p) return '';
  const a = ANIMALS[B[bid].animal];
  return `<div class="ani-big s-${bid}" data-popzone="${bid}"><span>${a.icon}</span></div>
    <div class="rename"><input id="aname" maxlength="16" value="${esc(p.name)}"><button class="btn sm" data-act="renameAni" data-arg="${arg}">Save name</button></div>
    <div data-care="${arg}">${careHTML(bid, p)}</div>
    <button class="btn go" data-act="nextAni" data-arg="${arg}">Next ${a.name.toLowerCase()} ▶</button>`;
}

// ---------- Kitty Computer ----------
function computerSheet(kid) {
  const k = kid && kittyById(kid);
  let h = `<div class="screen"><b>💻 Kitty Computer</b><br>Online classes! A kitty can learn to be great at a new job. Each class is ${coin(CERT_COST)}.</div>`;
  if (!k) {
    h += `<h3>Who wants to take a class?</h3><div class="klist">`;
    for (const c of S.kitties) {
      h += `<button class="kcard" data-act="computer" data-arg="${c.id}">${kittySVG(c, 50, !c.job)}
        <div><div class="kname">${esc(c.name)}</div><div class="kskill">${skillLine(c)}</div></div></button>`;
    }
    return h + '</div>';
  }
  h += `<div class="center">${kittySVG(k, 80)}</div>
    <p class="center"><b>${esc(k.name)}</b> is great at ${SKILLS[k.skill].icon} ${SKILLS[k.skill].name}. Pick a new class:</p><div class="jobs">`;
  for (const [id, s] of Object.entries(SKILLS)) {
    h += id === k.skill
      ? `<div class="job on">${s.icon} ${s.name}<small>Already great at this</small></div>`
      : `<button class="job" data-act="learn" data-arg="${k.id}|${id}" data-cost="${CERT_COST}">${s.icon} ${s.name}<small>${B[id].name}</small></button>`;
  }
  return h + '</div>';
}

function adoptSheet() {
  let h = `<h2>Which kitty do you want? 😺</h2><div class="adopt">`;
  adoptChoices.forEach((k, i) => {
    h += `<button class="acard" data-act="adopt" data-arg="${i}">${kittySVG(k, 90)}<b>${esc(k.name)}</b><small>${KITTY_COLORS[k.color].name}</small>
      <small class="kskill">⭐ ${SKILLS[k.skill].icon} ${SKILLS[k.skill].name}</small></button>`;
  });
  return h + `</div><p class="center">${coin(hireCost())}</p><button class="btn sm" data-act="adoptOpen">🔄 Show me other kitties</button>`;
}

function settingsSheet() {
  return `<h2>⚙️ Settings</h2>
    <button class="btn" data-act="sound">${S.sound ? '🔊 Sound is on' : '🔇 Sound is off'}</button>
    <p class="hint">Kitties: ${S.kitties.length} · Coyotes chased: ${S.stats.coyotes} · Coins earned: ${fmt(S.stats.earned)}</p>
    <button class="btn danger" data-act="reset">Start a brand new ranch</button>
    <p class="hint center">Version ${typeof myVersion !== 'undefined' && myVersion.build ? myVersion.build : '?'}. Updates come by themselves.</p>`;
}

// ---------- view ----------
function renderView() {
  const v = $('#view');
  const html = tab === 'ranch' ? renderRanch() : tab === 'kitties' ? renderKitties() : tab === 'market' ? renderMarket() : renderGuard();
  v.innerHTML = html; v._html = html;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.arg === tab));
  if (tab === 'guard') sizeCanvas();
  updateLive();
}
function refresh() { renderTop(); renderView(); renderSheet(); }

function updateLive() {
  renderTop();
  // hearts wear off over time, so these redraw when they change (setHTML skips when nothing did)
  document.querySelectorAll('[data-stalls]').forEach(el => setHTML(el, stallsHTML(el.dataset.stalls)));
  document.querySelectorAll('[data-happy]').forEach(el => setHTML(el, happyText(el.dataset.happy)));
  document.querySelectorAll('[data-care]').forEach(el => {
    const [bid, pid] = el.dataset.care.split('|'); const p = petById(bid, pid); if (p) setHTML(el, careHTML(bid, p));
  });
  document.querySelectorAll('[data-prog]').forEach(el => { el.style.width = (progOf(el.dataset.prog) * 100).toFixed(1) + '%'; });
  document.querySelectorAll('[data-inv]').forEach(el => { el.textContent = fmt(have(el.dataset.inv)); });
  document.querySelectorAll('[data-cost]').forEach(el => el.classList.toggle('poor', S.coins < +el.dataset.cost));
  const ri = $('[data-raidinfo]'); if (ri) ri.textContent = raidInfo();
  const pl = $('[data-plots]'); if (pl) setHTML(pl, plotsHTML());
  if (tab === 'ranch') document.querySelectorAll('.card[data-card="fields"] .card-mid').forEach(el => setHTML(el, cardBody('fields')));
}

// ---------- events from the game ----------
function toast(text) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2700);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}
function pop(bid, icon, coins) {
  const now = performance.now();
  if (lastPop[bid] && now - lastPop[bid] < 280) return;
  lastPop[bid] = now;
  const zone = (sheet && $(`#sheet [data-popzone="${bid}"]`)) || (tab === 'ranch' && $(`[data-card="${bid}"]`));
  if (!zone) return;
  const p = document.createElement('span'); p.className = 'pop';
  p.textContent = coins ? `${icon} +${coins}` : `+${icon}`;
  p.style.left = (20 + Math.random() * 60) + '%';
  zone.appendChild(p);
  setTimeout(() => p.remove(), 1000);
}
function drainEvents() {
  let structural = false;
  while (events.length) {
    const e = events.shift();
    if (e.type === 'pop') pop(e.b, e.icon, e.coins);
    else if (e.type === 'toast') toast(e.text);
    else if (e.type === 'sound') (SOUNDS[e.kind] || (() => {}))();
    else if (e.type === 'raid') { structural = true; toast('🐺 Coyotes are coming!'); if (navigator.vibrate) navigator.vibrate(200); }
    else if (e.type === 'raidEnd') { structural = true; toast(e.text); }
  }
  if (structural) refresh();
}

// ---------- taps ----------
const ACTIONS = {
  tab: a => { tab = a; closeSheet(); renderView(); },
  open: a => openSheet('b', a),
  close: () => closeSheet(),
  back: () => { const b = sheet && sheet.back; if (b) openSheet(b.type, b.arg, b.back); else closeSheet(); },
  ani: a => openSheet('ani', a, here()),
  care: a => { const [bid, pid, k] = a.split('|'); care(bid, pid, k); updateLive(); },
  renameAni: a => { const [bid, pid] = a.split('|'); if (renamePet(bid, pid, $('#aname').value)) { toast('Name saved! 💗'); refresh(); } },
  nextAni: a => {
    const [bid, pid] = a.split('|'); const ps = S.b[bid].pets; const at = ps.findIndex(p => p.id === pid);
    for (let i = 1; i <= ps.length; i++) {
      const p = ps[(at + i) % ps.length];
      if (heartsOf(p) < 3 && p.id !== pid) { openSheet('ani', `${bid}|${p.id}`, sheet.back); return; }
    }
    toast(`Everyone here is super happy! ❤️`);
    openSheet('b', bid);
  },
  kittyH: a => openSheet('kitty', a, here()),
  computer: a => openSheet('computer', a || '', here()),
  learn: a => {
    const [kid, sk] = a.split('|');
    if (!learnSkill(kid, sk)) return;
    const k = kittyById(kid);
    openSheet('msg', `<div class="cert"><div class="center">${kittySVG(k, 90)}</div><h2 class="center">🎓 Certificate!</h2>
      <p class="center"><b>${esc(k.name)}</b> finished the online class and is now a<br><b>${SKILLS[sk].icon} ${SKILLS[sk].name}</b>!</p></div>
      <button class="btn go" data-act="kitty" data-arg="${k.id}">Yay! Give ${esc(k.name)} a job</button>`);
    refresh();
  },
  build: a => build(a) && refresh(),
  buy: a => buyAnimal(a) && refresh(),
  up: a => upgrade(a) && refresh(),
  pet: a => { pet(a); SOUNDS.pop(); },
  pick: a => openSheet('pick', a),
  assign: a => { const [kid, bid] = a.split('|'); if (assign(kid, bid || null)) { if (sheet.type === 'pick') sheet = { type: 'b', arg: bid }; refresh(); } },
  recipe: a => { const [wid, out] = a.split('|'); S.recipe[wid] = out; refresh(); },
  crop: a => { S.crop = a; refresh(); },
  plot: a => { tapPlot(+a); updateLive(); },
  sell1: a => sell(a, 1) && updateLive(),
  sellall: a => sell(a, have(a)) && updateLive(),
  kitty: a => openSheet('kitty', a),
  rename: a => { if (renameKitty(a, $('#kname').value)) { toast('Name saved! 😺'); refresh(); } },
  adoptOpen: () => {
    const no = adoptBlock(); if (no) { toast(no); return; }
    const used = S.kitties.map(k => k.name); adoptChoices = [];
    for (let i = 0; i < 3; i++) { const k = newKitty(used.concat(adoptChoices.map(c => c.name))); adoptChoices.push(k); }
    openSheet('adopt');
  },
  adopt: a => { const k = adoptChoices[+a]; if (k && adopt(k)) { openSheet('kitty', k.id); refresh(); } },
  claim: () => claimGoal() && refresh(),
  settings: () => openSheet('settings'),
  sound: () => { S.sound = !S.sound; renderSheet(); },
  reset: () => {
    if (!confirm('Start a brand new ranch? Your kitties and animals will be gone.')) return;
    newGame(); save(); closeSheet(); tab = 'ranch'; refresh(); welcome();
  },
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const f = ACTIONS[t.dataset.act]; if (f) f(t.dataset.arg);
  drainEvents();
});
document.addEventListener('pointerdown', e => {
  const cv = e.target.closest('#def'); if (!cv) return;
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
  if (tapCoyote(x, y)) { drainEvents(); return; }
  const i = DEF_SPOTS.findIndex(([sx, sy]) => Math.hypot(sx - x, (sy - y) * 1.2) < 8);
  if (i >= 0) { tapSpot(i); drainEvents(); updateLive(); }
});

// ---------- start ----------
function welcome() {
  openSheet('msg', `<div class="center">${kittySVG(S.kitties[0], 110)}</div>
    <h2 class="center">Welcome to LK Ranch!</h2>
    <p class="center">${esc(S.kitties[0].name)} the kitty runs the ranch. You have one chicken, one goat, and a little coop.</p>
    <p class="center">Sell eggs, buy more animals, and adopt more kitties! 🐔🐐😺</p>
    <p class="center">Tap a building to go inside. Pet, brush and feed your animals so they work faster! ❤️</p>
    <button class="btn go" data-act="close">Let's go!</button>`);
}
function whatsNew() {
  openSheet('msg', `<h2 class="center">New on the ranch! 🎉</h2>
    <p>🏠 <b>Kitty Ranch House:</b> every kitty has a room. Add rooms to fit more kitties.</p>
    <p>🐔 <b>Go inside:</b> every animal has its own spot and its own name. Tap one to pet, brush and feed it. Full hearts = faster work!</p>
    <p>⭐ <b>Kitty skills:</b> each kitty is great at one job and works 50% faster there.</p>
    <p>💻 <b>Kitty Computer:</b> in the Ranch House. Kitties take online classes to learn a new skill.</p>
    <button class="btn go" data-act="close">Let's go!</button>`);
}
function awaySummary(r) {
  if (!r || (!r.coins && !Object.keys(r.made).length)) return;
  const mins = Math.round(r.seconds / 60);
  const items = Object.entries(r.made).map(([it, n]) => `<span class="chip">${ITEMS[it].icon} ${fmt(n)}</span>`).join('');
  openSheet('msg', `<h2 class="center">Welcome back! 😺</h2>
    <p class="center">Your kitties kept working ${mins >= 90 ? 'for ' + Math.round(mins / 60) + ' hours' : mins >= 60 ? 'for an hour' : mins > 1 ? 'for ' + mins + ' minutes' : 'while you were gone'}.</p>
    <div class="chips">${items}</div>${r.coins > 0 ? `<p class="center">${coin(r.coins)} earned</p>` : ''}
    <button class="btn go" data-act="close">Yay!</button>`);
}

let last = Date.now();
function loop() {
  const now = Date.now();
  const dt = (now - last) / 1000; last = now;
  if (dt > 5) { const r = catchUp(dt); events.length = 0; refresh(); awaySummary(r); }
  else if (dt > 0) tick(dt);
  drainEvents();
  updateLive();
}
function frame() {
  if (tab === 'guard') { const cv = $('#def'); if (cv) drawDefense(cv); }
  requestAnimationFrame(frame);
}

const hadSave = load();
const away = hadSave ? catchUp((Date.now() - S.t) / 1000) : null;
events.length = 0;
refresh();
if (!hadSave) welcome(); else if (wasOldSave) { save(); whatsNew(); } else awaySummary(away);
setInterval(loop, 150);
setInterval(save, 4000);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);
window.addEventListener('resize', () => { if (tab === 'guard') sizeCanvas(); });
requestAnimationFrame(frame);
