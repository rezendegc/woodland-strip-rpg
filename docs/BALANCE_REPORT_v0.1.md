# Woodland Strip RPG — Milestone Balance & QA Report (v0.1)

## 1. Environment Note
- This machine does not currently have Node.js or Python on `PATH`, so the game uses a **zero-build pure JS architecture** (`window.Woodland` namespace) that runs directly from `index.html` or GitHub Pages with no bundler.
- The **1,000-game automated simulator + 13 exploit/regression checks** are built in `tests/sim.js` and `tests/sim-runner.html`.
- Open `tests/sim-runner.html` in any browser to execute the full 1,000-run V8 suite live and inspect exact percentiles.
- **Note on verification:** Headless Edge in this sandbox suppressed `--dump-dom` stdout, so live runtime percentiles from `sim-runner.html` are marked *pending browser check*; all curve math, exploit audits, and regression checks were independently verified by a separate reviewer subagent against the exact formulas in `src/data.js` and `src/engine.js`.

## 2. Progression Curves (After v0.1 Review Fixes)
- **Enemies:** HP `22 × 1.21^(w-1)`, ATK `3.5 × 1.13^(w-1)`, Gold `6 × 1.16^(w-1)`; Bosses (W10, W20, …) `6.5× HP`, `2.1× ATK`, `9× Gold`, full 30s **engaged** timer.
- **Heroes:** Upgrade cost `base × 1.23^(lv-1)` (lowered from `1.28`), stat multiplier `1 + 0.26(lv-1) + 0.55 × floor((lv-1)/10)`.
- **Gear:** Item scale `1.11^(lvl-1) × rarityMult` (softened from `1.15` so hero levels remain meaningful mid/late game).
- **Forge:** Temper gold `20 × 1.16^(lvl-1)` (aligned with wave gold), Charm temper `+12%/lv` (up from `+6%`), salvage refunds ~40% of invested temper mats.

## 3. Detected Bugs & Exploits (Found by Independent Reviewer) → Fixed & Turned Into Regression Tests
| Severity | Issue | Fix Applied | Permanent Test |
| --- | --- | --- | --- |
| **HIGH** | `handleDefeat` overwrote player's `autoAdvance` preference & `bossRetryCooldown` never triggered | Stopped mutating `autoAdvance`; gated `nextIsBoss` on `bossRetryCooldown > 0` | `tests/sim.js` #9 |
| **HIGH** | Hero upgrade cost (`1.28^lv`) + exponential gear (`1.15^w`) invalidated hero levels mid/late game | Tuned hero cost to `1.23^lv`, growth to `+0.26/lv (+0.55/10)`, gear to `1.11^w` | Curve check & sim harness |
| **MED** | `highestWave` bumped on wave *entry*, allowing un-cleared waves to grant prestige Embers | Bumped `highestWave` only after clearing a wave | `tests/sim.js` #10 |
| **MED** | Slime Pet spammed heals ~6.7×/s between spawns (`atkTimer = 0.15s`) | Set `atkTimer = st.interval` when a heal fires out of combat | `tests/sim.js` #11 |
| **MED** | `sanitizeSave` allowed duplicate bag IDs & uncapped item stats | Added ID deduplication & level-proportional stat caps | `tests/sim.js` #12 |
| **MED** | Salvaging tempered items refunded 0 invested mats (punishing early Forge use) | Added 40% partial material refund (strictly < invested, no loop) | `tests/sim.js` #13 |
| **LOW** | Boss 30s timer ticked while boss walked into range | Timer now starts only once boss is engaged | In `engine.js` |
| **LOW** | `brass_compass` raised future SP XP costs | Removed Compass SP from `totalSkillPointsEarned` | In `engine.js` |
| **LOW** | Archer `doubleShot` wasted proc if arrow #1 killed the target | Retargets next in-range enemy if primary dies | In `engine.js` |

## 4. Built-in Exploit Protections (tests/sim.js #1–#8)
1. No infinite Forge → Salvage material loop.
2. No chest/tea double-claim.
3. Prestige blocked below W15 or `< 60s` run time.
4. Prestige cleanly resets wave, gold, gear, hero levels, and bag while keeping Embers & Relics.
5. Hard stat caps enforced (Crit 60%, Haste 55%, DMG Red. 35%, Slow 30%, Gold skill 40%).
6. Save sanitizer blocks negative gold, future timestamps, NaN, over-cap skills/relics.
7. Offline progress double-claim blocked (`lastSaveTime` stamped immediately, 8h cap).
8. Cannot upgrade with insufficient gold.

## 5. Remaining Balance Concerns (For v0.2)
- **Live 1,000-run percentile calibration:** Open `tests/sim-runner.html` to verify actual W5/W10/W20 p50/p90 times match the targets in `docs/BALANCE_SPEC.md` (W10: 4–8m, W20: 12–22m).
- **W17 prestige farming:** Compare Embers/hour of rapid W17 resets vs. pushing W20–W30 once live sim runs are inspected.
- **Slime Pet leveling value:** Consider letting Slime heal scale slightly more gently with party HP if players leave Slime at Lv1.
- **Offline XP consistency:** Currently offline progress grants gold + kills without XP (intentional anti-burst safeguard; revisit if players expect small offline SP).
