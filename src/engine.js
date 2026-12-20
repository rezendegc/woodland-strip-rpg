(function (global) {
  'use strict';

  const W = global.Woodland = global.Woodland || {};
  const D = W.Data;

  function clamp(v, lo, hi) {
    if (!Number.isFinite(v)) return lo;
    return v < lo ? lo : v > hi ? hi : v;
  }

  function safeInt(v, lo, hi, fallback) {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n)) return fallback;
    return clamp(n, lo, hi);
  }

  // Deterministic seedable PRNG (Mulberry32) so simulations are reproducible
  function makeRng(seed) {
    let a = (seed >>> 0) || 1337;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getBiomeForWave(wave) {
    const w = Math.max(1, Math.floor(wave));
    const idx = Math.floor((w - 1) / 10) % D.BIOMES.length;
    const cycle = Math.floor((w - 1) / (D.BIOMES.length * 10));
    return { biome: D.BIOMES[idx], idx, cycle };
  }

  function getWaveEnemyStats(wave) {
    const w = Math.max(1, Math.floor(wave));
    const { biome, cycle } = getBiomeForWave(w);
    const isBoss = w % 10 === 0;
    const baseHp = Math.round(22 * Math.pow(1.21, w - 1) * (1 + cycle * 0.35));
    const baseAtk = Math.round(3.5 * Math.pow(1.13, w - 1) * (1 + cycle * 0.2));
    const baseGold = Math.round(6 * Math.pow(1.16, w - 1) * (1 + cycle * 0.25));
    return {
      isBoss,
      biome,
      count: isBoss ? 1 : 3 + Math.min(3, Math.floor((w - 1) / 8)),
      hp: isBoss ? Math.round(baseHp * 6.5) : baseHp,
      atk: isBoss ? Math.round(baseAtk * 2.1) : baseAtk,
      gold: isBoss ? Math.round(baseGold * 9) : baseGold
    };
  }

  function getHeroUpgradeCost(heroDef, level) {
    return Math.round(heroDef.baseUpgradeCost * Math.pow(1.23, Math.max(0, level - 1)));
  }

  function getRelicCost(relicDef, level) {
    return relicDef.baseCost + Math.floor(level * 1.25);
  }

  function getTemperCost(item) {
    const fl = item.forgeLvl || 0;
    return {
      timber: 4 + fl * 3,
      shards: fl * 2,
      gold: Math.round(20 * Math.pow(1.16, Math.max(0, item.level - 1)) * (1 + fl * 0.40))
    };
  }

  function getCraftCost(highestWave) {
    const w = Math.max(1, highestWave || 1);
    return {
      timber: 8,
      shards: 5,
      gold: Math.round(38 * Math.pow(1.18, w - 1))
    };
  }

  function getPendingEmbers(highestWave) {
    if (highestWave < 15) return 0;
    return Math.max(0, Math.floor(Math.pow((highestWave - 10) / 4, 1.25)));
  }

  function getXpForNextSp(totalSp) {
    return 10 + totalSp * 6;
  }

  function rollRarity(wave, rng) {
    const bonus = Math.min(18, Math.floor(wave / 3));
    const weights = D.RARITIES.map((r, i) => {
      if (i === 0) return Math.max(36, r.weight - bonus);
      if (i === 1) return r.weight + Math.floor(bonus * 0.55);
      if (i === 2) return r.weight + Math.floor(bonus * 0.30);
      return r.weight + Math.floor(bonus * 0.15);
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let pick = rng() * total;
    for (let i = 0; i < D.RARITIES.length; i++) {
      pick -= weights[i];
      if (pick <= 0) return D.RARITIES[i];
    }
    return D.RARITIES[0];
  }

  function generateItem(wave, rng, forcedSlot) {
    const slots = ['weapon', 'armor', 'charm'];
    const slot = forcedSlot || slots[Math.floor(rng() * slots.length)];
    const rarity = rollRarity(wave, rng);
    const names = D.ITEM_NAMES[slot];
    const name = names[Math.floor(rng() * names.length)];
    const lvl = Math.max(1, Math.floor(wave));
    const scale = Math.pow(1.11, lvl - 1) * rarity.mult;

    const item = {
      id: Math.floor(rng() * 1e9).toString(36) + '_' + lvl,
      name,
      slot,
      rarity: rarity.id,
      level: lvl,
      forgeLvl: 0,
      atk: 0,
      hp: 0,
      goldPct: 0,
      critPct: 0,
      hastePct: 0
    };

    if (slot === 'weapon') {
      item.atk = Math.max(2, Math.round(4.5 * scale));
    } else if (slot === 'armor') {
      item.hp = Math.max(12, Math.round(28 * scale));
    } else {
      const charmKind = Math.floor(rng() * 3);
      if (charmKind === 0) item.goldPct = Math.min(0.25, 0.04 + 0.025 * rarity.mult + lvl * 0.002);
      else if (charmKind === 1) item.critPct = Math.min(0.18, 0.03 + 0.02 * rarity.mult + lvl * 0.0015);
      else item.hastePct = Math.min(0.18, 0.03 + 0.02 * rarity.mult + lvl * 0.0015);
    }
    return item;
  }

  function getItemEffectiveStats(item) {
    if (!item) return { atk: 0, hp: 0, goldPct: 0, critPct: 0, hastePct: 0 };
    const fMult = 1 + (item.forgeLvl || 0) * 0.16;
    const cMult = 1 + (item.forgeLvl || 0) * 0.12;
    return {
      atk: Math.round((item.atk || 0) * fMult),
      hp: Math.round((item.hp || 0) * fMult),
      goldPct: clamp((item.goldPct || 0) * cMult, 0, 0.30),
      critPct: clamp((item.critPct || 0) * cMult, 0, 0.22),
      hastePct: clamp((item.hastePct || 0) * cMult, 0, 0.22)
    };
  }

  function createInitialState(seed, nowMs) {
    const heroes = {};
    const skills = {};
    D.HEROES.forEach((h) => {
      heroes[h.id] = {
        unlocked: h.unlockCost === 0,
        level: 1,
        hp: h.baseHp,
        maxHp: h.baseHp,
        atkTimer: 0,
        x: 0,
        animPhase: 0,
        attackAnim: 0
      };
      skills[h.id] = {};
      h.skills.forEach((s) => { skills[h.id][s.id] = 0; });
    });

    const relics = {};
    D.RELICS.forEach((r) => { relics[r.id] = 0; });

    return {
      version: 1,
      seed: (seed >>> 0) || 4242,
      wave: 1,
      highestWave: 1,
      gold: 0,
      timber: 0,
      shards: 0,
      embers: 0,
      totalEmbersEarned: 0,
      prestigeCount: 0,
      xp: 0,
      skillPoints: 0,
      totalSkillPointsEarned: 0,
      runTime: 0,
      totalTime: 0,
      kills: 0,
      bossesDefeated: 0,
      autoAdvance: true,
      autoRetryBoss: true,
      bossTimer: 0,
      bossRetryCooldown: 0,
      teaBuffTimer: 0,
      nextChestIn: 30,
      activeChest: null,
      heroes,
      skills,
      equipped: { weapon: null, armor: null, charm: null },
      bag: [],
      relics,
      enemies: [],
      spawnedInWave: 0,
      totalInWave: 3,
      spawnCooldown: 0.4,
      waveClearDelay: 0,
      marchScroll: 0,
      lastSaveTime: nowMs || 0,
      // Visual-only ephemeral events (not saved)
      events: []
    };
  }

  function getPartyBonuses(state) {
    const eq = state.equipped || {};
    const wStats = getItemEffectiveStats(eq.weapon);
    const aStats = getItemEffectiveStats(eq.armor);
    const cStats = getItemEffectiveStats(eq.charm);

    const kSkill = state.skills.knight || {};
    const arSkill = state.skills.archer || {};
    const mSkill = state.skills.mage || {};
    const sSkill = state.skills.slime || {};

    const relicAtk = 1 + (state.relics.whetstone || 0) * 0.18;
    const relicHp = 1 + (state.relics.soft_quilt || 0) * 0.22;
    const relicGold = 1 + (state.relics.hearthstone || 0) * 0.20;

    const cozyAura = state.heroes.slime && state.heroes.slime.unlocked
      ? (sSkill.cozy_aura || 0) * 0.05
      : 0;
    const teaMult = (state.teaBuffTimer || 0) > 0 ? 1.15 : 1.0;

    const goldSkillBonus = Math.min(
      D.CAPS.MAX_GOLD_SKILL,
      ((state.heroes.mage && state.heroes.mage.unlocked ? (mSkill.wisdom || 0) : 0) +
        (state.heroes.slime && state.heroes.slime.unlocked ? (sSkill.lucky_goo || 0) : 0)) * 0.08
    );

    const critChance = clamp(0.05 + (arSkill.keen_eye || 0) * 0.05 + cStats.critPct, 0, D.CAPS.MAX_CRIT);
    const haste = clamp((arSkill.quick_draw || 0) * 0.07 + cStats.hastePct, 0, D.CAPS.MAX_HASTE);
    const dmgReduction = clamp((kSkill.warm_shield || 0) * 0.04, 0, D.CAPS.MAX_DMG_REDUCTION);
    const enemySlow = clamp(
      state.heroes.mage && state.heroes.mage.unlocked ? (mSkill.frost_chill || 0) * 0.06 : 0,
      0,
      D.CAPS.MAX_SLOW
    );

    return {
      flatAtk: wStats.atk + aStats.atk + cStats.atk,
      flatHp: wStats.hp + aStats.hp + cStats.hp,
      atkMult: relicAtk * (1 + cozyAura) * teaMult,
      hpMult: relicHp,
      goldMult: relicGold * (1 + goldSkillBonus + cStats.goldPct),
      critChance,
      critMult: 1.75,
      haste,
      dmgReduction,
      enemySlow,
      cleaveBonus: 1 + (kSkill.broad_slash || 0) * 0.08,
      doubleShotChance: (arSkill.double_shot || 0) * 0.10,
      aoeBonus: 1 + (mSkill.cinder_arc || 0) * 0.10,
      healBonus: 1 + (sSkill.dewdrop || 0) * 0.10,
      knightHpBonus: 1 + (kSkill.iron_will || 0) * 0.12
    };
  }

  function computeHeroStats(state, heroDef, bonuses) {
    const h = state.heroes[heroDef.id];
    const b = bonuses || getPartyBonuses(state);
    const lv = Math.max(1, h.level || 1);
    const lvMult = 1 + (lv - 1) * 0.26 + Math.floor((lv - 1) / 10) * 0.55;

    const hpShare = heroDef.id === 'knight' ? 0.55 : 0.15;
    const atkShare = heroDef.id === 'knight' ? 0.30 : heroDef.id === 'archer' ? 0.30 : heroDef.id === 'mage' ? 0.30 : 0.10;

    let maxHp = (heroDef.baseHp * lvMult + b.flatHp * hpShare) * b.hpMult;
    if (heroDef.id === 'knight') maxHp *= b.knightHpBonus;
    const atk = (heroDef.baseAtk * lvMult + b.flatAtk * atkShare) * b.atkMult;
    const interval = heroDef.atkInterval / (1 + b.haste);

    return {
      maxHp: Math.max(1, Math.round(maxHp)),
      atk: Math.max(1, Math.round(atk)),
      interval: Math.max(0.28, interval)
    };
  }

  function syncHeroMaxHp(state, healDelta) {
    const b = getPartyBonuses(state);
    D.HEROES.forEach((def) => {
      const h = state.heroes[def.id];
      const st = computeHeroStats(state, def, b);
      const oldMax = h.maxHp || st.maxHp;
      h.maxHp = st.maxHp;
      if (healDelta && st.maxHp > oldMax) h.hp += (st.maxHp - oldMax);
      h.hp = clamp(h.hp, 0, st.maxHp);
    });
  }

  function emit(state, evt) {
    if (!state.events) return;
    if (state.events.length > 60) state.events.shift();
    state.events.push(evt);
  }

  function startWave(state, waveNum) {
    state.wave = Math.max(1, Math.floor(waveNum));
    const ws = getWaveEnemyStats(state.wave);
    state.enemies = [];
    state.spawnedInWave = 0;
    state.totalInWave = ws.count;
    state.spawnCooldown = 0.25;
    state.waveClearDelay = 0;
    state.bossTimer = ws.isBoss ? D.CAPS.BOSS_TIMER : 0;
    // Gentle partial recovery between waves
    D.HEROES.forEach((def) => {
      const h = state.heroes[def.id];
      if (h.unlocked) {
        if (h.hp <= 0) h.hp = Math.round(h.maxHp * 0.5);
        else h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.12));
      }
    });
  }

  function spawnEnemy(state, rng) {
    const ws = getWaveEnemyStats(state.wave);
    const kind = ws.isBoss
      ? 'boss'
      : ws.biome.enemies[Math.floor(rng() * ws.biome.enemies.length)];
    const x = ws.isBoss ? 316 : 338 + Math.floor(rng() * 34);
    const enemy = {
      id: state.spawnedInWave + 1,
      kind,
      isBoss: ws.isBoss,
      biomeId: ws.biome.id,
      x,
      hp: ws.hp,
      maxHp: ws.hp,
      atk: ws.atk,
      gold: ws.gold,
      atkTimer: 0.7 + rng() * 0.4,
      hitFlash: 0,
      animPhase: rng() * 6.28
    };
    state.enemies.push(enemy);
    state.spawnedInWave += 1;
  }

  function awardKill(state, enemy, bonuses, rng) {
    const goldGain = Math.max(1, Math.round(enemy.gold * bonuses.goldMult));
    state.gold += goldGain;
    state.kills += 1;
    if (enemy.isBoss) state.bossesDefeated += 1;

    // XP -> Skill points
    state.xp += enemy.isBoss ? 5 : 1;
    while (state.xp >= getXpForNextSp(state.totalSkillPointsEarned)) {
      state.xp -= getXpForNextSp(state.totalSkillPointsEarned);
      state.skillPoints += 1;
      state.totalSkillPointsEarned += 1;
      emit(state, { type: 'sp', x: 110, y: 50, text: '+1 SP' });
    }

    emit(state, { type: 'gold', x: enemy.x, y: 52, text: '+' + goldGain + 'g' });

    // Item drop check
    const dropChance = enemy.isBoss ? 1.0 : 0.14;
    if (rng() < dropChance) {
      const item = generateItem(state.wave, rng);
      if (state.bag.length < D.CAPS.BAG_SIZE) {
        state.bag.push(item);
        emit(state, { type: 'loot', x: enemy.x, y: 40, rarity: item.rarity, text: item.name });
      } else {
        // Auto-salvage overflow so loot never silently vanishes or overflows bag
        const rDef = D.RARITIES.find((r) => r.id === item.rarity) || D.RARITIES[0];
        state.timber += rDef.timber;
        state.shards += rDef.shards;
        emit(state, { type: 'salvage', x: enemy.x, y: 40, text: '+' + rDef.timber + 'T' });
      }
    }
  }

  function step(state, rawDt, rng) {
    const dt = clamp(rawDt, 0, 0.25);
    if (dt <= 0) return;

    const r = rng || makeRng(state.seed);
    state.runTime += dt;
    state.totalTime += dt;

    if (state.teaBuffTimer > 0) state.teaBuffTimer = Math.max(0, state.teaBuffTimer - dt);
    if (state.bossRetryCooldown > 0) state.bossRetryCooldown = Math.max(0, state.bossRetryCooldown - dt);

    // Optional tappable chest/potion spawn (max 1 active)
    if (!state.activeChest) {
      state.nextChestIn -= dt;
      if (state.nextChestIn <= 0) {
        const isTea = r() < 0.42;
        state.activeChest = {
          kind: isTea ? 'tea' : 'gold',
          x: 195 + Math.floor(r() * 85),
          ttl: 18
        };
        state.nextChestIn = 28 + r() * 17;
      }
    } else {
      state.activeChest.ttl -= dt;
      if (state.activeChest.ttl <= 0) state.activeChest = null;
    }

    syncHeroMaxHp(state, false);
    const bonuses = getPartyBonuses(state);

    // Wave spawning
    const ws = getWaveEnemyStats(state.wave);
    if (state.spawnedInWave < state.totalInWave) {
      state.spawnCooldown -= dt;
      if (state.spawnCooldown <= 0) {
        spawnEnemy(state, r);
        state.spawnCooldown = ws.isBoss ? 0.5 : 0.72;
      }
    }

    // Marching parallax scroll when clearing or no engaged enemy
    const engagedEnemy = state.enemies.find((e) => e.x <= 156);
    if (!engagedEnemy) {
      state.marchScroll += dt * 26;
    }

    // Move enemies leftward toward party frontline
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      e.animPhase += dt * (e.isBoss ? 3.5 : 6.0);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      const stopX = e.isBoss ? 148 : 138 + (i % 3) * 14;
      if (e.x > stopX) {
        e.x = Math.max(stopX, e.x - dt * (e.isBoss ? 22 : 34));
      }
    }

    // Boss timer (only counts down once the boss is engaged so players get the full 30s)
    if (ws.isBoss && state.bossTimer > 0 && engagedEnemy) {
      state.bossTimer -= dt;
      if (state.bossTimer <= 0 && state.enemies.length > 0) {
        handleDefeat(state, true);
        return;
      }
    }

    // Hero attacks & support
    let anyAlive = false;
    D.HEROES.forEach((def, idx) => {
      const h = state.heroes[def.id];
      if (!h.unlocked || h.hp <= 0) return;
      anyAlive = true;
      h.animPhase += dt * (engagedEnemy ? 5.0 : 7.5);
      if (h.attackAnim > 0) h.attackAnim = Math.max(0, h.attackAnim - dt * 4.5);

      const st = computeHeroStats(state, def, bonuses);
      h.atkTimer -= dt;
      if (h.atkTimer <= 0) {
        let didHeal = false;
        if (def.id === 'slime') {
          // Slime heals most-injured ally & nudges nearest enemy
          let targetAlly = null;
          let lowestPct = 1.0;
          D.HEROES.forEach((aDef) => {
            const a = state.heroes[aDef.id];
            if (a.unlocked && a.hp > 0 && a.hp / a.maxHp < lowestPct) {
              lowestPct = a.hp / a.maxHp;
              targetAlly = a;
            }
          });
          if (targetAlly && lowestPct < 0.99) {
            const healAmt = Math.max(2, Math.round(st.atk * 1.45 * bonuses.healBonus));
            targetAlly.hp = Math.min(targetAlly.maxHp, targetAlly.hp + healAmt);
            didHeal = true;
            emit(state, { type: 'heal', x: 108 - idx * 22, y: 58, text: '+' + healAmt });
          }
        }

        const primary = state.enemies.find((e) => e.x <= 130 + def.range);
        if (primary) {
          h.atkTimer = st.interval;
          h.attackAnim = 1;

          const hitEnemy = (enemy, dmgMult) => {
            if (!enemy || enemy.hp <= 0) return;
            const isCrit = r() < bonuses.critChance;
            const raw = st.atk * dmgMult * (isCrit ? bonuses.critMult : 1);
            const dmg = Math.max(1, Math.round(raw));
            enemy.hp -= dmg;
            enemy.hitFlash = 0.14;
            emit(state, {
              type: isCrit ? 'crit' : 'dmg',
              x: enemy.x + (r() * 8 - 4),
              y: enemy.isBoss ? 48 : 60,
              text: String(dmg)
            });
          };

          if (def.id === 'knight') {
            hitEnemy(primary, 1.0);
            const second = state.enemies.find((e) => e !== primary && e.hp > 0 && e.x <= 165);
            if (second && (state.skills.knight.broad_slash || 0) > 0) {
              hitEnemy(second, 0.45 * bonuses.cleaveBonus);
            }
          } else if (def.id === 'archer') {
            hitEnemy(primary, 1.0);
            if (r() < bonuses.doubleShotChance) {
              const secondTarget = primary.hp > 0 ? primary : state.enemies.find((e) => e.hp > 0 && e.x <= 130 + def.range);
              if (secondTarget) hitEnemy(secondTarget, 0.72);
            }
            emit(state, { type: 'proj', kind: 'arrow', x: 108 - idx * 20, tx: primary.x });
          } else if (def.id === 'mage') {
            const targets = state.enemies.filter((e) => e.hp > 0 && e.x <= 290).slice(0, 3);
            targets.forEach((t, ti) => {
              hitEnemy(t, (ti === 0 ? 1.0 : 0.55) * bonuses.aoeBonus);
            });
            emit(state, { type: 'proj', kind: 'ember', x: 108 - idx * 20, tx: primary.x });
          } else {
            hitEnemy(primary, 0.65);
          }
        } else {
          // Respect Slime heal cooldown so it cannot spam-heal between spawns
          h.atkTimer = didHeal ? st.interval : 0.15;
        }
      }
    });

    // Resolve defeated enemies
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hp <= 0) {
        awardKill(state, e, bonuses, r);
        state.enemies.splice(i, 1);
      }
    }

    // Enemy attacks against frontline alive hero
    const slowMult = 1 - bonuses.enemySlow;
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      const stopX = e.isBoss ? 158 : 168;
      if (e.x > stopX) continue;
      e.atkTimer -= dt * slowMult;
      if (e.atkTimer <= 0) {
        e.atkTimer = e.isBoss ? 1.25 : 1.15;
        const targetDef = D.HEROES.find((def) => state.heroes[def.id].unlocked && state.heroes[def.id].hp > 0);
        if (targetDef) {
          const target = state.heroes[targetDef.id];
          const dmg = Math.max(1, Math.round(e.atk * (1 - bonuses.dmgReduction)));
          target.hp = Math.max(0, target.hp - dmg);
          emit(state, { type: 'hurt', x: 112, y: 60, text: '-' + dmg });
        }
      }
    }

    // Check party wipe
    const stillAlive = D.HEROES.some((def) => state.heroes[def.id].unlocked && state.heroes[def.id].hp > 0);
    if (anyAlive && !stillAlive) {
      handleDefeat(state, ws.isBoss);
      return;
    }

    // Check wave clear
    if (state.spawnedInWave >= state.totalInWave && state.enemies.length === 0) {
      state.waveClearDelay += dt;
      if (state.waveClearDelay >= 0.45) {
        // Only count waves that were actually cleared
        if (state.wave > state.highestWave) {
          state.highestWave = state.wave;
        }
        const wantAdvance = state.autoAdvance;
        const nextWave = wantAdvance ? state.wave + 1 : state.wave;
        const nextIsBoss = nextWave % 10 === 0;
        if (nextIsBoss && state.bossRetryCooldown > 0) {
          // Hold safely on current wave until boss retry cooldown expires
          startWave(state, state.wave);
        } else if (nextIsBoss && !state.autoRetryBoss && state.wave < nextWave) {
          startWave(state, state.wave);
        } else {
          startWave(state, nextWave);
        }
      }
    }
  }

  function handleDefeat(state, wasBoss) {
    const fallbackWave = Math.max(1, state.wave - 1);
    if (wasBoss) state.bossRetryCooldown = D.CAPS.BOSS_RETRY_COOLDOWN;
    D.HEROES.forEach((def) => {
      const h = state.heroes[def.id];
      if (h.unlocked) h.hp = h.maxHp;
    });
    // Do NOT overwrite player's autoAdvance preference
    startWave(state, fallbackWave);
    emit(state, { type: 'notice', x: 192, y: 36, text: 'Retreated to Wave ' + fallbackWave });
  }

  // ===== Player Actions (validated, exploit-safe) =====

  function unlockHero(state, heroId) {
    const def = D.HEROES.find((h) => h.id === heroId);
    if (!def) return false;
    const h = state.heroes[heroId];
    if (!h || h.unlocked) return false;
    if (state.gold < def.unlockCost) return false;
    state.gold -= def.unlockCost;
    h.unlocked = true;
    h.level = 1;
    syncHeroMaxHp(state, false);
    h.hp = h.maxHp;
    return true;
  }

  function upgradeHero(state, heroId) {
    const def = D.HEROES.find((h) => h.id === heroId);
    if (!def) return false;
    const h = state.heroes[heroId];
    if (!h || !h.unlocked) return false;
    const cost = getHeroUpgradeCost(def, h.level);
    if (!Number.isFinite(cost) || cost <= 0 || state.gold < cost) return false;
    state.gold -= cost;
    h.level += 1;
    syncHeroMaxHp(state, true);
    return true;
  }

  function equipItem(state, itemId) {
    const idx = state.bag.findIndex((it) => it.id === itemId);
    if (idx === -1) return false;
    const item = state.bag[idx];
    const prev = state.equipped[item.slot];
    state.bag.splice(idx, 1);
    if (prev) state.bag.push(prev);
    state.equipped[item.slot] = item;
    syncHeroMaxHp(state, true);
    return true;
  }

  function salvageItem(state, itemId) {
    const idx = state.bag.findIndex((it) => it.id === itemId);
    if (idx === -1) return false;
    const item = state.bag[idx];
    const rDef = D.RARITIES.find((r) => r.id === item.rarity) || D.RARITIES[0];
    state.bag.splice(idx, 1);
    // Refund a bounded ~40% of invested temper mats so early tempering isn't punished
    const fl = Math.max(0, Math.min(D.CAPS.MAX_FORGE_LEVEL, item.forgeLvl || 0));
    let investedT = 0;
    let investedS = 0;
    for (let i = 0; i < fl; i++) {
      investedT += 4 + i * 3;
      investedS += i * 2;
    }
    state.timber += rDef.timber + Math.floor(investedT * 0.4);
    state.shards += rDef.shards + Math.floor(investedS * 0.4);
    return true;
  }

  function temperEquipped(state, slot) {
    const item = state.equipped[slot];
    if (!item || (item.forgeLvl || 0) >= D.CAPS.MAX_FORGE_LEVEL) return false;
    const cost = getTemperCost(item);
    if (state.timber < cost.timber || state.shards < cost.shards || state.gold < cost.gold) return false;
    state.timber -= cost.timber;
    state.shards -= cost.shards;
    state.gold -= cost.gold;
    item.forgeLvl = (item.forgeLvl || 0) + 1;
    syncHeroMaxHp(state, true);
    return true;
  }

  function craftItem(state, rng, slot) {
    if (state.bag.length >= D.CAPS.BAG_SIZE) return false;
    const cost = getCraftCost(state.highestWave);
    if (state.timber < cost.timber || state.shards < cost.shards || state.gold < cost.gold) return false;
    state.timber -= cost.timber;
    state.shards -= cost.shards;
    state.gold -= cost.gold;
    const item = generateItem(Math.max(1, state.highestWave), rng || makeRng(state.seed + state.kills + 17), slot);
    state.bag.push(item);
    return item;
  }

  function investSkill(state, heroId, skillId) {
    const def = D.HEROES.find((h) => h.id === heroId);
    if (!def || !state.heroes[heroId] || !state.heroes[heroId].unlocked) return false;
    const skDef = def.skills.find((s) => s.id === skillId);
    if (!skDef) return false;
    const cur = state.skills[heroId][skillId] || 0;
    if (state.skillPoints <= 0 || cur >= skDef.maxPts) return false;
    state.skillPoints -= 1;
    state.skills[heroId][skillId] = cur + 1;
    syncHeroMaxHp(state, true);
    return true;
  }

  function buyRelic(state, relicId) {
    const rDef = D.RELICS.find((r) => r.id === relicId);
    if (!rDef) return false;
    const cur = state.relics[relicId] || 0;
    if (cur >= rDef.maxLvl) return false;
    const cost = getRelicCost(rDef, cur);
    if (state.embers < cost) return false;
    state.embers -= cost;
    state.relics[relicId] = cur + 1;
    if (relicId === 'brass_compass') {
      state.skillPoints += 1;
      // Do NOT raise totalSkillPointsEarned so Compass stays a pure bonus
    }
    syncHeroMaxHp(state, true);
    return true;
  }

  function campfireRest(state) {
    const gain = getPendingEmbers(state.highestWave);
    if (gain < 1 || state.runTime < 60) return 0;

    state.embers += gain;
    state.totalEmbersEarned += gain;
    state.prestigeCount += 1;

    // Reset run state cleanly
    state.wave = 1;
    state.highestWave = 1;
    state.gold = 0;
    state.timber = 0;
    state.shards = 0;
    state.xp = 0;
    const startSp = Math.min(4, state.relics.brass_compass || 0);
    state.skillPoints = startSp;
    state.totalSkillPointsEarned = 0;
    state.runTime = 0;
    state.bossTimer = 0;
    state.bossRetryCooldown = 0;
    state.teaBuffTimer = 0;
    state.activeChest = null;
    state.bag = [];
    state.equipped = { weapon: null, armor: null, charm: null };

    D.HEROES.forEach((def) => {
      const h = state.heroes[def.id];
      h.unlocked = def.unlockCost === 0;
      h.level = 1;
      h.atkTimer = 0;
      h.hp = def.baseHp;
      h.maxHp = def.baseHp;
      def.skills.forEach((s) => { state.skills[def.id][s.id] = 0; });
    });

    syncHeroMaxHp(state, false);
    D.HEROES.forEach((def) => { state.heroes[def.id].hp = state.heroes[def.id].maxHp; });
    startWave(state, 1);
    return gain;
  }

  function claimChest(state) {
    if (!state.activeChest) return null;
    const chest = state.activeChest;
    state.activeChest = null; // Consume immediately to prevent double-claim
    if (chest.kind === 'gold') {
      const ws = getWaveEnemyStats(state.wave);
      const b = getPartyBonuses(state);
      const amt = Math.max(10, Math.round(ws.gold * 4 * b.goldMult));
      state.gold += amt;
      emit(state, { type: 'gold', x: chest.x, y: 50, text: '+' + amt + 'g!' });
      return { kind: 'gold', amount: amt };
    }
    state.teaBuffTimer = 12;
    D.HEROES.forEach((def) => {
      const h = state.heroes[def.id];
      if (h.unlocked) h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.4));
    });
    emit(state, { type: 'heal', x: chest.x, y: 50, text: 'Tea Buff!' });
    return { kind: 'tea', duration: 12 };
  }

  function applyOfflineProgress(state, nowMs) {
    if (!Number.isFinite(nowMs) || !Number.isFinite(state.lastSaveTime)) return null;
    const rawSec = (nowMs - state.lastSaveTime) / 1000;
    state.lastSaveTime = nowMs; // Always stamp immediately to prevent double claim
    if (rawSec < 30) return null;

    const clampedSec = clamp(rawSec, 0, D.CAPS.MAX_OFFLINE_SEC);
    const eff = clamp(0.50 + (state.relics.lantern_oil || 0) * 0.10, 0.50, D.CAPS.MAX_OFFLINE_EFF);
    const safeWave = Math.max(1, state.highestWave - 1);
    const ws = getWaveEnemyStats(safeWave);
    const b = getPartyBonuses(state);
    const killsPerSec = 0.28; // Conservative safe offline kill rate
    const goldEarned = Math.round(clampedSec * killsPerSec * ws.gold * b.goldMult * eff);
    const killsEarned = Math.max(1, Math.floor(clampedSec * killsPerSec * eff));

    state.gold += goldEarned;
    state.totalTime += clampedSec;
    state.kills += killsEarned;
    return { seconds: Math.floor(clampedSec), gold: goldEarned, wave: safeWave };
  }

  function sanitizeSave(raw, nowMs) {
    const base = createInitialState(4242, nowMs);
    if (!raw || typeof raw !== 'object') return base;

    base.seed = safeInt(raw.seed, 1, 2147483647, 4242);
    base.highestWave = safeInt(raw.highestWave, 1, 9999, 1);
    base.wave = safeInt(raw.wave, 1, base.highestWave, 1);
    base.gold = clamp(Number(raw.gold) || 0, 0, 1e15);
    base.timber = safeInt(raw.timber, 0, 1e9, 0);
    base.shards = safeInt(raw.shards, 0, 1e9, 0);
    base.embers = safeInt(raw.embers, 0, 1e9, 0);
    base.totalEmbersEarned = safeInt(raw.totalEmbersEarned, base.embers, 1e9, base.embers);
    base.prestigeCount = safeInt(raw.prestigeCount, 0, 1e6, 0);
    base.xp = safeInt(raw.xp, 0, 1e9, 0);
    base.skillPoints = safeInt(raw.skillPoints, 0, 200, 0);
    base.totalSkillPointsEarned = safeInt(raw.totalSkillPointsEarned, base.skillPoints, 200, base.skillPoints);
    base.runTime = clamp(Number(raw.runTime) || 0, 0, 1e9);
    base.totalTime = clamp(Number(raw.totalTime) || 0, 0, 1e10);
    base.kills = safeInt(raw.kills, 0, 1e12, 0);
    base.bossesDefeated = safeInt(raw.bossesDefeated, 0, 1e9, 0);
    base.autoAdvance = raw.autoAdvance !== false;
    base.autoRetryBoss = raw.autoRetryBoss !== false;
    base.lastSaveTime = clamp(Number(raw.lastSaveTime) || nowMs, 0, nowMs);

    if (raw.relics && typeof raw.relics === 'object') {
      D.RELICS.forEach((r) => {
        base.relics[r.id] = safeInt(raw.relics[r.id], 0, r.maxLvl, 0);
      });
    }

    if (raw.heroes && typeof raw.heroes === 'object') {
      D.HEROES.forEach((def) => {
        const src = raw.heroes[def.id];
        if (!src || typeof src !== 'object') return;
        base.heroes[def.id].unlocked = def.unlockCost === 0 ? true : Boolean(src.unlocked);
        base.heroes[def.id].level = safeInt(src.level, 1, 999, 1);
      });
    }

    if (raw.skills && typeof raw.skills === 'object') {
      D.HEROES.forEach((def) => {
        const src = raw.skills[def.id];
        if (!src || typeof src !== 'object') return;
        def.skills.forEach((sk) => {
          base.skills[def.id][sk.id] = safeInt(src[sk.id], 0, sk.maxPts, 0);
        });
      });
    }

    const seenIds = new Set();
    const cleanItem = (it, idx) => {
      if (!it || typeof it !== 'object') return null;
      if (!['weapon', 'armor', 'charm'].includes(it.slot)) return null;
      const rDef = D.RARITIES.find((r) => r.id === it.rarity);
      if (!rDef) return null;
      const lvl = safeInt(it.level, 1, 9999, 1);
      const scale = Math.pow(1.11, lvl - 1) * rDef.mult;
      const maxAtk = Math.max(5, Math.ceil(6 * scale));
      const maxHp = Math.max(25, Math.ceil(36 * scale));
      let id = String(it.id || 'item_' + idx).slice(0, 32);
      if (seenIds.has(id)) id = id + '_' + idx;
      seenIds.add(id);
      return {
        id,
        name: String(it.name || 'Gear').slice(0, 32),
        slot: it.slot,
        rarity: it.rarity,
        level: lvl,
        forgeLvl: safeInt(it.forgeLvl, 0, D.CAPS.MAX_FORGE_LEVEL, 0),
        atk: safeInt(it.atk, 0, maxAtk, 0),
        hp: safeInt(it.hp, 0, maxHp, 0),
        goldPct: clamp(Number(it.goldPct) || 0, 0, 0.25),
        critPct: clamp(Number(it.critPct) || 0, 0, 0.18),
        hastePct: clamp(Number(it.hastePct) || 0, 0, 0.18)
      };
    };

    if (raw.equipped && typeof raw.equipped === 'object') {
      ['weapon', 'armor', 'charm'].forEach((slot, i) => {
        const ci = cleanItem(raw.equipped[slot], 'eq_' + i);
        base.equipped[slot] = ci && ci.slot === slot ? ci : null;
      });
    }

    if (Array.isArray(raw.bag)) {
      base.bag = raw.bag.slice(0, D.CAPS.BAG_SIZE).map((it, i) => cleanItem(it, 'bag_' + i)).filter(Boolean);
    }

    syncHeroMaxHp(base, false);
    D.HEROES.forEach((def) => {
      base.heroes[def.id].hp = base.heroes[def.id].maxHp;
    });
    startWave(base, base.wave);
    return base;
  }

  function serializeState(state, nowMs) {
    return {
      version: state.version,
      seed: state.seed,
      wave: state.wave,
      highestWave: state.highestWave,
      gold: state.gold,
      timber: state.timber,
      shards: state.shards,
      embers: state.embers,
      totalEmbersEarned: state.totalEmbersEarned,
      prestigeCount: state.prestigeCount,
      xp: state.xp,
      skillPoints: state.skillPoints,
      totalSkillPointsEarned: state.totalSkillPointsEarned,
      runTime: state.runTime,
      totalTime: state.totalTime,
      kills: state.kills,
      bossesDefeated: state.bossesDefeated,
      autoAdvance: state.autoAdvance,
      autoRetryBoss: state.autoRetryBoss,
      lastSaveTime: nowMs,
      heroes: Object.fromEntries(D.HEROES.map((d) => [d.id, { unlocked: state.heroes[d.id].unlocked, level: state.heroes[d.id].level }])),
      skills: state.skills,
      equipped: state.equipped,
      bag: state.bag,
      relics: state.relics
    };
  }

  W.Engine = {
    makeRng,
    getBiomeForWave,
    getWaveEnemyStats,
    getHeroUpgradeCost,
    getRelicCost,
    getTemperCost,
    getCraftCost,
    getPendingEmbers,
    getXpForNextSp,
    getItemEffectiveStats,
    getPartyBonuses,
    computeHeroStats,
    createInitialState,
    startWave,
    step,
    unlockHero,
    upgradeHero,
    equipItem,
    salvageItem,
    temperEquipped,
    craftItem,
    investSkill,
    buyRelic,
    campfireRest,
    claimChest,
    applyOfflineProgress,
    sanitizeSave,
    serializeState
  };
})(window);
