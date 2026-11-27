# RESEARCH.md — Genre research & resulting design decisions

This document records the research that informed **Coreloop**, and how each finding
shaped concrete design decisions. Research was conducted via automated web search in
November 2026.

## Method & limitations (transparency)

Research was performed with a delegated web-research agent using live web search plus
established genre knowledge. **Full-page fetches (WebFetch) were network-restricted in
this environment** — many wikis, `gamedeveloper.com`, Patreon and TV Tropes failed DNS
resolution — so findings below are drawn from **search-result synthesis and secondary
sources rather than complete primary-page reads**. Version-specific numbers (e.g. exact
unlock thresholds in a given patch) should be treated as approximate. This limitation is
disclosed deliberately; nothing in the implementation claims to be validated against a
source we could not actually open.

Games studied: Antimatter Dimensions, Universal Paperclips, Cookie Clicker, Melvor Idle,
Evolve Idle, Synergism, The Prestige Tree / The Modding Tree, NGU Idle, Magic Research 1 & 2,
Increlution, Fundamental, Revolution Idle (2025), The Gnorp Apologue, Idle Research,
A Dark Room, Kittens Game, plus newer/lesser-known titles (Milky Way Idle 2025, Tower
Wizard 2025, Nodebuster, Digseum). Existing dev-themed incrementals (Idle Startup, Developer
Capitalist, "Tech Debt – The Video Game", Idle Dev Startup) were reviewed and found shallow —
confirming open design space for a game that models software's *native* mechanics deeply.

---

## Finding 1 — Engagement comes from compounding, interacting systems, not one climbing number

Across r/incremental_games threads and design postmortems, the consistent answer: pure
"number go up" burns out within an hour. Long-lived games pair the climbing number with
**(a) allocation/opportunity-cost choices, (b) a steady reveal of genuinely new systems, and
(c) automation of the old loop so attention moves to the new outer loop.**

- *Antimatter Dimensions*: a nested doll — 8 dimensions each produce the one below; each
  prestige layer turns the entire previous game into a fast, automated inner loop while
  adding a new resource + ruleset.
- *NGU Idle*: two capped pools (Energy/Magic) allocated across competing systems — the puzzle
  is allocation, not clicking.
- *Melvor Idle*: 20+ skills where training one funds others; "one action at a time" makes
  every session an opportunity-cost decision.
- *Kittens Game*: deep interdependence where a shortage anywhere cascades.

**→ Decision:** Coreloop's engine is built around a **modifier-aggregation core** so systems
interact (any system can contribute to any channel), a **coupled producer tower** (the
metaprogramming tower: Snippet → Script → Macro → Codegen → Compiler → Transpiler →
Metaprogram → Kernel, each producing the tier below), and a **CI/CD production chain** with
buffers. Tech Debt is the cross-cutting coupling that keeps choices meaningful everywhere.

## Finding 2 — Prestige architectures (five distinct shapes)

1. **Nesting-doll layers (Antimatter Dimensions: Infinity → Eternity → Reality → Celestials)** —
   each harder reset converts the layer below into an automated subsystem and adds a new
   currency + ruleset (Infinity Dimensions, then Time Studies + Replicanti, then Glyphs +
   Automator + Black Hole). Mastery is never thrown away; it is compressed into the inner loop.
2. **Tree-of-layers (The Prestige Tree / Modding Tree)** — abstract rows of layers, each a new
   tab/currency; resetting a higher row resets lower rows. Infinitely extensible but reads as
   "content-less scaffolding" without theming. Use as a *skeleton*.
3. **Self-imposed-handicap ascension (Synergism: Corruptions)** — toggle difficulty modifiers
   that nerf gameplay but multiply score. The *difficulty itself* becomes the thing you tune.
4. **Reset-changes-starting-conditions (Evolve Idle)** — MAD / Bioseed / Black Hole resets,
   plus pickable Universe types that rewrite rules; challenge genes as stacked debuffs.
5. **Single-axis lifetime-scaled (Cookie Clicker: Heavenly Chips)** — one transparent prestige
   whose payout scales with *lifetime* output; the design most praised for legibility.

Community cautions: sqrt-style formulas make resetting at the same point earn ≈0 (prevents
spam but can feel punishing); late game can trap you in a pointless reset loop if gain
outstrips spend; "prestige as a crutch to pad thin content" is the cardinal sin.

