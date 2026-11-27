# BALANCING.md — economy model, formulas & simulation results

All balancing has been validated via **simulation only** (`src/sim`), not real playtesting. The sim
drives the real engine with a scripted "active optimizer" (8 clicks/s, instant greedy max-buy of
everything affordable, greedy research/skills, auto-process once unlocked, auto-release when the
payoff is worthwhile). Real casual play is several times slower, so treat sim timings as an
optimistic lower bound.

Run it yourself: `npm run sim 7200` (seconds). Sim assertions live in `tests/sim.test.ts`.

## Design targets

| Checkpoint | Intended experience |
|---|---|
| seconds | first LoC from clicking |
| ~1 min | first auto-production (Snippet) |
| ~2–5 min | Commits, Compute Credits, Research Points online |
| ~20–30 min | first Major Release (prestige L1) |
| hours | Architecture Migration (L2), paradigm choice |
| long game | Singularity (L3), Autonomous era |

The guiding rule (from `RESEARCH.md`): **costs grow exponentially, production grows via coupling,
and prestige currency grows logarithmically** so gain never outstrips spend.

## Key formulas

### Producer tower
- Cost of the *n*-th purchase: `costBase × costMult × costRatio^n` (geometric). Bulk/Max use the
  geometric series sum and its inverse (`src/engine/decimal.ts`).
- Output per unit/sec: `baseProd × mult(prod.<id>.out)`. Tier-1 additionally ×`producer.out`,
  ×`global.prod`, ×`(1 − debtPenalty)`, ×`res.loc.gain`.
- Cost ratios climb from 1.40 (Snippet) to 1.90 (Kernel); base outputs 0.5 → 0.1. **No milestone
  doublings** — the coupling alone provides growth, which keeps the curve steady-exponential instead
  of double-exponential (an earlier version with ×2-every-10 milestones reached 1e60,000,000,000 in
  5 minutes; removing them fixed it).

### Pipeline taps (Commit / Deploy)
- `output/s = baseThroughput × mult(proc.<id>.tput) × gross[tapSource] × (quality if scaleByQuality)`.
  Commit: `0.03 × LoC/s → Commits`. Deploy: `0.06 × LoC/s × Quality → CC`. Because they scale with LoC
  production, CC and Commits track LoC and never become irrelevant.

### Debt & XP (log-paced, `compute.ts` step 8b)
- `shipLog = log10(1 + CC/s)`, `codeLog = log10(1 + LoC/s)`.
- `debtAccrual/s = mult(res.debt.gain) × shipLog × (0.5 + 0.2 × era)` — zero before you ship.
- `xpRate/s = mult(res.xp.gain) × (1.3 × shipLog + 0.3 × codeLog)`.
- **Debt penalty**: `eff = max(0, debt − free)`, `penalty = min(0.9, eff / (eff + tolerance))`.
  `free` base 25, `tolerance` base 100 (raised by research/skills). Refactor consumes debt.

### Engineering Grade (Skill Points)
- `cumulativeXp(g) = 100 × (1.7^g − 1) / 0.7`; `grade = floor(log_1.7(XP × 0.7/100 + 1))`, capped 2000.
  Using layered logs keeps grade finite and paced even at extreme XP.

### Prestige gains (logarithmic)
- Ship Release (REP): `floor((log10(CC) − 3) × 4)`, min CC 1e4. (1e4→4, 1e6→12, 1e30→108.)
- Architecture Migration (ARC): `floor((log10(1+REP) − 1) × 3)`, min REP 80.
- Singularity (SS): `floor(log10(1+ARC) × 2)`, min ARC 8.

### Prestige passives (globals)
- REP: `×(1 + 0.2·REP)` global production, `×(1 + 0.05·REP)` CC gain.
- ARC: `×1.5^ARC` global production (ARC is rare).
- SS: `×(1 + 3·log10(1+SS))` global production.
- Milestones: `×(1 + 0.02 × count)` global production.

## Simulation results (active optimizer, seed 12345)

Representative 2-hour run:

| time | era | grade | LoC | CC | debt | REP | LoC/s | CC/s |
|---|---|---|---|---|---|---|---|---|
| 1m | 0 | 0 | 29 | 0 | 0 | 0 | 5 | 0 |
| 5m | 0 | 1 | 3.6e3 | 10.5 | 0 | 0 | 203 | 0 |
| 15m | 0 | 3 | 5.1e5 | ~1 | 0 | 0 | 1.2e5 | 0 |
| 30m | 4 | 7 | 6.3e15 | 3.4e16 | 3.1 | 39 | 3.5e15 | 9.8e16 |
| 1h | 5 | 11 | 1.4e26 | 1.0e27 | 5.6 | 39 | 6.6e24 | 3.0e26 |
| 2h | 5 | 13 | 7.6e28 | 1.7e30 | 6.2 | 137 | 2.0e27 | 2.6e29 |

- **First commit ~5s, first CC ~138s, first Release ~1265s (~21 min, +11 REP).**
- No NaN/Infinity through 10-hour runs; growth tapers as a release-only loop plateaus (which is where
  a player migrates to L2).

## Known balancing concerns (honest)

- **Debt impact under optimal play is mild**: the greedy optimizer researches Refactor automation
  quickly, which keeps debt near zero. Debt has real teeth when neglected (penalty reaches −90%, as
  seen with large offline accumulation), but a min-maxer largely sidesteps it. Candidate tweaks:
  scale tolerance less aggressively, or make early incidents bite harder, so debt stays a live
  decision longer. Being monitored.
- **Era 5 can be reached in ~35 min of optimal play** via lifetime-CC thresholds; deeper prestige
  (L2/L3) content is what should carry the long game — L3 depth is currently a scaffold (see ROADMAP).
- Sim is an upper-bound optimizer; it does not model L2/L3 loops (release-only), so late-game
  balance beyond the first migration is less validated.

## Methodology notes

- Checkpoints at 1m/5m/15m/30m/1h/2h/5h/10h. The sim flags NaN in any resource.
- `src/sim/snapshot.ts` exports a mid-game save for UI screenshots/manual inspection.
- When changing economy constants, re-run `npm run sim` and the sim tests, and update this file.
