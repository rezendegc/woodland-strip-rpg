(function (global) {
  'use strict';

  const W = global.Woodland = global.Woodland || {};
  const D = W.Data;
  const E = W.Engine;

  function fmtNum(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k';
    return Math.floor(n).toLocaleString();
  }

  function fmtItemStat(item) {
    const eff = E.getItemEffectiveStats(item);
    const parts = [];
    if (eff.atk > 0) parts.push('+' + eff.atk + ' ATK');
    if (eff.hp > 0) parts.push('+' + eff.hp + ' HP');
    if (eff.goldPct > 0) parts.push('+' + Math.round(eff.goldPct * 100) + '% Gold');
    if (eff.critPct > 0) parts.push('+' + Math.round(eff.critPct * 100) + '% Crit');
    if (eff.hastePct > 0) parts.push('+' + Math.round(eff.hastePct * 100) + '% Haste');
    return parts.join(' · ') || 'Cozy trinket';
  }

  function rarityColor(id) {
    const r = D.RARITIES.find((x) => x.id === id);
    return r ? r.color : '#9e9a8d';
  }

  // Computes a lightweight structural signature of the active tab so we only
  // rebuild DOM nodes when items/unlocks/levels actually change — NEVER on the
  // 250ms tick — so button clicks are never dropped mid-press.
  function tabSignature(state, tab) {
    if (tab === 'party') {
      return D.HEROES.map((d) => {
        const h = state.heroes[d.id];
        return d.id + ':' + (h.unlocked ? 1 : 0) + ':' + h.level;
      }).join('|');
    }
    if (tab === 'bag') {
      const eq = ['weapon', 'armor', 'charm'].map((s) => {
        const it = state.equipped[s];
        return it ? it.id + ':' + (it.forgeLvl || 0) : '_';
      }).join(',');
      const bag = state.bag.map((it) => it.id).join(',');
      return eq + '|' + bag;
    }
    if (tab === 'forge') {
      const eq = ['weapon', 'armor', 'charm'].map((s) => {
        const it = state.equipped[s];
        return it ? it.id + ':' + (it.forgeLvl || 0) : '_';
      }).join(',');
      return eq + '|' + state.highestWave + '|' + (state.bag.length >= D.CAPS.BAG_SIZE ? 'full' : 'ok');
    }
    if (tab === 'skills') {
      const u = D.HEROES.map((d) => (state.heroes[d.id].unlocked ? '1' : '0')).join('');
      const pts = D.HEROES.map((d) => d.skills.map((s) => state.skills[d.id][s.id] || 0).join(',')).join(';');
      return u + '|' + state.skillPoints + '|' + state.totalSkillPointsEarned + '|' + pts;
    }
    return state.prestigeCount + '|' + state.highestWave + '|' + D.RELICS.map((r) => state.relics[r.id] || 0).join(',');
  }

  function createUI(getState, onAction) {
    let activeTab = 'party';
    let drawerOpen = true;
    let lastSig = '';
    let lastRenderedTab = '';

    const elBiome = document.getElementById('biome-name');
    const elWave = document.getElementById('wave-label');
    const elGold = document.getElementById('gold-label');
    const elMat = document.getElementById('mat-label');
    const elEmber = document.getElementById('ember-label');
    const elBest = document.getElementById('best-label');
    const elBagCount = document.getElementById('bag-count');
    const elSpCount = document.getElementById('sp-count');
    const elTabBody = document.getElementById('tab-body');
    const elDrawer = document.getElementById('drawer');
    const btnAutoAdv = document.getElementById('btn-auto-adv');
    const btnAutoBoss = document.getElementById('btn-auto-boss');
    const btnDrawer = document.getElementById('btn-drawer');

    // Single delegated click listener on the tab body so buttons never lose handlers
    elTabBody.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-action]');
      if (!btn || btn.disabled) return;
      const action = btn.dataset.action;
      if (action === 'investSkill') {
        onAction(action, { heroId: btn.dataset.hero, skillId: btn.dataset.skill });
      } else {
        onAction(action, btn.dataset.arg);
      }
    });

    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
        renderDrawer(getState(), true);
      });
    });

    btnDrawer.addEventListener('click', () => {
      drawerOpen = !drawerOpen;
      elDrawer.classList.toggle('collapsed', !drawerOpen);
      btnDrawer.textContent = drawerOpen ? '▼' : '▲';
      if (drawerOpen) renderDrawer(getState(), true);
    });

    btnAutoAdv.addEventListener('click', () => onAction('toggleAutoAdv'));
    btnAutoBoss.addEventListener('click', () => onAction('toggleAutoBoss'));

    function renderTopBar(state) {
      const { biome, cycle } = E.getBiomeForWave(state.wave);
      elBiome.textContent = biome.name + (cycle > 0 ? ' T' + (cycle + 1) : '');
      elWave.textContent = (state.wave % 10 === 0 ? 'BOSS ' : '') + 'W' + state.wave;
      elGold.textContent = fmtNum(state.gold) + 'g';
      elMat.textContent = state.timber + 'T · ' + state.shards + 'S';
      elEmber.textContent = state.embers + 'E';
      elBest.textContent = 'Best: W' + state.highestWave + ' · Kills: ' + fmtNum(state.kills);
      elBagCount.textContent = state.bag.length;
      elSpCount.textContent = state.skillPoints;
      btnAutoAdv.classList.toggle('active', state.autoAdvance);
      btnAutoBoss.classList.toggle('active', state.autoRetryBoss);
    }

    function buildParty(state) {
      const bonuses = E.getPartyBonuses(state);
      elTabBody.innerHTML = '';
      D.HEROES.forEach((def) => {
        const h = state.heroes[def.id];
        const card = document.createElement('div');
        card.className = 'card';
        if (!h.unlocked) {
          card.innerHTML = `
            <div class="card-col">
              <div class="card-title">${def.name} <span class="card-sub">(${def.role})</span></div>
              <div class="card-sub">Locked companion · marches in strip</div>
            </div>
            <button class="mini-btn" data-action="unlockHero" data-arg="${def.id}" ${state.gold < def.unlockCost ? 'disabled' : ''}>Unlock ${fmtNum(def.unlockCost)}g</button>
          `;
        } else {
          const st = E.computeHeroStats(state, def, bonuses);
          const cost = E.getHeroUpgradeCost(def, h.level);
          card.innerHTML = `
            <div class="card-col">
              <div class="card-title">${def.name} Lv.${h.level} <span class="card-sub">· ${def.role}</span></div>
              <div class="card-sub" data-stat="${def.id}">HP ${fmtNum(h.hp)}/${fmtNum(st.maxHp)} · ATK ${fmtNum(st.atk)} · ${(1 / st.interval).toFixed(2)}/s</div>
            </div>
            <button class="mini-btn" data-action="upgradeHero" data-arg="${def.id}" ${state.gold < cost ? 'disabled' : ''}>Lv+ (${fmtNum(cost)}g)</button>
          `;
        }
        elTabBody.appendChild(card);
      });
    }

    function patchParty(state) {
      const bonuses = E.getPartyBonuses(state);
      D.HEROES.forEach((def) => {
        const h = state.heroes[def.id];
        if (!h.unlocked) {
          const btn = elTabBody.querySelector(`button[data-action="unlockHero"][data-arg="${def.id}"]`);
          if (btn) btn.disabled = state.gold < def.unlockCost;
        } else {
          const st = E.computeHeroStats(state, def, bonuses);
          const cost = E.getHeroUpgradeCost(def, h.level);
          const statEl = elTabBody.querySelector(`[data-stat="${def.id}"]`);
          if (statEl) statEl.textContent = `HP ${fmtNum(h.hp)}/${fmtNum(st.maxHp)} · ATK ${fmtNum(st.atk)} · ${(1 / st.interval).toFixed(2)}/s`;
          const btn = elTabBody.querySelector(`button[data-action="upgradeHero"][data-arg="${def.id}"]`);
          if (btn) btn.disabled = state.gold < cost;
        }
      });
    }

    function buildBag(state) {
      elTabBody.innerHTML = '';
      const eq = document.createElement('div');
      eq.className = 'equip-grid';
      ['weapon', 'armor', 'charm'].forEach((slot) => {
        const it = state.equipped[slot];
        const box = document.createElement('div');
        box.className = 'equip-slot';
        box.innerHTML = it
          ? `<div class="card-title"><span class="rarity-dot" style="background:${rarityColor(it.rarity)}"></span>${slot.toUpperCase()}</div>
             <div>${it.name} ${it.forgeLvl ? '+' + it.forgeLvl : ''}</div>
             <div class="card-sub">${fmtItemStat(it)}</div>`
          : `<div class="card-title">${slot.toUpperCase()}</div><div class="card-sub">Empty</div>`;
        eq.appendChild(box);
      });
      elTabBody.appendChild(eq);

      if (state.bag.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty';
        empty.textContent = 'Bag empty (0/' + D.CAPS.BAG_SIZE + '). Defeat foes & bosses for drops!';
        elTabBody.appendChild(empty);
        return;
      }

      const capRow = document.createElement('div');
      capRow.className = 'card-sub';
      capRow.textContent = 'Bag: ' + state.bag.length + '/' + D.CAPS.BAG_SIZE + ' (overflow auto-salvages)';
      elTabBody.appendChild(capRow);

      state.bag.forEach((it) => {
        const rDef = D.RARITIES.find((r) => r.id === it.rarity) || D.RARITIES[0];
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
          <div class="card-col">
            <div class="card-title"><span class="rarity-dot" style="background:${rDef.color}"></span>${it.name} <span class="card-sub">(${it.slot} Lv.${it.level}${it.forgeLvl ? ' +' + it.forgeLvl : ''})</span></div>
            <div class="card-sub">${fmtItemStat(it)}</div>
          </div>
          <div class="row-btns">
            <button class="mini-btn" data-action="equipItem" data-arg="${it.id}">Equip</button>
            <button class="mini-btn secondary" data-action="salvageItem" data-arg="${it.id}">+${rDef.timber}T${rDef.shards ? '/' + rDef.shards + 'S' : ''}</button>
          </div>
        `;
        elTabBody.appendChild(card);
      });
    }

    function buildForge(state) {
      elTabBody.innerHTML = '';
      ['weapon', 'armor', 'charm'].forEach((slot) => {
        const it = state.equipped[slot];
        const card = document.createElement('div');
        card.className = 'card';
        if (!it) {
          card.innerHTML = `<div class="card-col"><div class="card-title">Temper ${slot}</div><div class="card-sub">Equip a ${slot} first</div></div>`;
        } else if ((it.forgeLvl || 0) >= D.CAPS.MAX_FORGE_LEVEL) {
          card.innerHTML = `<div class="card-col"><div class="card-title">${it.name} +${it.forgeLvl}</div><div class="card-sub">Max temper reached</div></div>`;
        } else {
          const cost = E.getTemperCost(it);
          const can = state.timber >= cost.timber && state.shards >= cost.shards && state.gold >= cost.gold;
          card.innerHTML = `
            <div class="card-col">
              <div class="card-title">Temper ${it.name} (+${it.forgeLvl || 0} → +${(it.forgeLvl || 0) + 1})</div>
              <div class="card-sub">${cost.timber}T · ${cost.shards}S · ${fmtNum(cost.gold)}g</div>
            </div>
            <button class="mini-btn" data-action="temperEquipped" data-arg="${slot}" ${can ? '' : 'disabled'}>Temper</button>
          `;
        }
        elTabBody.appendChild(card);
      });

      const cc = E.getCraftCost(state.highestWave);
      const canCraft = state.bag.length < D.CAPS.BAG_SIZE && state.timber >= cc.timber && state.shards >= cc.shards && state.gold >= cc.gold;
      const craftCard = document.createElement('div');
      craftCard.className = 'card';
      craftCard.innerHTML = `
        <div class="card-col">
          <div class="card-title">Craft Random Gear (Lv.${state.highestWave})</div>
          <div class="card-sub">${cc.timber}T · ${cc.shards}S · ${fmtNum(cc.gold)}g</div>
        </div>
        <button class="mini-btn warn" data-action="craftItem" ${canCraft ? '' : 'disabled'}>Craft</button>
      `;
      elTabBody.appendChild(craftCard);
    }

    function patchForge(state) {
      ['weapon', 'armor', 'charm'].forEach((slot) => {
        const btn = elTabBody.querySelector(`button[data-action="temperEquipped"][data-arg="${slot}"]`);
        const it = state.equipped[slot];
        if (!btn || !it) return;
        const cost = E.getTemperCost(it);
        btn.disabled = !(state.timber >= cost.timber && state.shards >= cost.shards && state.gold >= cost.gold);
      });
      const craftBtn = elTabBody.querySelector('button[data-action="craftItem"]');
      if (craftBtn) {
        const cc = E.getCraftCost(state.highestWave);
        craftBtn.disabled = !(state.bag.length < D.CAPS.BAG_SIZE && state.timber >= cc.timber && state.shards >= cc.shards && state.gold >= cc.gold);
      }
    }

    function buildSkills(state) {
      elTabBody.innerHTML = '';
      const info = document.createElement('div');
      info.className = 'card-sub';
      info.dataset.xp = '1';
      const need = E.getXpForNextSp(state.totalSkillPointsEarned);
      info.textContent = `Skill Points: ${state.skillPoints}  |  Next SP: ${state.xp}/${need} XP`;
      elTabBody.appendChild(info);

      D.HEROES.forEach((def) => {
        const h = state.heroes[def.id];
        if (!h.unlocked) return;
        const grp = document.createElement('div');
        grp.className = 'skill-group';
        grp.innerHTML = `<div class="skill-header">${def.name}</div>`;
        def.skills.forEach((sk) => {
          const cur = state.skills[def.id][sk.id] || 0;
          const row = document.createElement('div');
          row.className = 'skill-row';
          row.innerHTML = `
            <div class="card-col">
              <div><strong>${sk.name}</strong> (${cur}/${sk.maxPts})</div>
              <div class="card-sub">${sk.desc}</div>
            </div>
            <button class="mini-btn" data-action="investSkill" data-hero="${def.id}" data-skill="${sk.id}" ${state.skillPoints <= 0 || cur >= sk.maxPts ? 'disabled' : ''}>+1</button>
          `;
          grp.appendChild(row);
        });
        elTabBody.appendChild(grp);
      });
    }

    function patchSkills(state) {
      const info = elTabBody.querySelector('[data-xp="1"]');
      if (info) {
        const need = E.getXpForNextSp(state.totalSkillPointsEarned);
        info.textContent = `Skill Points: ${state.skillPoints}  |  Next SP: ${state.xp}/${need} XP`;
      }
    }

    function buildCamp(state) {
      elTabBody.innerHTML = '';
      const pending = E.getPendingEmbers(state.highestWave);
      const canRest = pending >= 1 && state.runTime >= 60;
      const restCard = document.createElement('div');
      restCard.className = 'card';
      restCard.innerHTML = `
        <div class="card-col">
          <div class="card-title">Campfire Rest (Prestige)</div>
          <div class="card-sub">Reach W15+ to earn Embers. Gain now: <strong>+${pending}E</strong></div>
          <div class="card-sub">Resets wave, gold, gear &amp; hero levels. Keeps Embers &amp; Relics.</div>
        </div>
        <button class="mini-btn warn" data-action="campfireRest" ${canRest ? '' : 'disabled'}>Rest +${pending}E</button>
      `;
      elTabBody.appendChild(restCard);

      D.RELICS.forEach((rel) => {
        const lv = state.relics[rel.id] || 0;
        const cost = E.getRelicCost(rel, lv);
        const maxed = lv >= rel.maxLvl;
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
          <div class="card-col">
            <div class="card-title">${rel.name} (${lv}/${rel.maxLvl})</div>
            <div class="card-sub">${rel.desc}</div>
          </div>
          <button class="mini-btn" data-action="buyRelic" data-arg="${rel.id}" ${maxed || state.embers < cost ? 'disabled' : ''}>${maxed ? 'MAX' : cost + 'E'}</button>
        `;
        elTabBody.appendChild(card);
      });
    }

    function patchCamp(state) {
      const btn = elTabBody.querySelector('button[data-action="campfireRest"]');
      if (btn) {
        const pending = E.getPendingEmbers(state.highestWave);
        btn.disabled = !(pending >= 1 && state.runTime >= 60);
      }
      D.RELICS.forEach((rel) => {
        const rb = elTabBody.querySelector(`button[data-action="buyRelic"][data-arg="${rel.id}"]`);
        if (!rb) return;
        const lv = state.relics[rel.id] || 0;
        rb.disabled = lv >= rel.maxLvl || state.embers < E.getRelicCost(rel, lv);
      });
    }

    function renderDrawer(state, force) {
      if (!drawerOpen) return;
      const sig = tabSignature(state, activeTab);
      if (force || activeTab !== lastRenderedTab || sig !== lastSig) {
        lastRenderedTab = activeTab;
        lastSig = sig;
        if (activeTab === 'party') buildParty(state);
        else if (activeTab === 'bag') buildBag(state);
        else if (activeTab === 'forge') buildForge(state);
        else if (activeTab === 'skills') buildSkills(state);
        else buildCamp(state);
        return;
      }
      // Lightweight in-place patch (never replaces DOM buttons!)
      if (activeTab === 'party') patchParty(state);
      else if (activeTab === 'forge') patchForge(state);
      else if (activeTab === 'skills') patchSkills(state);
      else if (activeTab === 'camp') patchCamp(state);
    }

    return {
      renderTopBar,
      renderDrawer,
      renderAll(state, force) {
        renderTopBar(state);
        renderDrawer(state, force);
      }
    };
  }

  W.UI = { createUI };
})(window);
