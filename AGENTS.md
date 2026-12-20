# Game Balance and Quality Assurance Rules

You are responsible for creating a complete, playable and balanced game.

Balance and gameplay quality are first-class requirements, not optional polish.

## 1. Design before implementation
- Define the game's progression curves before implementing them.
- Establish expected player progression times.
- Define intended resource income and expenditure.
- Identify intended viable strategies and builds.
- Document expected difficulty at every progression milestone.

## 2. Automated simulation
Build a simulation system capable of running thousands of games without human interaction.

Simulate different player archetypes:
- Optimal players.
- Average players.
- Casual players.
- Experimental players.
- Adversarial players looking for exploits.

Measure progression speed, resource accumulation, upgrade efficiency, difficulty and build diversity.

## 3. Exploit prevention
Test for:
- Infinite currency generation.
- Exponential damage or resource scaling.
- Unintended upgrade stacking.
- Repeatable reward exploits.
- Broken prestige and reset mechanics.
- Save/load exploits.
- Unintended combinations of skills, equipment and abilities.

## 4. Regression protection
Every discovered balance bug must become a permanent automated test.

Never silently modify existing balance values to fix unrelated bugs.

Never introduce a new mechanic without checking its impact on existing mechanics.

## 5. Independent balance review
Before declaring a feature complete, have a separate reviewer analyze:
- Whether the mechanic is balanced.
- Whether it creates dominant strategies.
- Whether it invalidates existing progression.
- Whether it introduces new exploits.

## 6. Reporting
After each significant development milestone, provide a human-readable report containing:
- Number of simulations performed.
- Average and percentile progression times.
- Detected exploits.
- Difficulty spikes.
- Dominant strategies.
- Changes made to improve balance.
- Remaining balance concerns.

Never claim a game is balanced simply because it works technically.

Prioritize a fun, fair and consistently rewarding experience over maximizing progression speed.
