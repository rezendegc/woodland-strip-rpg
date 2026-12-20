(function (global) {
  'use strict';

  const W = global.Woodland;
  const D = W.Data;
  const E = W.Engine;

  function percentile(arr, p) {
    if (!arr.length) return null;
    const s = arr.slice().sort((a, b) => a - b);
    const idx = Math.min(s.length - 1, Math.max(0, Math.floor((p / 100) * s.length)));
    return s[idx];
  }

  function avg(arr) {
    if (!arr.length) return null;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  function scoreItem(it) {
    if (!it) return 0;
    const eff = E.getItemEffectiveStats(it);
    return eff.atk * 4 + eff.hp * 0.65 + (eff.goldPct + eff.critPct + eff.hastePct) * 200;
  }

  function manageInventory(state, archetype) {
    // Equip strictly better items
    for (let i = state.bag.length - 1; i >= 0; i--) {
      const it = state.bag[i];
      const cur = state.equipped[it.slot];
      if (!cur || scoreItem(it) > scoreItem(cur) * (archetype === 'casual' ? 1.15 : 1.0)) {
        E.equipItem(state, it.id);
      } else if (archetype === 'optimal' || archetype === 'average' || state.bag.length >= 12) {
        E.salvageItem(state, it.id);
      }
    }
    if (archetype === 'optimal' || archetype === 'average') {
      ['weapon', 'armor', 'charm'].forEach((slot) => {
        if (state.equipped[slot]) E.temperEquipped(state, slot);
      });
    }
  }

  function decideActions(state, archetype, rng, t) {
    // Chest tapping
    if (state.activeChest) {
      const tapChance = archetype === 'optimal' ? 1.0 : archetype === 'average' ? 0.55 : archetype === 'casual' ? 0.15 : 0.4;
      if (rng() < tapChance) E.claimChest(state);
    }

    // Hero unlocks
    if (archetype === 'optimal' || archetype === 'average') {
      D.HEROES.forEach((def) => {
        if (!state.heroes[def.id].unlocked && state.gold >= def.unlockCost) {
          E.unlockHero(state, def.id);
        }
      });
    } else if (archetype === 'casual') {
      D.HEROES.forEach((def) => {
        if (!state.heroes[def.id].unlocked && state.gold >= def.unlockCost * 1.4) {
          E.unlockHero(state, def.id);
        }
      });
    } else {
      // Experimental: occasionally delay or rush unlocks
      D.HEROES.forEach((def) => {
        if (!state.heroes[def.id].unlocked && state.gold >= def.unlockCost && rng() < 0.7) {
          E.unlockHero(state, def.id);
        }
      });
    }

    // Hero upgrades
    const unlocked = D.HEROES.filter((d) => state.heroes[d.id].unlocked);
    if (archetype === 'optimal') {
      // Best cost/value loop: buy cheapest unlocked upgrade
      for (let k = 0; k < 5; k++) {
        let best = null;
        let bestCost = Infinity;
        unlocked.forEach((d) => {
          const c = E.getHeroUpgradeCost(d, state.heroes[d.id].level);
          if (c < bestCost) {
            bestCost = c;
            best = d;
          }
        });
        if (best && state.gold >= bestCost) E.upgradeHero(state, best.id);
        else break;
      }
    } else if (archetype === 'average') {
      unlocked.forEach((d) => {
        E.upgradeHero(state, d.id);
      });
    } else if (archetype === 'casual') {
      if (Math.floor(t) % 15 === 0) {
        unlocked.forEach((d) => { E.upgradeHero(state, d.id); });
      }
    } else if (archetype === 'experimental') {
      const pick = unlocked[Math.floor(rng() * unlocked.length)];
      if (pick) E.upgradeHero(state, pick.id);
    }

    // Gear & forge
    if (archetype !== 'casual' || Math.floor(t) % 30 === 0) {
      manageInventory(state, archetype);
    }

    // Skill investments
    if (state.skillPoints > 0) {
      if (archetype === 'optimal') {
        const order = [
          ['archer', 'keen_eye'],
          ['archer', 'quick_draw'],
          ['knight', 'iron_will'],
          ['knight', 'warm_shield'],
          ['mage', 'cinder_arc'],
          ['mage', 'wisdom'],
          ['slime', 'cozy_aura'],
          ['slime', 'lucky_goo']
        ];
        for (const [hid, sid] of order) {
          if (state.skillPoints <= 0) break;
          if (state.heroes[hid].unlocked) E.investSkill(state, hid, sid);
        }
      } else {
        const candidates = [];
        unlocked.forEach((d) => {
          d.skills.forEach((s) => {
            if (state.skills[d.id][s.id] < s.maxPts) candidates.push([d.id, s.id]);
          });
        });
        if (candidates.length > 0) {
          const [hid, sid] = candidates[Math.floor(rng() * candidates.length)];
          E.investSkill(state, hid, sid);
        }
      }
    }
  }

  function simulateOne(archetype, seed, maxSeconds) {
    const rng = E.makeRng(seed);
    const state = E.createInitialState(seed, 1000000);
    E.startWave(state, 1);

    const dt = 0.25;
    const milestones = { w5: null, w10: null, w15: null, w20: null, w30: null, w40: null };
    let decisionTimer = 0;
    const decisionEvery = archetype === 'optimal' ? 1.0 : archetype === 'average' ? 3.0 : archetype === 'casual' ? 10.0 : 2.0;

    for (let t = 0; t < maxSeconds; t += dt) {
      E.step(state, dt, rng);
      decisionTimer += dt;
      if (decisionTimer >= decisionEvery) {
        decisionTimer = 0;
        decideActions(state, archetype, rng, t);
      }

      if (milestones.w5 === null && state.highestWave >= 5) milestones.w5 = t / 60;
      if (milestones.w10 === null && state.highestWave >= 10) milestones.w10 = t / 60;
      if (milestones.w15 === null && state.highestWave >= 15) milestones.w15 = t / 60;
      if (milestones.w20 === null && state.highestWave >= 20) milestones.w20 = t / 60;
      if (milestones.w30 === null && state.highestWave >= 30) milestones.w30 = t / 60;
      if (milestones.w40 === null && state.highestWave >= 40) milestones.w40 = t / 60;

      if (!Number.isFinite(state.gold) || state.gold < 0 || !Number.isFinite(state.highestWave)) {
        return { error: 'Non-finite or negative state detected at t=' + t, archetype, seed };
      }
    }

    return {
      archetype,
      highestWave: state.highestWave,
      gold: state.gold,
      kills: state.kills,
      bossesDefeated: state.bossesDefeated,
      milestones,
      bonuses: E.getPartyBonuses(state)
    };
  }

  function runExploitTests() {
    const tests = [];
    const assert = (name, cond, detail) => tests.push({ name, pass: Boolean(cond), detail: detail || '' });

    // 1. Forge -> Salvage infinite loop check
    {
      const s = E.createInitialState(101, 1000);
      s.highestWave = 10;
      s.timber = 100;
      s.shards = 100;
      s.gold = 100000;
      const beforeT = s.timber;
      const beforeS = s.shards;
      const crafted = E.craftItem(s, E.makeRng(77));
      if (crafted) E.salvageItem(s, crafted.id);
      assert(
        'No infinite craft-salvage loop',
        s.timber < beforeT && s.shards <= beforeS,
        `timber ${beforeT}->${s.timber}, shards ${beforeS}->${s.shards}`
      );
    }

    // 2. Chest double-click exploit
    {
      const s = E.createInitialState(102, 1000);
      s.activeChest = { kind: 'gold', x: 200, ttl: 10 };
      const c1 = E.claimChest(s);
      const gAfter1 = s.gold;
      const c2 = E.claimChest(s);
      assert(
        'No chest double-claim',
        c1 !== null && c2 === null && s.gold === gAfter1,
        `gold after 1=${gAfter1}, after 2=${s.gold}`
      );
    }

    // 3. Prestige before W15 or under 60s blocked
    {
      const s = E.createInitialState(103, 1000);
      s.highestWave = 14;
      s.runTime = 500;
      const e1 = E.campfireRest(s);
      s.highestWave = 20;
      s.runTime = 10;
      const e2 = E.campfireRest(s);
      assert(
        'Prestige blocked below W15 or <60s run',
        e1 === 0 && e2 === 0 && s.embers === 0,
        `e1=${e1}, e2=${e2}`
      );
    }

    // 4. Prestige cleanly resets run state
    {
      const s = E.createInitialState(104, 1000);
      s.highestWave = 22;
      s.wave = 22;
      s.runTime = 180;
      s.gold = 99999;
      s.timber = 50;
      s.heroes.archer.unlocked = true;
      s.heroes.knight.level = 15;
      s.bag.push({ id: 'x', name: 'Oak', slot: 'weapon', rarity: 'rare', level: 20, forgeLvl: 2, atk: 50 });
      const gained = E.campfireRest(s);
      assert(
        'Prestige resets run & keeps Embers',
        gained > 0 && s.embers === gained && s.wave === 1 && s.gold === 0 && s.bag.length === 0 && !s.heroes.archer.unlocked && s.heroes.knight.level === 1,
        `gained=${gained}, wave=${s.wave}, gold=${s.gold}`
      );
    }

    // 5. Stat caps hold under extreme skill + gear + relic stacking
    {
      const s = E.createInitialState(105, 1000);
      D.HEROES.forEach((d) => {
        s.heroes[d.id].unlocked = true;
        d.skills.forEach((sk) => { s.skills[d.id][sk.id] = 999; });
      });
      s.equipped.charm = { id: 'c', name: 'Max', slot: 'charm', rarity: 'heirloom', level: 50, forgeLvl: 99, critPct: 5, hastePct: 5, goldPct: 5 };
      const b = E.getPartyBonuses(s);
      assert(
        'Hard stat caps enforced',
        b.critChance <= D.CAPS.MAX_CRIT && b.haste <= D.CAPS.MAX_HASTE && b.dmgReduction <= D.CAPS.MAX_DMG_REDUCTION && b.enemySlow <= D.CAPS.MAX_SLOW,
        `crit=${b.critChance}, haste=${b.haste}, dr=${b.dmgReduction}, slow=${b.enemySlow}`
      );
    }

    // 6. Save/load sanitization rejects negative gold, future timestamps, NaN, over-cap skills
    {
      const now = 1_700_000_000_000;
      const bad = {
        gold: -999999,
        wave: 500,
        highestWave: 10,
        embers: NaN,
        lastSaveTime: now + 999999999,
        skills: { knight: { iron_will: 9999 } },
        relics: { whetstone: 999 }
      };
      const clean = E.sanitizeSave(bad, now);
      const off = E.applyOfflineProgress(clean, now);
      assert(
        'Save sanitizer & future timestamp guard',
        clean.gold === 0 && clean.wave <= clean.highestWave && clean.embers === 0 && clean.skills.knight.iron_will === 5 && clean.relics.whetstone === 10 && off === null,
        `gold=${clean.gold}, wave=${clean.wave}, will=${clean.skills.knight.iron_will}`
      );
    }

    // 7. Offline double-claim blocked
    {
      const now = 1_700_000_000_000;
      const s = E.createInitialState(107, now - 3600 * 1000);
      s.highestWave = 12;
      const r1 = E.applyOfflineProgress(s, now);
      const g1 = s.gold;
      const r2 = E.applyOfflineProgress(s, now + 1000);
      assert(
        'No duplicate offline claim',
        r1 !== null && r1.gold > 0 && r2 === null && s.gold === g1,
        `r1=${r1 ? r1.gold : 0}, r2=${r2}`
      );
    }

    // 8. Negative/over-budget upgrade rejected
    {
      const s = E.createInitialState(108, 1000);
      s.gold = 0;
      assert('Cannot upgrade with 0 gold', !E.upgradeHero(s, 'knight') && s.heroes.knight.level === 1, '');
    }

    // 9. [REGRESSION] bossRetryCooldown holds W9->W10 and autoAdvance is preserved
    {
      const s = E.createInitialState(109, 1000);
      s.autoAdvance = false;
      s.autoRetryBoss = true;
      E.startWave(s, 10);
      s.enemies = [{ id: 1, kind: 'boss', isBoss: true, biomeId: 'meadow', x: 140, hp: 999999, maxHp: 999999, atk: 999999, gold: 10, atkTimer: 0.01, hitFlash: 0, animPhase: 0 }];
      s.spawnedInWave = s.totalInWave;
      E.step(s, 0.25, E.makeRng(109));
      const preserved = s.autoAdvance === false && s.bossRetryCooldown > 0 && s.wave === 9;
      assert(
        'Regression: defeat preserves autoAdvance & sets bossRetryCooldown',
        preserved,
        `autoAdvance=${s.autoAdvance}, cd=${s.bossRetryCooldown}, wave=${s.wave}`
      );
    }

    // 10. [REGRESSION] highestWave only increments on wave clear, not entry
    {
      const s = E.createInitialState(110, 1000);
      s.highestWave = 14;
      s.autoAdvance = true;
      E.startWave(s, 14);
      s.spawnedInWave = s.totalInWave;
      s.enemies = [];
      for (let i = 0; i < 4; i++) E.step(s, 0.2, E.makeRng(110));
      assert(
        'Regression: highestWave stays 14 until W15 is cleared',
        s.wave === 15 && s.highestWave === 14 && E.getPendingEmbers(s.highestWave) === 0,
        `wave=${s.wave}, highest=${s.highestWave}`
      );
    }

    // 11. [REGRESSION] Slime heal respects atkTimer interval when no enemy in range
    {
      const s = E.createInitialState(111, 1000);
      s.heroes.slime.unlocked = true;
      s.heroes.knight.hp = 10;
      s.heroes.slime.atkTimer = 0;
      s.enemies = [];
      s.spawnCooldown = 10;
      E.step(s, 0.1, E.makeRng(111));
      assert(
        'Regression: Slime heal respects cooldown out of combat',
        s.heroes.slime.atkTimer > 0.5,
        `atkTimer=${s.heroes.slime.atkTimer.toFixed(2)}`
      );
    }

    // 12. [REGRESSION] Save sanitizer deduplicates bag IDs & caps absurd item stats
    {
      const now = 1_700_000_000_000;
      const bad = {
        bag: [
          { id: 'dup', name: 'A', slot: 'weapon', rarity: 'common', level: 1, atk: 999999 },
          { id: 'dup', name: 'B', slot: 'weapon', rarity: 'common', level: 1, atk: 999999 }
        ]
      };
      const clean = E.sanitizeSave(bad, now);
      const uniqueIds = new Set(clean.bag.map((it) => it.id)).size === 2;
      const cappedAtk = clean.bag.every((it) => it.atk <= 10);
      assert(
        'Regression: sanitizer dedupes bag IDs & caps Lv1 item ATK',
        uniqueIds && cappedAtk,
        `uniqueIds=${uniqueIds}, atks=${clean.bag.map((i) => i.atk).join(',')}`
      );
    }

    // 13. [REGRESSION] Salvaging a tempered item refunds less than invested (no loop)
    {
      const s = E.createInitialState(113, 1000);
      const it = { id: 't1', name: 'Blade', slot: 'weapon', rarity: 'uncommon', level: 5, forgeLvl: 2, atk: 10 };
      const investedT = 4 + 7; // fl=0: 4, fl=1: 7
      s.bag.push(it);
      E.salvageItem(s, 't1');
      assert(
        'Regression: tempered salvage refunds partial mats (< invested)',
        s.timber > 2 && s.timber < 2 + investedT,
        `timber=${s.timber} (expected between 3 and ${1 + investedT})`
      );
    }

    return tests;
  }

  function runSuite(runsPerArchetype, maxMinutes) {
    const archetypes = ['optimal', 'average', 'casual', 'experimental'];
    const maxSec = (maxMinutes || 45) * 60;
    const summary = {};
    const errors = [];

    archetypes.forEach((arch, ai) => {
      const results = [];
      for (let i = 0; i < runsPerArchetype; i++) {
        const res = simulateOne(arch, 10000 + ai * 5000 + i, maxSec);
        if (res.error) errors.push(res.error);
        else results.push(res);
      }
      const waves = results.map((r) => r.highestWave);
      const ms = (k) => {
        const vals = results.map((r) => r.milestones[k]).filter((v) => v !== null);
        return {
          reachedPct: Math.round((vals.length / Math.max(1, results.length)) * 100),
          avg: vals.length ? Number(avg(vals).toFixed(2)) : null,
          p50: vals.length ? Number(percentile(vals, 50).toFixed(2)) : null,
          p90: vals.length ? Number(percentile(vals, 90).toFixed(2)) : null
        };
      };
      summary[arch] = {
        runs: results.length,
        avgWave: Number((avg(waves) || 0).toFixed(2)),
        p10Wave: percentile(waves, 10),
        p50Wave: percentile(waves, 50),
        p90Wave: percentile(waves, 90),
        avgBosses: Number((avg(results.map((r) => r.bossesDefeated)) || 0).toFixed(2)),
        milestones: { w5: ms('w5'), w10: ms('w10'), w15: ms('w15'), w20: ms('w20'), w30: ms('w30'), w40: ms('w40') }
      };
    });

    const exploits = runExploitTests();
    return {
      totalSimulations: archetypes.length * runsPerArchetype,
      horizonMinutes: maxMinutes || 45,
      summary,
      exploits,
      exploitFailures: exploits.filter((t) => !t.pass).length,
      errors
    };
  }

  W.Sim = { runSuite, runExploitTests, simulateOne };
})(window);