**→ Decision:** Coreloop uses a **themed nesting-doll spine** mapped to version control &
org growth, with legible Cookie-Clicker-style lifetime scaling for the first layer:
- **L1 Ship Release** (Infinity-tier): reset the codebase for **Reputation (REP)**; unlock a
  permanent skill-tree currency and autobuyers. Gain scales with lifetime LoC/features.
- **L2 Architecture Migration** (Reality-tier): reset releases + infra for **Architecture
  Tokens (ARC)**; pick an **architecture paradigm** (Monolith / Microservices / Serverless /
  Event-Driven) that rewrites production topology — a self-imposed-shape choice echoing Evolve.
- **L3 Autonomous Era / Singularity** (endgame): AI building AI, recursive self-improvement;
  the UI itself is gutted and rebuilt (Universal-Paperclips paradigm shift).
Each layer *accompanies* new systems rather than substituting for them.

## Finding 3 — Skill trees must change rules, not stack percentages

The failure mode is "+X% to Y" on every node. Praised patterns: **mutually-exclusive
forced-choice branches** (AD Time Studies: Active/Idle/Passive paths you can't all take),
**nodes that unlock automation** (removal of manual labor), **nodes that change an object's
behavior** (a building produces a different resource; a generator boosts others instead of
producing), **cross-routing** (share XP between skills), **negative/corruption nodes**, and
**challenge-completion unlocks**. Target **≤30% pure multipliers**.

**→ Decision:** Coreloop's skill trees (Engineering, Infrastructure/DevOps, AI/Research, plus
prestige trees) lead with rule-benders themed to real engineering:
- *Static Typing* → immunity to a whole class of bug/incident events.
- *Monorepo* ↔ *Polyrepo* (exclusive) → shared vs parallel upgrade economies.
- *Microservices* → splits production into parallel lines; *Monolith* → one fat multiplied line.
- *Open Source* → passive offline commits **but** spawns Issues/PRs you must triage.
- *Keystones* gate automation unlocks rather than giving numbers.

## Finding 4 — Automation is earned content, paced manual → autobuyer → rules → scripting

The reference arc (AD): manual clicking → dumb autobuyers (unlocked one at a time) →
tunable autobuyers (thresholds/intervals/bulk) → full **Automator** scripting language.
Automate each inner loop *the moment it stops being interesting*. A concrete complaint to
avoid: gating auto-prestige behind manually prestiging a dozen times.

**→ Decision:** Automation maps to the dev fantasy exactly: manual coding (click) → **junior
devs** (dumb autobuyers) → **CI/CD pipeline** (rule-based: "auto-commit when LoC > X",
"auto-deploy when tests pass") → **AI agents** (policy-driven автоmation of the whole
build-test-ship loop, culminating in recursive self-improvement). Each tier is unlocked by
research/skills right as the prior loop is mastered.

## Finding 5 — Interdependent production chains need buffers, caps, and an upkeep coupling

Kittens Game is the deepest model: raw → refined → built converters; **labor allocation** is
the core choice; **seasons** make catnip swing (and starvation cascades into labor loss);
**storage caps gate everything** (you must build storage before you can afford the next tier);
conditional crafting only flows when upstream buffers are full. Factory/Gnorp games add
spatial throughput bottlenecks.

**→ Decision:** Coreloop models a **CI/CD chain** (LoC → Commit → Build → Deploy → Compute
Credits + XP) where each stage is throughput-limited by inputs, and **infrastructure provides
capacity caps** (server/compute capacity is the warehouse analog — you must scale infra to
"store" more throughput and resources). A shortage upstream ripples downstream. **Tech Debt**
is the upkeep coupling: high debt taxes throughput and raises incident chance, the way low
catnip starves Kittens.

## Finding 6 — Offline should accrue the boring stuff and reserve the interesting decisions

Good: a legible **"while you were away"** summary; reduced-but-fair rate (active out-earns
idle); offline as catch-up, not the main game; an **opt-out toggle**. Bad: punitive caps/
energy timers; returns so large they trivialize the active loop, or so stingy that leaving
feels punished; offline that auto-resolves the *interesting* choices.

