(function (global) {
  'use strict';

  const W = global.Woodland;
  const E = W.Engine;
  const SAVE_KEY = 'woodland_strip_rpg_save_v1';

  const rng = E.makeRng(Date.now() & 0xffffffff);
  let state;

  function loadGame() {
    const now = Date.now();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        state = E.sanitizeSave(JSON.parse(raw), now);
        const offline = E.applyOfflineProgress(state, now);
        if (offline && offline.gold > 0) {
          const banner = document.getElementById('offline-banner');
          const txt = document.getElementById('offline-text');
          const mins = Math.max(1, Math.round(offline.seconds / 60));
          txt.textContent = `Welcome back! While away (${mins}m at W${offline.wave}): +${offline.gold}g`;
          banner.classList.remove('hidden');
        }
        return;
      }
    } catch (_e) {
      // Ignore corrupt save and start fresh
    }
    state = E.createInitialState(Date.now() & 0xffffffff, now);
    E.startWave(state, 1);
  }

  function saveGame() {
    try {
      const payload = E.serializeState(state, Date.now());
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (_e) {
      // Ignore storage quota errors
    }
  }

  loadGame();

  const canvas = document.getElementById('game-canvas');
  const renderer = W.Renderer.createRenderer(canvas);
  const ui = W.UI.createUI(() => state, handleAction);

  function handleAction(action, payload) {
    let changed = false;
    if (action === 'toggleAutoAdv') {
      state.autoAdvance = !state.autoAdvance;
      changed = true;
    } else if (action === 'toggleAutoBoss') {
      state.autoRetryBoss = !state.autoRetryBoss;
      changed = true;
    } else if (action === 'unlockHero') {
      changed = E.unlockHero(state, payload);
    } else if (action === 'upgradeHero') {
      changed = E.upgradeHero(state, payload);
    } else if (action === 'equipItem') {
      changed = E.equipItem(state, payload);
    } else if (action === 'salvageItem') {
      changed = E.salvageItem(state, payload);
    } else if (action === 'temperEquipped') {
      changed = E.temperEquipped(state, payload);
    } else if (action === 'craftItem') {
      changed = Boolean(E.craftItem(state, rng));
    } else if (action === 'investSkill') {
      changed = E.investSkill(state, payload.heroId, payload.skillId);
    } else if (action === 'campfireRest') {
      changed = E.campfireRest(state) > 0;
    } else if (action === 'buyRelic') {
      changed = E.buyRelic(state, payload);
    }
    if (changed) {
      ui.renderAll(state);
      saveGame();
    }
  }

  // Click handler for glowing chests & tea potions inside the strip
  canvas.addEventListener('click', (ev) => {
    if (!state.activeChest) return;
    const rect = canvas.getBoundingClientRect();
    const vx = ((ev.clientX - rect.left) / rect.width) * renderer.VW;
    const vy = ((ev.clientY - rect.top) / rect.height) * renderer.VH;
    const chestX = state.activeChest.x * (renderer.VW / 384);
    if (Math.abs(vx - chestX) <= 26 && Math.abs(vy - (renderer.GROUND_Y - 8)) <= 28) {
      E.claimChest(state);
      ui.renderTopBar(state);
      saveGame();
    }
  });

  document.getElementById('btn-offline-ok').addEventListener('click', () => {
    document.getElementById('offline-banner').classList.add('hidden');
  });

  document.getElementById('btn-export').addEventListener('click', () => {
    const code = btoa(JSON.stringify(E.serializeState(state, Date.now())));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => alert('Save code copied to clipboard!')).catch(() => prompt('Copy save code:', code));
    } else {
      prompt('Copy save code:', code);
    }
  });

  document.getElementById('btn-import').addEventListener('click', () => {
    const code = prompt('Paste save code:');
    if (!code) return;
    try {
      const parsed = JSON.parse(atob(code.trim()));
      state = E.sanitizeSave(parsed, Date.now());
      ui.renderAll(state);
      saveGame();
      alert('Save imported!');
    } catch (_e) {
      alert('Invalid save code.');
    }
  });

  let lastTs = performance.now();
  let uiTimer = 0;
  let saveTimer = 0;

  function frame(ts) {
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;

    E.step(state, dt, rng);
    renderer.render(state, dt, ts / 1000);

    uiTimer += dt;
    if (uiTimer >= 0.25) {
      uiTimer = 0;
      ui.renderAll(state);
    }

    saveTimer += dt;
    if (saveTimer >= 10) {
      saveTimer = 0;
      saveGame();
    }

    requestAnimationFrame(frame);
  }

  window.addEventListener('beforeunload', saveGame);
  ui.renderAll(state);
  requestAnimationFrame(frame);
})(window);
