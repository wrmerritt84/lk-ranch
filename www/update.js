// LK Ranch: keeps the phone on the newest version by itself, no button.
// On open (and when the app comes back after a while), it asks the download site
// which build is newest. If this one is older it shows "Updating..." and swaps in
// the new game; the ranch save stays because it lives in the phone's storage, not
// in the game files. No internet = no check, the game just plays.
const UPDATE_SITE = 'https://wrmerritt84.github.io/lk-ranch';
const RECHECK_MS = 30 * 60 * 1000;
let myVersion = { build: 0, shell: 0 };
let lastCheck = 0;
let updating = false;

function nativeUpdater() {
  const C = window.Capacitor;
  return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Updater ? C.Plugins.Updater : null;
}

function updateScreen(text, sub = '') {
  let el = document.getElementById('updating');
  if (!el) { el = document.createElement('div'); el.id = 'updating'; document.body.appendChild(el); }
  el.innerHTML = `<div class="upbox">${kittySVG(S.kitties[0] || { color: 0 }, 110)}<h2>${text}</h2><p>${sub}</p></div>`;
}
function hideUpdateScreen() { const el = document.getElementById('updating'); if (el) el.remove(); }

async function checkForUpdate() {
  const U = nativeUpdater();
  if (!U || updating) return; // only the phone app updates itself
  lastCheck = Date.now();
  let latest;
  try { latest = await (await fetch(`${UPDATE_SITE}/version.json?t=${Date.now()}`, { cache: 'no-store' })).json(); }
  catch (e) { return; } // offline: play the version we have
  if (!latest || !(latest.build > myVersion.build)) return;
  // already tried this exact build and are still behind: don't loop, try next open
  if (sessionStorage.getItem('lkranch.tried') === String(latest.build)) return;
  sessionStorage.setItem('lkranch.tried', String(latest.build));

  updating = true;
  save(); // the ranch is safe before anything changes
  try {
    if (latest.shell === myVersion.shell && latest.game) {
      updateScreen('Updating to the latest version...', 'Just a moment! Your ranch is saved. 😺');
      localStorage.setItem('lkranch.justUpdated', String(latest.build));
      await U.applyGame({ url: latest.game }); // the app reopens on the new version by itself
    } else if (latest.apk) {
      // the app itself changed: Android asks once, then the new app opens
      updateScreen('Getting the newest LK Ranch...', 'When the phone asks, tap <b>Update</b> or <b>Install</b>. Your ranch is saved. 😺');
      await U.install({ url: latest.apk });
      setTimeout(() => { hideUpdateScreen(); updating = false; }, 4000);
    } else { updating = false; }
  } catch (e) {
    // a failed update is not worth a scare: keep playing this version
    localStorage.removeItem('lkranch.justUpdated');
    hideUpdateScreen();
    updating = false;
  }
}

async function startUpdates() {
  try { myVersion = await (await fetch('version.json', { cache: 'no-store' })).json(); } catch (e) { /* very old copy: build 0 */ }
  const just = localStorage.getItem('lkranch.justUpdated');
  if (just) {
    localStorage.removeItem('lkranch.justUpdated');
    if (+just <= myVersion.build) toast('Updated to the newest version! 🎉');
  }
  checkForUpdate();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - lastCheck > RECHECK_MS) checkForUpdate();
  });
}
startUpdates();
