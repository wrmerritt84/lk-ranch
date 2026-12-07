// LK Ranch: coyote defense. Coyotes walk the trail toward the chicken coop.
// Guard dogs on the dog spots bark them away; Lucy can tap coyotes to shoo them too.
// Coyotes never get hurt: when they lose their courage they run home.

const SEGS = [];
let PATH_LEN = 0;
for (let i = 1; i < DEF_PATH.length; i++) {
  const [x1, y1] = DEF_PATH[i - 1], [x2, y2] = DEF_PATH[i];
  const len = Math.hypot(x2 - x1, y2 - y1);
  SEGS.push({ x1, y1, x2, y2, len, start: PATH_LEN });
  PATH_LEN += len;
}
function pathPos(d) {
  d = Math.max(0, Math.min(PATH_LEN, d));
  for (const s of SEGS) {
    if (d <= s.start + s.len) { const f = (d - s.start) / s.len; return [s.x1 + (s.x2 - s.x1) * f, s.y1 + (s.y2 - s.y1) * f]; }
  }
  return DEF_PATH[DEF_PATH.length - 1];
}

const DOG_RANGE = 24, DOG_COOLDOWN = 0.8, COYOTE_SPEED = 7;

function dogCount() { return S.b.doghouse ? S.b.doghouse.n : 0; }
// the dog on a spot is the dog house's dog in the same order; happy dogs bark faster
function dogHappy(spot) {
  const i = S.dogSpots.indexOf(spot);
  const p = S.b.doghouse && S.b.doghouse.pets && S.b.doghouse.pets[i];
  return p ? 1 + HEART_BONUS * heartsOf(p) : 1;
}
function autoPlaceDogs() {
  S.dogSpots = (S.dogSpots || []).filter(i => i < DEF_SPOTS.length);
  const order = [3, 2, 5, 1, 6, 4, 0, 7]; // the spots that cover the most trail first
  for (const i of order) {
    if (S.dogSpots.length >= dogCount()) break;
    if (!S.dogSpots.includes(i)) S.dogSpots.push(i);
  }
}
function tapSpot(i) {
  const at = S.dogSpots.indexOf(i);
  if (at >= 0) { S.dogSpots.splice(at, 1); return; }
  if (S.dogSpots.length < dogCount()) { S.dogSpots.push(i); emit('sound', { kind: 'woof' }); }
  else if (dogCount() === 0) emit('toast', { text: 'Build a Dog House to get guard dogs 🐕' });
  else emit('toast', { text: 'All your dogs are out. Tap a dog to move it.' });
}

function raidsActive() { return (S.b.coop.n >= 5) || S.stats.raids > 0; }

function startRaid() {
  const num = S.stats.raids + 1;
  const dogs = S.dogSpots.map(spot => {
    const fed = have('bacon') > 0;
    if (fed) S.inv.bacon--;
    return { spot, fed, cd: 0, bark: 0 };
  });
  S.raid = {
    num, toSpawn: Math.min(2 + Math.floor(num / 2), 16), spawnT: 1,
    hp: 3 + Math.floor(num / 4), coyotes: [], dogs, chased: 0, took: 0, coins: 0, t: 0,
  };
  emit('raid', {});
  emit('sound', { kind: 'howl' });
}

function raidTick(dt) {
  if (!S.raid) {
    if (!raidsActive()) return;
    S.nextRaid -= dt;
    if (S.nextRaid <= 0) startRaid();
    return;
  }
  const R = S.raid;
  R.t += dt;
  // a dog moved mid-raid keeps its own fed/hungry status; a newly placed dog gets to eat
  for (const spot of S.dogSpots) if (!R.dogs.find(d => d.spot === spot)) {
    const fed = have('bacon') > 0; if (fed) S.inv.bacon--;
    R.dogs.push({ spot, fed, cd: 0, bark: 0 });
  }
  R.dogs = R.dogs.filter(d => S.dogSpots.includes(d.spot));

  if (R.toSpawn > 0) {
    R.spawnT -= dt;
    if (R.spawnT <= 0) {
      R.coyotes.push({ d: 0, hp: R.hp, max: R.hp, flee: false, stun: 0, hit: 0, x: 50, y: -6, id: Math.random() });
      R.toSpawn--; R.spawnT = 1.6;
    }
  }
  for (const c of R.coyotes) {
    c.hit = Math.max(0, c.hit - dt);
    if (c.flee) { c.d -= dt * COYOTE_SPEED * 3; }
    else if (c.stun > 0) { c.stun -= dt; }
    else c.d += dt * COYOTE_SPEED;
    [c.x, c.y] = pathPos(c.d);
    if (!c.flee && c.d >= PATH_LEN) {
      c.flee = true; c.stole = true;
      if (S.b.coop.n > 1) { loseAnimal('coop'); R.took++; emit('toast', { text: 'A coyote took a chicken! 😿' }); }
      else emit('toast', { text: 'A coyote snuck in, but your last chicken hid! 🐔' });
    }
  }
  for (const d of R.dogs) {
    d.cd -= dt; d.bark = Math.max(0, d.bark - dt);
    if (d.cd > 0) continue;
    const [sx, sy] = DEF_SPOTS[d.spot];
    // bark at the coyote closest to the coop
    let target = null;
    for (const c of R.coyotes) {
      if (c.flee || Math.hypot(c.x - sx, c.y - sy) > DOG_RANGE) continue;
      if (!target || c.d > target.d) target = c;
    }
    if (target) { scare(target, d.fed ? 2 : 1); d.cd = DOG_COOLDOWN / dogHappy(d.spot); d.bark = 0.35; d.tx = target.x; d.ty = target.y; }
  }
  R.coyotes = R.coyotes.filter(c => !(c.flee && c.d <= 0));
  if (R.toSpawn === 0 && R.coyotes.length === 0) endRaid();
}

