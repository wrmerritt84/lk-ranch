// LK Ranch: game state, the tick that makes things happen, and player actions.
const SAVE_KEY = 'lkranch-save-v1';
const OFFLINE_CAP = 4 * 3600; // at most 4 hours of "while you were away"

let S; // the whole game state, saved as JSON
const events = []; // things the UI should show (pops, toasts); ui.js drains it

function emit(type, data) { events.push({ type, ...data }); }
function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }

function newKitty(exclude = []) {
  const names = KITTY_NAMES.filter(n => !exclude.includes(n));
  return {
    id: Math.random().toString(36).slice(2, 9),
    name: rnd(names.length ? names : KITTY_NAMES),
    color: Math.floor(Math.random() * KITTY_COLORS.length),
    skill: rnd(Object.keys(SKILLS)),
    job: null,
  };
}

// Every animal is its own friend: a name and three cares (seconds left on each).
function newPet(bid) {
  const list = ANIMAL_NAMES[B[bid].animal] || ['Buddy'];
  const used = (S.b[bid].pets || []).map(p => p.name);
  const free = list.filter(n => !used.includes(n));
  return {
    id: Math.random().toString(36).slice(2, 9),
    name: free.length ? rnd(free) : `${rnd(list)} ${used.length + 1}`,
    c: { pet: 0, brush: 0, feed: 0 },
  };
}
function syncPets(bid) {
  const b = S.b[bid]; if (!b || B[bid].kind !== 'animal') return;
  b.pets = b.pets || [];
  while (b.pets.length < b.n) b.pets.push(newPet(bid));
  while (b.pets.length > b.n) b.pets.pop();
}

function newGame() {
  const k = newKitty();
  k.name = 'Mittens'; k.color = 0; k.skill = 'coop';
  S = {
    v: 2, t: Date.now(), coins: 50, goal: 0, sound: true,
    b: {
      house:   { lvl: 1, acc: 0 },
      coop:    { lvl: 1, n: 1, acc: 0, worker: k.id },
      pasture: { lvl: 1, n: 1, acc: 0 },
      stand:   { lvl: 1, acc: 0, worker: null },
    },
    kitties: [k],
    inv: {},
    recipe: {},
    plots: [],
    crop: 'wheat',
    dogSpots: [],
    stats: { made: {}, sold: 0, earned: 0, coyotes: 0, raids: 0, certs: 0 },
    nextRaid: 150,
    raid: null,
  };
  k.job = 'coop';
  syncPets('coop'); syncPets('pasture');
  S.b.coop.pets[0].name = 'Henrietta';
  S.b.pasture.pets[0].name = 'Gracie';
}

// Bring a version 1 save up to date. Returns true when it was an old save.
function migrate() {
  const old = (S.v || 1) < 2;
  if (!S.b.house) {
    let lvl = 1;
    while (lvl < B.house.caps.length && B.house.caps[lvl - 1] < S.kitties.length) lvl++;
    S.b.house = { lvl, acc: 0 };
  }
  for (const bid of ANIMAL_BIDS) syncPets(bid);
  // kitties already on a job learned it there
  for (const k of S.kitties) if (!SKILLS[k.skill]) k.skill = k.job && SKILLS[k.job] ? k.job : rnd(Object.keys(SKILLS));
  S.stats.certs = S.stats.certs || 0;
  if (old) {
    const i = S.goal; // 3 goals were added after old goals 2, 5 and 8
    S.goal = i <= 2 ? i : i <= 5 ? i + 1 : i <= 8 ? i + 2 : i + 3;
    S.v = 2;
  }
  return old;
}

function save() {
  S.t = Date.now();
  const copy = { ...S, raid: null };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(copy)); } catch (e) { /* storage full: nothing to do */ }
}

let wasOldSave = false;
function load() {
  let saved = null;
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) saved = JSON.parse(raw); } catch (e) { /* corrupt save: start fresh */ }
  if (!saved) { newGame(); return false; }
  S = saved; S.raid = null;
  wasOldSave = migrate(); // outside the try: a bug here must never quietly start a new ranch over a real one
  return true;
}

// ---------- lookups ----------
const lvlOf = id => (S.b[id] ? S.b[id].lvl : 0);
const cap = id => B[id].caps[Math.min(lvlOf(id), B[id].caps.length) - 1];
const milkFor = () => (S.b.pasture.n || 0) * KITTIES_PER_GOAT;
const kittyCap = () => Math.min(milkFor(), cap('house'));
// why a new kitty can't come yet, or null when one can
function adoptBlock() {
  if (S.kitties.length < kittyCap()) return null;
  if (S.kitties.length >= cap('house')) return 'No empty rooms! Make the Ranch House bigger 🏠';
  return 'Not enough goat milk! Get another goat 🐐';
}

