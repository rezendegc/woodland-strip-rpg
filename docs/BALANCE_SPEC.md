# Woodland Strip RPG — Balance & Progression Specification (v0.1)

This document defines the progression curves, economy, viable builds, difficulty milestones, and exploit guardrails **before implementation** per `AGENTS.md`.

## 1. Core Loop & Biomes
- Ultra-compact horizontal strip auto-battler (`384×112` virtual pixel canvas, crisp integer/pixelated scaling).
- 4 rotating **Warm Woodland Fantasy** biomes (10 waves each; Wave 10 is a Boss):
  1. **Sunny Meadow** (Waves 1–10, Boss: *Mossback Boar*)
  2. **Amber Autumn Forest** (Waves 11–20, Boss: *Acorn Treant*)
  3. **Lantern Cavern** (Waves 21–30, Boss: *Gloom Moth*)
  4. **Frosty Pine Peak** (Waves 31–40, Boss: *Rime Stag*)
  - Beyond Wave 40, biomes cycle with a gentle tier multiplier (`+1` cycle tier every 40 waves).
- **Defeat rule:** Losing a wave or timing out a Boss (30s boss timer) never resets progress — the party gently steps back to farm `max(1, wave - 1)` (capped at safe wave `1`) and optionally retries the boss when `Auto-Retry Boss` is enabled (cooldown 12s after a failed boss attempt to prevent spam).

## 2. Intended Progression Milestones (First Run, Average Player)
| Milestone | Target Active Time | Expected Unlock / State | Intended Difficulty |
| --- | --- | --- | --- |
| Wave 5 (Mid-Meadow) | 1.5–3 min | Knight Lv 4–6, first 1–2 common drops | Easy, brisk onboarding |
| Wave 10 (Meadow Boss) | 4–8 min | Archer unlocked (~120g), Knight Lv 8–11, 1–2 forged items | First real check (may retry once) |
| Wave 20 (Autumn Boss) | 12–22 min | Mage unlocked (~850g), first skill points invested | Moderate; encourages gear & skills |
| Wave 30 (Cavern Boss) | 25–45 min | Slime Pet unlocked (~4,200g), Campfire unlocked/worthwhile | Challenging; first prestige viable |
| Wave 40 (Peak Boss) | 45–80 min | Post-Campfire run or optimized first run | Milestone climax |

*After Wave 10*, the player unlocks **Campfire Rest** (prestige) only once they reach **Wave 15+** (or earn at least 1 Ember), preventing empty prestige spam.

## 3. Progression Curves & Economy Formulas
All formulas use **explicit caps and controlled polynomial/soft-exponential scaling** to prevent runaway overflow:

### Enemies (wave `w >= 1`)
- `biomeIdx = floor((w - 1) / 10) % 4`
- `cycle = floor((w - 1) / 40)`
- Enemy count per normal wave: `3 + min(3, floor((w - 1) / 8))` (3–6 enemies, spawned smoothly across the strip).
- Enemy HP:
  - Normal: `round(22 * Math.pow(1.21, w - 1) * (1 + cycle * 0.35))`
  - Boss (every 10th wave): `round(normalHP * 6.5)`
- Enemy ATK (contact/attack damage):
  - Normal: `round(3.5 * Math.pow(1.13, w - 1) * (1 + cycle * 0.2))`
  - Boss: `round(normalATK * 2.1)`
- Gold reward:
  - Normal: `round(6 * Math.pow(1.16, w - 1) * (1 + cycle * 0.25))`
  - Boss: `round(normalGold * 9)`
- XP (for skill points): every 10 enemy kills grants 1 Party XP bar tick toward Skill Points (1 SP per level, scaling smoothly: `10 + (totalSP * 6)` kills).

### Party Heroes
Unlock order & base stats:
| Hero | Unlock Cost | Base HP | Base ATK | Attack Interval (s) | Role |
| --- | --- | --- | --- | --- | --- |
| **Knight** | Free | 95 | 9 | 1.05 | Frontline tank & cleave |
| **Archer** | 120 g | 58 | 11 | 0.85 | Fast ranged DPS & crits |
| **Mage** | 850 g | 52 | 16 | 1.35 | AoE ember bolt & slow/chill |
| **Slime Pet** | 4,200 g | 70 | 6 | 1.10 | Cozy support: heals & gold aura |

- Hero level-up cost: `round(baseUpgradeCost * Math.pow(1.28, level - 1))`
  - Knight: `15`, Archer: `35`, Mage: `95`, Slime: `210`
- Hero stat growth per level (linear + gentle milestone bump every 10 levels):
  - `levelMult = 1 + (level - 1) * 0.22 + floor((level - 1) / 10) * 0.35`
  - *(Using linear + milestone bumps instead of steep exponential keeps gold costs meaningful and avoids runaway damage.)*

### Equipment, Bag, Salvage & Forge
- Bag capacity: **16 slots**. Drops occur with `14%` chance on normal enemies (guaranteed `1` drop on Boss kill).
- Rarity weights (improved mildly by biome/wave):
  - Common (`#9e9a8d`): 62%
  - Uncommon (`#6b9f6e`): 26%
  - Rare (`#5b8ec9`): 9%
  - Heirloom (`#d9953e`): 3%