function scare(c, power) {
  if (c.flee) return;
  c.hp -= power; c.hit = 0.25; c.stun = 0.25;
  if (c.hp <= 0) {
    c.flee = true;
    const coins = 5 + S.raid.num;
    S.raid.chased++; S.raid.coins += coins; S.stats.coyotes++; earn(coins);
    emit('sound', { kind: 'woof' });
  }
}

function tapCoyote(x, y) {
  if (!S.raid) return false;
  let hit = null, best = 9;
  for (const c of S.raid.coyotes) {
    if (c.flee) continue;
    const dist = Math.hypot(c.x - x, c.y - y);
    if (dist < best) { best = dist; hit = c; }
  }
  if (hit) { scare(hit, 1); emit('sound', { kind: 'pop' }); return true; }
  return false;
}

function endRaid() {
  const R = S.raid;
  S.stats.raids++;
  S.raid = null;
  S.nextRaid = 150 + Math.random() * 120;
  const msg = R.took === 0
    ? `Ranch saved! You chased off ${R.chased} coyote${R.chased === 1 ? '' : 's'}. +${R.coins} 🪙`
    : `Coyotes gone. They took ${R.took} chicken${R.took === 1 ? '' : 's'}. More dogs will help! 🐕`;
  emit('raidEnd', { text: msg });
}

// ---------- drawing ----------
function drawDefense(cv) {
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const sx = W / 100, sy = H / 100;
  const px = x => x * sx, py = y => y * sy;
  const u = Math.min(sx, sy);
  ctx.clearRect(0, 0, W, H);
  // grass
  ctx.fillStyle = '#bfe3a4'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#5f9e5a';
  ctx.font = `${7 * u}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [x, y] of [[10, 4], [24, 2], [76, 3], [90, 6], [64, 8]]) ctx.fillText('🌲', px(x), py(y));
  // trail
  ctx.strokeStyle = '#d8b98a'; ctx.lineWidth = 9 * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); DEF_PATH.forEach(([x, y], i) => i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))); ctx.stroke();
  ctx.strokeStyle = '#e8d2ab'; ctx.lineWidth = 5 * u; ctx.stroke();
  // coop
  ctx.font = `${12 * u}px sans-serif`; ctx.fillText('🛖', px(50), py(94));
  ctx.font = `${5 * u}px sans-serif`;
  const chick = Math.min(S.b.coop.n, 6);
  for (let i = 0; i < chick; i++) ctx.fillText('🐔', px(30 + i * 8 + (i >= 3 ? 16 : 0)), py(97));
  // dog spots
  const R = S.raid;
  DEF_SPOTS.forEach(([x, y], i) => {
    const on = S.dogSpots.includes(i);
    if (on && R) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(px(x), py(y), DOG_RANGE * u, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = on ? '#fff3d6' : 'rgba(255,255,255,0.55)';
    ctx.strokeStyle = on ? '#e3a64b' : '#8fbf7a'; ctx.lineWidth = 0.8 * u;
    ctx.beginPath(); ctx.arc(px(x), py(y), 6 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (on) {
      const dog = R && R.dogs.find(d => d.spot === i);
      ctx.font = `${8 * u}px sans-serif`; ctx.fillText('🐕', px(x), py(y) - (dog && dog.bark ? 1.2 * u : 0));
      if (dog && dog.bark) {
        ctx.font = `bold ${3.6 * u}px sans-serif`; ctx.fillStyle = '#c0392b';
        ctx.fillText('WOOF!', px(x), py(y) - 8 * u);
      }
      if (dog) { ctx.font = `${3.6 * u}px sans-serif`; ctx.fillText(dog.fed ? '🥓' : '💤', px(x) + 5 * u, py(y) + 4 * u); }
    } else {
      ctx.fillStyle = '#6a9a58'; ctx.font = `bold ${5 * u}px sans-serif`; ctx.fillText('+', px(x), py(y));
    }
  });
  // coyotes
  if (R) for (const c of R.coyotes) {
    ctx.save();
    ctx.translate(px(c.x), py(c.y));
    if (c.flee) ctx.scale(-1, 1);
    ctx.globalAlpha = c.hit ? 0.6 : 1;
    ctx.font = `${8 * u}px sans-serif`; ctx.fillText('🐺', 0, 0);
    ctx.restore();
    if (c.flee) { ctx.font = `${3.5 * u}px sans-serif`; ctx.fillText('💨', px(c.x) + 5 * u, py(c.y)); continue; }
    // courage bar
    const w = 9 * u, f = c.hp / c.max;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(px(c.x) - w / 2, py(c.y) - 6 * u, w, 1.4 * u);
    ctx.fillStyle = '#f0a43a'; ctx.fillRect(px(c.x) - w / 2, py(c.y) - 6 * u, w * f, 1.4 * u);
  }
}