// ---------- hearts and helpers ----------
const heartsOf = p => CARE_KEYS.filter(k => p.c[k] > 0).length;
const petById = (bid, pid) => S.b[bid] && S.b[bid].pets && S.b[bid].pets.find(p => p.id === pid);
function happyCount(s) {
  let n = 0;
  for (const bid of ANIMAL_BIDS) for (const p of (s.b[bid] && s.b[bid].pets) || []) if (heartsOf(p) === 3) n++;
  return n;
}
// how hard a whole pen works: each animal counts 1, plus 25% per heart
function herd(bid) {
  const b = S.b[bid]; if (!b) return 0;
  return (b.pets || []).reduce((t, p) => t + 1 + HEART_BONUS * heartsOf(p), 0);
}
// happy goats give creamy milk, and every kitty works a bit faster
function goatBoost() {
  const ps = S.b.pasture.pets || []; if (!ps.length) return 1;
  return 1 + GOAT_HEART_BONUS * ps.reduce((t, p) => t + heartsOf(p), 0) / ps.length;
}
function skilled(bid) { const k = S.b[bid] && S.b[bid].worker && kittyById(S.b[bid].worker); return !!k && k.skill === bid; }
function kittyBoost(bid) { return (skilled(bid) ? SKILL_BONUS : 1) * goatBoost(); }
// a coyote takes the least-loved chicken (never the last one; caller checks)
function loseAnimal(bid) {
  const b = S.b[bid]; if (!b || b.n <= 1) return;
  let at = b.pets.length - 1;
  b.pets.forEach((p, i) => { if (heartsOf(p) < heartsOf(b.pets[at])) at = i; });
  b.pets.splice(at, 1); b.n--;
}
const kittyById = id => S.kitties.find(k => k.id === id);
const have = item => S.inv[item] || 0;
const hireCost = () => Math.round(40 * Math.pow(1.6, S.kitties.length - 1));
function animalCost(bid) {
  const a = ANIMALS[B[bid].animal];
  return Math.round(a.cost * Math.pow(a.grow, Math.max(0, S.b[bid].n - 1)));
}
function upCost(bid) {
  const ups = B[bid].up; const l = lvlOf(bid);
  return l - 1 < ups.length ? ups[l - 1] : null;
}
function unlocked(bid) {
  const n = B[bid].needs;
  return !n || lvlOf(n.b) >= n.lvl;
}
function recipeUnlocked(r) { return !r.unlock || lvlOf(r.unlock.b) >= r.unlock.lvl; }
function recipesFor(bid) { return RECIPES[bid].filter(recipeUnlocked); }
function cropUnlocked(c) { return lvlOf('fields') >= CROPS[c].unlock; }
function working(bid) { const b = S.b[bid]; return !!(b && b.worker); }

function addItem(item, n = 1) {
  S.inv[item] = have(item) + n;
  S.stats.made[item] = (S.stats.made[item] || 0) + n;
}
function earn(n) { S.coins += n; S.stats.earned += n; }

// How many of an item the farm stand leaves alone, so kitchens and dogs have enough.
function reserve(item) {
  let r = 0;
  for (const wid of ['kitchen', 'knitting', 'bakery']) {
    if (!working(wid)) continue;
    const rec = selectedRecipe(wid);
    if (rec && rec.need[item]) r += rec.need[item] * 3;
  }
  if (item === 'bacon' && S.b.doghouse) r += S.b.doghouse.n * 3;
  return r;
}

function selectedRecipe(wid) {
  const list = recipesFor(wid);
  return list.find(r => r.out === S.recipe[wid]) || list[0] || null;
}

