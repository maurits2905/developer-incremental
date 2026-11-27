# GAME_DESIGN.md — Coreloop

The complete design of Coreloop. For how research shaped these choices see `RESEARCH.md`; for the
math see `BALANCING.md`.

## 1. Concept & fantasy

You are an engineer on the **Coreloop** platform. You begin writing code by hand and end up
operating an autonomous, recursively self-improving software ecosystem. The whole UI is the
platform's console, so the game reads as real engineering software.

**Design philosophy:** easy to begin, hard to master, continuously surprising. New systems reveal as
old ones are mastered; each prestige layer re-contextualizes everything below it and adds something
genuinely new.

## 2. Core gameplay loop

1. **Write code** (click) → Lines of Code (LoC).
2. Buy the **metaprogramming tower** (producers) to auto-generate LoC.
3. The **CI/CD pipeline** turns LoC output into value: **Commit** (→ Commits) and **Deploy**
   (→ Compute Credits, scaled by Code Quality). Manual at first, automated via research.
4. Spend **Compute Credits** on **infrastructure** (which yields Research Points and amplifies
   production) and **optimizations**.
5. Spend **Research Points** in the **R&D tree** to unlock mechanics and the automation ladder.
6. **Engineering Grade** (from XP) grants **Skill Points** for the **skill trees**.
7. **Technical Debt** accrues from shipping; it taxes throughput and raises incident risk. **Refactor**
   to pay it down. **Code Quality** multiplies rewards.
8. When a run is mastered, **prestige**: Ship Release → Migrate Architecture → Singularity.

## 3. Resources

| Resource | Kind | Role |
|---|---|---|
| Lines of Code (LoC) | primary | tower output; buys low tiers & early upgrades; the "main number" |
| Commits | currency | from the Commit tap; buys mid tower tiers & upgrades |
| Compute Credits (CC) | currency | money from Deploy; buys infra, high tiers, optimizations |
| Research Points (RP) | currency | from infrastructure; buys R&D |
| Engineering XP | quality | log-paced from activity; drives Engineering Grade → Skill Points |
| Technical Debt | debt | accrues from shipping; penalty above tolerance; consumed by Refactor |
| Reliability | quality | from refactoring; feeds Quality |
| Compute Capacity | primary | late resource (vCPU) for autonomous systems |
| Reputation (REP) | meta | Ship Release currency; permanent production + Career track |
| Architecture Tokens (ARC) | meta | Architecture Migration currency; paradigm perks |
| Singularity Shards (SS) | meta | Singularity currency; Autonomous era |

## 4. Production systems

### 4.1 Metaprogramming tower (coupled producers)

An Antimatter-Dimensions-style tower: Snippet → Script → Macro → Codegen → Compiler → Transpiler →
Metaprogram → Self-Modifying Kernel. Each tier's live amount produces the tier below; the bottom
(Snippet) emits LoC. Buying a tier raises both its purchased count and its amount. Higher tiers are
bought with more advanced currencies (LoC → Commits → CC), forcing engagement with the whole economy.

Growth comes from tier coupling + steep geometric cost ratios (no milestone doublings), giving a
steady-exponential curve rather than a double-exponential blowup. Global production and Technical
Debt apply at the LoC output (tier 1), not per tier, to keep the curve controllable.

### 4.2 CI/CD pipeline (taps + converters)

- **Commit** and **Deploy** are **taps**: their output scales with LoC production rate
  (`output/s = factor × LoC/s`), non-consuming. This keeps CC and Commits coupled to how fast you
  write code, so no resource becomes irrelevant. Deploy output scales with Code Quality.
- **Refactor** and **Provision** are **converters** that drain a stock (Debt+CC → Reliability;
  CC → Compute Capacity).
- Every stage is **manual** (click for a burst) until its automation flag is researched, then it runs
  continuously. Allocation sliders tune tap intensity.

### 4.3 Infrastructure (generic generators)

Bought with CC: Dev Workstation, Build Server, Database Cluster, CI Runner Fleet, GPU Node, Data
Center. Each passively yields Research Points and provides **count-scaled** modifiers (throughput,
global production, research speed, RP gain). This is the economy's reinvestment sink and the
"warehouse" analog (research/automation capacity scales with infra).

## 5. Technical Debt & Code Quality (the core tension)

- **Debt** accrues at a log-paced rate driven by shipping activity (and era), reduced by
  `res.debt.gain` modifiers (Linter, Static Typing, Testing). Effective debt above a free allowance
  and tolerance imposes a throughput penalty up to −90% and raises incident risk.
- **Refactor** consumes Debt (costing CC) and builds Reliability.
- **Quality** (from Code Review, Static Analysis, Testing, SRE, Aligned Systems, Fault Tolerance)
  multiplies deploy revenue and reduces incidents.