**→ Decision:** Coreloop computes offline progression analytically (not by replaying millions
of ticks), banks raw resources at a fair rate with a configurable cap, shows a **"Background
Processing" report** ("while your CI ran…"), and leaves spending/allocation/prestige decisions
for the live session. Offline is toggleable.

## Finding 7 — Why players quit (designed-against)

- **Progress walls** with no new decision for hours (#1 quit trigger).
- **"Newest generator dominates"** (Pecorella, *Math of Idle Games*): if each new unit
  obsoletes the last, there are no choices — just "buy the newest." Fix with synergies so old
  units stay relevant.
- **Dominant single strategy** (no meaningful choice) — but also avoid a strategy space so
  obtuse only a wiki can navigate it. Target *several viable* paths.
- **Prestige-as-punishment / fatigue** (resetting fun without adding a system).
- **Too much required attention** for an "idle" game.
- **Wiki-dependence / opacity** (NGU, AD criticized here).

**→ Decision:** Cross-generator synergies keep lower tiers relevant; multiple viable builds
via exclusive skill nodes and architecture paradigms; every prestige layer adds a system;
in-game **production breakdowns, tooltips, ETA-to-unlock, and contextual guidance** fight
opacity; automation removes babysitting.

## Finding 8 — Pacing: front-load systems; sustain "there's another system?!"

First reward in **seconds**, first new mechanic within a couple **minutes**, first prestige in
the first **1–3 hours**. Reveal 2–3 systems in the first 5–15 minutes (A Dark Room, Cookie
Clicker, AD all do). Long-term: drip new systems so each opens as the previous is mastered;
deliver **paradigm shifts**, not more-of-the-same; don't withhold systems to "save content".

**→ Decision:** Coreloop opens with click-to-code in seconds, auto-production within a minute,
Commits/Compute/R&D within 5–10 minutes, first prestige in ~1–2 hours. Content is gated by
**Eras** (Solo Dev → Team → Startup → Scale-up → Platform → Autonomous) that each introduce a
new resource/ruleset, and reveals are triggered by mastery/stall, not just time.

## Finding 9 — Big numbers & notation

`break_infinity.js` (mantissa+exponent) beats native 1.8e308; **`break_eternity.js`** uses a
layered representation (10↑↑ towers) for effectively unbounded scale — required for deep
prestige. Offer the player a **notation toggle** (scientific / engineering / standard-letters /
logarithmic), because late game is better perceived on a log/exponent scale.

**→ Decision:** Coreloop uses **break_eternity.js** for all unbounded quantities and offers
scientific / engineering / standard / mixed / **logarithmic** notation in settings.

## Finding 10 — Mechanics native to a software theme (used directly)

Tech Debt as the Kittens/Synergism-style coupling; version control as the prestige spine;
the manual→autocomplete→CI/CD→AI-agents automation arc; rule-bending skill nodes themed to
real engineering decisions; a requirements→code→test→deploy→users→revenue production chain
with compute/review capacity as the cap; domain/era discovery ladder; generous legible
offline ("your CI ran overnight"); and a Universal-Paperclips endgame where AI writes AI.

---

## Consolidated design thesis

> Build a **themed nesting-doll prestige spine** (commit → release → migration → autonomous
> singularity); make **Tech Debt** the interdependence coupling that keeps every choice
> meaningful; pace **automation as earned content** culminating in **AI agents = scripting**;
> ensure **skill nodes bend rules** (Static Typing removes a bug class, Microservices
> re-topologizes production); reveal a **new system each time the current one is mastered**
> via Eras; keep **offline generous but legible**; and let the endgame pull a paradigm shift
> so players keep saying *"wait — it's a different game now."*

### Selected sources

Design theory: *The Math of Idle Games* I–III (Pecorella / gamedeveloper.com); Idle Chatter
(GDC 2016); machinations.io idle-games articles; bugnet.io "how to design an idle game";
code.tutsplus "numbers getting bigger".
Libraries: npmjs `break_infinity.js`, `break_eternity.js` (Patashu).
Games & communities: r/incremental_games; Antimatter Dimensions wiki/guide; The Modding Tree
layer-features docs; Synergism guides (game-vault.net); Evolve Idle FAQ/guide; Cookie Clicker
ascension guide; Kittens Game (Steam/metafilter); The Gnorp Apologue dev interview;
incrementaldb reviews (Magic Research 2, Revolution Idle).