// ---------- the tick ----------
function tick(dt, live = true) {
  // cares wear off slowly
  for (const bid of ANIMAL_BIDS) {
    const b = S.b[bid]; if (!b || !b.pets) continue;
    for (const p of b.pets) for (const k of CARE_KEYS) if (p.c[k] > 0) p.c[k] = Math.max(0, p.c[k] - dt);
  }
  // animals that make things
  for (const bid of ['coop', 'cowbarn', 'pigpen', 'meadow']) {
    const b = S.b[bid]; if (!b || !b.worker) continue;
    const a = ANIMALS[B[bid].animal];
    b.acc += dt * herd(bid) * kittyBoost(bid) / a.period;
    while (b.acc >= 1) { b.acc -= 1; addItem(a.product); if (live) emit('pop', { b: bid, icon: ITEMS[a.product].icon }); }
  }
  // bunny visitors
  const h = S.b.hutch;
  if (h && h.worker) {
    h.acc += dt * herd('hutch') * kittyBoost('hutch') / ANIMALS.bunny.period;
    while (h.acc >= 1) { h.acc -= 1; earn(ANIMALS.bunny.coins); if (live) emit('pop', { b: 'hutch', icon: '💗', coins: ANIMALS.bunny.coins }); }
  }
  // farm stand sells
  const st = S.b.stand;
  if (st.worker) {
    st.acc += dt * cap('stand') * kittyBoost('stand');
    let guard = 0;
    while (st.acc >= 1 && guard++ < 200) {
      const item = pickToSell();
      if (!item) { st.acc = Math.min(st.acc, 1); break; }
      st.acc -= 1;
      S.inv[item]--; S.stats.sold++; earn(ITEMS[item].price);
      if (live) emit('pop', { b: 'stand', icon: ITEMS[item].icon, coins: ITEMS[item].price });
    }
  }
  // workshops
  for (const wid of ['kitchen', 'knitting', 'bakery']) {
    const w = S.b[wid]; if (!w || !w.worker) continue;
    const rec = selectedRecipe(wid); if (!rec) continue;
    if (!w.busy) {
      if (!Object.entries(rec.need).every(([it, n]) => have(it) >= n)) continue;
      for (const [it, n] of Object.entries(rec.need)) S.inv[it] -= n;
      w.busy = rec.out; w.acc = 0;
    }
    w.acc += dt * cap(wid) * kittyBoost(wid) / rec.time;
    if (w.acc >= 1) {
      addItem(w.busy); if (live) emit('pop', { b: wid, icon: ITEMS[w.busy].icon });
      w.busy = null; w.acc = 0;
    }
  }
  // horses plow, the farmer kitty plants and picks
  if (S.b.fields) {
    const f = S.b.fields;
    while (S.plots.length < cap('fields')) S.plots.push({ s: 'empty', crop: null, t: 0 });
    const hb = S.b.horsebarn;
    if (hb && hb.n > 0) {
      // a Horse & Farm Hand kitty on the fields gets the horses going faster too
      hb.acc += dt * herd('horsebarn') * (skilled('fields') ? SKILL_BONUS : 1) / ANIMALS.horse.period;
      while (hb.acc >= 1) {
        const p = S.plots.find(p => p.s === 'empty');
        if (!p) { hb.acc = Math.min(hb.acc, 1); break; }
        hb.acc -= 1; p.s = 'plowed';
        if (live) emit('pop', { b: 'horsebarn', icon: '🟫' });
      }
    }
    for (const p of S.plots) {
      if (p.s === 'growing') { p.t -= dt; if (p.t <= 0) { p.s = 'ready'; p.t = 0; } }
    }
    if (f.worker) {
      f.acc += dt * kittyBoost('fields') / 2; // one farm chore every 2 seconds
      while (f.acc >= 1) {
        f.acc -= 1;
        const ready = S.plots.find(p => p.s === 'ready');
        if (ready) { harvest(ready, live); continue; }
        const plowed = S.plots.find(p => p.s === 'plowed');
        if (plowed) { plant(plowed); continue; }
        f.acc = 0; break;
      }
    }
  }
  if (live) raidTick(dt);
}

function pickToSell() {
  let best = null;
  for (const it of ITEM_ORDER) {
    if (have(it) > reserve(it) && (!best || ITEMS[it].price > ITEMS[best].price)) best = it;
  }
  return best;
}

function plant(p) {
  const crop = cropUnlocked(S.crop) ? S.crop : 'wheat';
  p.s = 'growing'; p.crop = crop; p.t = CROPS[crop].grow;
}
function harvest(p, live = true) {
  const n = 2;
  addItem(p.crop, n);
  if (live) emit('pop', { b: 'fields', icon: ITEMS[p.crop].icon });
  p.s = 'empty'; p.crop = null; p.t = 0;
}

// ---------- player actions (return true when something changed) ----------
function spend(n) { if (S.coins < n) { emit('toast', { text: 'Not enough coins yet! 🪙' }); return false; } S.coins -= n; return true; }

function buyAnimal(bid) {
  const b = S.b[bid];
  if (b.n >= cap(bid)) { emit('toast', { text: 'It is full! Make it bigger first.' }); return false; }
  if (!spend(animalCost(bid))) return false;
  b.n++;
  syncPets(bid);
  if (bid === 'doghouse') autoPlaceDogs();
  emit('sound', { kind: 'buy' });
  emit('toast', { text: `Meet ${b.pets[b.pets.length - 1].name} the ${ANIMALS[B[bid].animal].name.toLowerCase()}! ${ANIMALS[B[bid].animal].icon}` });
  return true;
}

function upgrade(bid) {
  const c = upCost(bid); if (c == null || !spend(c)) return false;
  S.b[bid].lvl++;
  emit('sound', { kind: 'buy' });
  emit('toast', { text: `${B[bid].name} is bigger! ⭐` });
  return true;
}