- The strategic choice: ship fast now (debt, incidents) vs invest in quality/automation.

## 6. R&D and the automation ladder

Timed research bought with RP, the backbone that unlocks mechanics. The automation arc mirrors the
dev fantasy: **manual → CI/CD (auto-commit/deploy) → scripted builds (producer autobuyer) →
infrastructure-as-code (infra autobuyer) → autonomous agents (optimization + research autobuyers) →
recursive self-improvement**. Research also unlocks Refactor, Compute Capacity, observability
(incident automation), and strong production multipliers. Each automation frees a mastered loop so
attention moves outward.

## 7. Skill trees (specialization)

Three trees funded by Skill Points (from Engineering Grade): **Software Engineering**,
**Infrastructure & DevOps**, **AI & Research**. Designed so **most nodes change rules**, not just
numbers:

- **Static Typing** immunizes commits against a class of debt.
- **Scale Up ↔ Scale Out** and **Deep Specialist ↔ T-Shaped Generalist** are mutually-exclusive
  keystones (distinct builds; one locks the other).
- **Aligned Systems ↔ Accelerationism** trade safety for raw output.
- **Flow State** scales with run length; **Scale Out** scales with infrastructure count.

Respec per tree is free, encouraging experimentation. No single build dominates all stages.

## 8. Prestige layers

A themed nesting-doll spine; skills, milestones and benchmarks always carry over.

- **L1 — Ship Release** (currency REP, `log10`-based gain): resets the codebase (LoC, Commits, CC,
  RP, tower, infrastructure, optimizations) but **keeps R&D and skills**, so automation persists and
  subsequent runs are faster. REP permanently multiplies production and funds the **Career track**
  (permanent, persistent upgrades: Build Bot, Release Velocity, CI/CD Templates, Research Culture,
  Async Culture, Automated Releases).
- **L2 — Architecture Migration** (currency ARC): a full re-platform — additionally resets R&D and
  REP — and lets you choose a **paradigm** that reshapes production:
  - *Monolith* (huge production, weaker parallelism), *Microservices* (huge throughput, rewards
    infra), *Serverless* (superb idle economy), *Event-Driven* (balanced, resilient).
  - Funds **Architecture perks** (Architectural Elegance, Platform Economics, Fault Tolerance).
- **L3 — Technological Singularity** (currency SS): the deepest reset (also wipes ARC) for the
  **Autonomous era**. Production scales with Singularity Shards, and the **Singularity shop** (SS-funded,
  persistent) completes the prestige structure: *Full Autonomy* permanently grants every autobuyer and
  the release manager (so you never re-earn automation again), plus *Recursive Bootstrapping* (×3
  production/level), *Omniscient Compiler* (research ×5, RP ×5) and *Singularity Engine* (throughput
  ×5/level). A unique endgame paradigm shift is the next planned depth (see ROADMAP).

## 9. Eras (discovery ladder)

Solo Developer → Small Team → Startup → Scale-up → Platform → Autonomous. Eras gate content tiers and
give the long game narrative shape; reached via lifetime economy milestones and/or prestige progress.

## 10. Optional objectives

- **Work Items (contracts)**: accept client objectives for one-off rewards (CC, RP, Skill Points,
  Reliability); auto-complete when met.
- **Benchmarks (challenges)**: constrained runs (Constrained Compute, Legacy Codebase, Bare Metal,
  Artisanal Software, Frugal Architecture) that reset the codebase layer and apply a handicap; clearing
  the goal grants a permanent reward.
- **Milestones (achievements)**: 33 of them, each a small permanent production bonus; several are
  secret, with quiet developer humor.
- **Incidents & events**: debt-weighted incidents (memory leaks, outages, CVEs) and opportunities/
  discoveries (Hacker News front page, grants, legacy code), each a real trade-off; ignored events
  auto-resolve safely. On-call automation can handle incidents.

## 11. Quality of life

Buy 1/10/100/Max, bulk purchasing, configurable automation, allocation sliders, command palette,
tooltips with production breakdowns, ETA via rates, live terminal log, production charts, modifier
inspector, scientific/engineering/standard/mixed notation, four themes (dark/light/midnight/contrast),
reduced-motion, keyboard shortcuts, autosave + manual save, export/import, offline progression with a
"Background Processing" summary, pause-on-hide save.

## 12. Pacing targets (active optimal play; see BALANCING.md)

First LoC in seconds · auto-production within a minute · Commits/CC/RP in the first ~5 minutes ·
first Release ~20–30 minutes · steady exponential growth thereafter · deeper prestige layers extend
the game well beyond. Real casual play is several times slower than the optimizer.