- Item Slots: `weapon` (ATK), `armor` (HP), `charm` (Gold % / Crit % / Haste % — strictly capped).
- Item level tracks `wave` at drop time. Salvaging converts an item into **Timber** & **Shards**:
  - Common: 1 Timber | Uncommon: 2 Timber, 1 Shard | Rare: 3 Timber, 3 Shards | Heirloom: 5 Timber, 6 Shards
  - **Exploit guardrail:** Salvage value is strictly less than Forge cost, so players can **never** craft-and-salvage for infinite materials.
- **Forge:**
  - *Temper Item* (upgrade equipped item `+1` level, up to `+10`): costs `4 + forgeLvl * 3` Timber + `forgeLvl * 2` Shards + gold scaled to item level.
  - *Craft Mystery Charm/Weapon*: costs `8` Timber, `5` Shards, and gold scaled to current max wave. Strictly yields an item with rarity rolled fairly (no guaranteed infinite loop).

### Skill Trees (Per Hero, Compact 3 Nodes Each)
Max 5 points per node. Every percentage modifier is **additive within its bucket and hard-capped** to prevent exponential stacking:
- **Knight:** *Iron Will* (+12% HP/pt), *Broad Slash* (+8% cleave dmg/pt, max 40%), *Warm Shield* (+4% dmg reduction/pt, cap 35%).
- **Archer:** *Keen Eye* (+5% crit chance/pt, cap total crit 60%), *Quick Draw* (+7% attack speed/pt, cap total haste 55%), *Double Shot* (+10% chance to fire 2nd arrow/pt).
- **Mage:** *Cinder Arc* (+10% AoE dmg/pt), *Frost Chill* (-6% enemy atk speed/pt, cap 30%), *Wisdom* (+8% gold/pt, cap 40%).
- **Slime Pet:** *Dewdrop* (+10% party heal/pt), *Lucky Goo* (+8% gold/pt, cap 40%), *Cozy Aura* (+5% party ATK/pt).

### Campfire Rest (Prestige) & Relics
- Minimum requirement: reach **highestWave >= 15** to earn Embers.
- Formula (sublinear so players can't exploit instant double-resets):
  - `pendingEmbers = Math.max(0, Math.floor(Math.pow(highestWave - 10, 1.35) / 3) - Math.floor(lastPrestigeWaveCredit))` — *Actually simpler and cleaner (no double-claim bug):*
    - Each run grants `embers = highestWave < 15 ? 0 : Math.floor(Math.pow((highestWave - 10) / 4, 1.25))`
    - **Exploit guardrail:** Resets `wave`, `gold`, `hero levels`, `unequipped bag items`, `skill points`, `chests`. Keeps **Embers**, **Relics**, and **lifetime stats**. Requires `pendingEmbers >= 1` AND `runTime >= 60s` (or `highestWave >= 15` reached naturally) so save/reload/rapid-reset yields 0 extra Embers.
- Relics (all bounded or diminishing returns):
  - *Hearthstone* (+20% gold/lvl, max 10)
  - *Whetstone* (+18% ATK/lvl, max 10)
  - *Soft Quilt* (+22% HP/lvl, max 10)
  - *Lantern Oil* (+10% offline efficiency/lvl, max 4 — caps offline at 90%)
  - *Brass Compass* (+1 starting Skill Point/lvl, max 4)

### Optional Tappable Chests / Potions
- Spawns every `28–45s` of active play (max 1 on strip at a time; never stacks).
- **Gold Satchel:** grants `round(currentWaveGold * 4)` — capped so it's a nice perk, never replaces wave progression.
- **Herbal Tea Potion:** restores 40% party HP + `+15%` ATK buff for 12s (refreshes duration, never stacks multiplicatively).

### Offline Progress
- Calculated from `now - lastSaveTime`, clamped to `[0, 8 hours]` (and ignores negative clock skew `dt < 0`).
- Uses a safe, deterministic farm rate based on `safeFarmWave = Math.max(1, highestWave - 1)` at `50%` efficiency (up to `90%` with *Lantern Oil* relic).
- Zero chance of infinite offline claims: `lastSaveTime` is immediately updated to `now` when claimed/applied.

## 4. Intended Viable Strategies
1. **Balanced Party (Default/Average):** Unlock Archer/Mage/Slime steadily, split upgrades evenly, push waves with Forge tempers.
2. **Hyper-Carry Archer (Crit/Haste):** Rush Archer + Keen Eye + Quick Draw + weapon temper for fast normal-wave clearing.
3. **Cozy Tank & Mage AoE (Safe Push):** Knight Iron Will + Warm Shield + Mage Cinder Arc for reliably clearing Bosses and high waves without dying.
4. **Early Campfire Loop (Prestige-Focused):** Push to Wave 16–20, Campfire Rest for 2–4 Embers, buy Hearthstone/Whetstone, snowball faster runs.

## 5. Exploit Checklist (Automated Tests Required)
1. Negative/zero/NaN costs or rewards.
2. Infinite currency via Forge → Salvage loop.
3. Runaway exponential stacking (crit cap, haste cap, damage reduction cap, relic caps).
4. Duplicate reward claiming (chest double-click, boss reward repeat without killing boss, double offline claim).
5. Broken prestige reset (retaining gold/hero levels/bag items after Campfire Rest, or farming Embers at wave < 15).
6. Save/load exploits (corrupted JSON, negative gold, future timestamps, NaN stats, > cap skill points).
7. Unintended skill + equipment combo pushing DPS/gold orders of magnitude above baseline.