function build(bid) {
  if (S.b[bid] || !unlocked(bid) || !spend(B[bid].build)) return false;
  const def = B[bid];
  const o = { lvl: 1, acc: 0 };
  if (def.kind === 'animal') o.n = 1;
  if (def.worker) o.worker = null;
  S.b[bid] = o;
  syncPets(bid);
  if (bid === 'doghouse') autoPlaceDogs();
  if (def.kind === 'workshop') S.recipe[bid] = (recipesFor(bid)[0] || {}).out;
  emit('sound', { kind: 'build' });
  emit('toast', { text: `You built the ${def.name}! 🎉` });
  return true;
}

function sell(item, n) {
  n = Math.min(n, have(item)); if (n <= 0) return false;
  S.inv[item] -= n; S.stats.sold += n; earn(n * ITEMS[item].price);
  emit('sound', { kind: 'coin' });
  return true;
}

function adopt(k) {
  const no = adoptBlock(); if (no) { emit('toast', { text: no }); return false; }
  if (!spend(hireCost())) return false;
  S.kitties.push(k);
  emit('sound', { kind: 'meow' });
  emit('toast', { text: `Welcome to the ranch, ${k.name}! 😺` });
  return true;
}

function assign(kid, bid) {
  const k = kittyById(kid); if (!k) return false;
  if (k.job && S.b[k.job]) S.b[k.job].worker = null;
  if (bid) {
    const old = S.b[bid].worker;
    if (old && old !== kid) { const ok = kittyById(old); if (ok) ok.job = null; }
    S.b[bid].worker = kid;
  }
  k.job = bid;
  emit('sound', { kind: 'meow' });
  return true;
}

function renameKitty(kid, name) {
  const k = kittyById(kid); name = (name || '').trim().slice(0, 16);
  if (!k || !name) return false;
  k.name = name; return true;
}
function renamePet(bid, pid, name) {
  const p = petById(bid, pid); name = (name || '').trim().slice(0, 16);
  if (!p || !name) return false;
  p.name = name; return true;
}

// Pet, brush or feed one animal. Each care fills a heart for a while.
function care(bid, pid, kind) {
  const p = petById(bid, pid); if (!p || !CARE[kind]) return false;
  const was = heartsOf(p);
  p.c[kind] = CARE[kind].time;
  if (kind === 'pet') pet(bid);
  else emit('pop', { b: bid, icon: kind === 'feed' ? ANIMALS[B[bid].animal].food : '✨' });
  emit('sound', { kind: kind === 'pet' ? 'pop' : kind === 'brush' ? 'brush' : 'munch' });
  if (was < 3 && heartsOf(p) === 3) emit('toast', { text: `${p.name} is super happy! ❤️❤️❤️` });
  return true;
}

// Kitty Computer: an online class teaches a kitty a new skill.
function learnSkill(kid, skill) {
  const k = kittyById(kid); if (!k || !SKILLS[skill] || k.skill === skill) return false;
  if (!spend(CERT_COST)) return false;
  k.skill = skill; S.stats.certs++;
  emit('sound', { kind: 'build' });
  return true;
}

// Petting an animal nudges its building along. Taps are fun, not a cheat.
function pet(bid) {
  const b = S.b[bid]; if (!b) return;
  if (bid === 'hutch') { earn(1); emit('pop', { b: bid, icon: '💗', coins: 1 }); return; }
  const a = ANIMALS[B[bid].animal];
  if (!a || !a.product) { emit('pop', { b: bid, icon: '💗' }); return; }
  b.acc = (b.acc || 0) + 0.34;
  if (b.acc >= 1) { b.acc -= 1; addItem(a.product); emit('pop', { b: bid, icon: ITEMS[a.product].icon }); }
  else emit('pop', { b: bid, icon: '💗' });
}

function tapPlot(i) {
  const p = S.plots[i]; if (!p) return;
  if (p.s === 'ready') harvest(p);
  else if (p.s === 'plowed') plant(p);
  else if (p.s === 'empty') emit('toast', { text: 'A horse needs to plow it first 🐴' });
}

function claimGoal() {
  const g = GOALS[S.goal]; if (!g || !g.done(S)) return false;
  earn(g.reward); S.goal++;
  emit('sound', { kind: 'build' });
  emit('toast', { text: `Goal done! +${g.reward} 🪙` });
  return true;
}

// Catch up after the app was closed or paused. No raids while away.
function catchUp(seconds) {
  seconds = Math.min(seconds, OFFLINE_CAP);
  if (seconds < 5) return null;
  const before = { coins: S.coins, made: { ...S.stats.made } };
  let left = seconds;
  while (left > 0) { const step = Math.min(1, left); tick(step, false); left -= step; }
  const made = {};
  for (const [it, n] of Object.entries(S.stats.made)) { const d = n - (before.made[it] || 0); if (d > 0) made[it] = d; }
  return { seconds, coins: Math.round(S.coins - before.coins), made };
}
