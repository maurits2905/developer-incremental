# CLAUDE.md — project guide for contributors & future sessions

This file is the fast path to being productive in this codebase. Read it before making changes.

## Vision

Coreloop is an **original, premium incremental game** themed as a professional software-engineering
workspace. Two non-negotiables:

1. **It must read as a real dev tool**, not a game (VS Code-ish; no cartoon/gaming aesthetics).
2. **Depth over feature count**: every system interacts; avoid "another multiplier" for its own sake.

See `GAME_DESIGN.md` for the design and `RESEARCH.md` for the genre findings that drove it.

## Tech & commands

- Vite + TypeScript (strict) + vanilla CSS. break_eternity.js for big numbers. Vitest + Playwright.
- **TypeScript 7 / Vite 8 / Vitest 5** — newer than some tooling docs; `baseUrl` is removed (we use
  relative `paths`).
- Commands: `npm run dev | build | typecheck | test | coverage | e2e | sim [seconds]`.
- Always `npm run typecheck` and `npm run test` before committing. `npm run build` also typechecks
  tests (keep tests type-clean).

## Architecture (data-driven engine + declarative content + imperative UI)

```
src/
  engine/        # pure-ish engine, no DOM
    decimal.ts     break_eternity wrapper + helpers (geometricSum, maxAffordableGeometric, softcap)
    format.ts      number formatting + notation modes
    types.ts       ALL content type definitions + GameQuery interface
    state.ts       GameState shape, createInitialState, small state helpers, Settings, SAVE_VERSION
    save.ts        serialize/deserialize, export/import, versioned migrations, corruption recovery
    offline.ts     bounded offline progression
    game.ts        Game orchestrator: holds state/computed, tick loop, actions, reactivity
  systems/       # engine logic operating over content + state
    modifiers.ts   Modifiers: folds contributions per channel (base -> +add -> xmult -> ^pow)
    computed.ts    Computed snapshot type
    compute.ts     recompute(): state+content -> Computed (THE core derivation)
    query.ts       makeQuery(): read-only GameQuery over state+computed
    production.ts  tick(): advances tower, generators, processes, debt/xp, caps, research
    purchase.ts    buy producers/generators/upgrades, research, skills; cost math; respec
    prestige.ts    applyReset, performPrestige, gain/canPrestige
    events.ts      event scheduler + resolution (seeded RNG, temp effects)
    automation.ts  runAutomation(): autobuyers, auto-release, incident policy
    progression.ts checkProgression(): unlock reveals, era, achievements, contracts, research queue
  content/       # DECLARATIVE game content (data, closures for dynamic values)
    registry.ts    Content type + buildContent() (indexes + validates uniqueness)
    helpers.ts     effect constructors (mult/add/pow), condition helpers, per-level providers
    index.ts       assembles all defs/* into getContent()
    defs/*.ts      resources, producers, processes, generators, upgrades, prestige-upgrades,
                   research, skills, prestige, architectures, automation, achievements,
                   contracts, challenges, events, eras, globals
  ui/            # imperative DOM UI (no framework)
    app.ts         shell + render loop + routing + status/sidebar/terminal
    panels/*.ts    one module per view (workspace, infra, optimize, rnd, skills, …)
    widgets.ts, dom.ts, icons.ts, tooltip.ts, toasts.ts, palette.ts, modals.ts, theme.ts
  sim/           # headless balance simulation (engine driven by a scripted optimizer)
  main.ts        # bootstrap: load -> offline -> mount -> start
tests/           # Vitest + Playwright (tests/e2e)
```

### The core loop

- `recompute(state, content) -> Computed` gathers all modifier contributions (globals, upgrades,
  research, skills, achievements, generators, challenge rules/rewards, temp effects, architecture),
  derives flags/era/quality/debt/caps/grade/skill-points, and computes producer outputs, process
  I/O, flat production and net display rates. It is **pure and cheap-ish**; run it only when state
  changes (purchases, unlocks, prestige, expiring temp effects), never every frame.
- `tick(state, content, computed, dtSeconds)` advances the world using the cached `Computed`.
- `Game` ties them together: `markDirty()` + `ensureComputed()`; a fixed-step accumulator pump
  driven by rAF + a setInterval backup; big real-time gaps route to `applyOffline`.

### Modifier channels (the extensibility backbone)

Effects contribute to named string channels, folded as `base -> +Σadd -> ×Πmult -> ^pow` (see
`systems/modifiers.ts`). Multiplier channels default to base 1, additive to 0. Key channels:

| Channel | Meaning (default) |
|---|---|
| `global.prod` | global production multiplier (×1) |
| `producer.out` | tower LoC output multiplier (×1) |
| `prod.<id>.out` / `prod.<id>.cost` | per-producer output / cost |
| `gen.<id>.out` / `gen.<id>.cost` | per-generator output / cost |
| `proc.<id>.tput` / `global.tput` | per-process / all throughput |
| `global.cost` / `global.producerCost` / `global.genCost` / `upg.cost` / `research.cost` | cost multipliers |
| `research.speed` | research duration multiplier |
| `quality` | Code Quality multiplier (×1), scales deploy rewards |
| `res.<id>.gain` | per-resource yield multiplier (e.g. `res.cc.gain`, `res.debt.gain`, `res.rp.gain`, `res.xp.gain`) |
| `debt.free` (+0), `debt.tolerance` (base 100), `incident.risk` (×1) | debt/incident tuning |
| `click.power` (×1), `click.xp` (×1) | manual code |
| `offline.rate` (globals set base ×0.5) | offline production fraction (clamped ≤1) |

To make a new bonus, add an `Effect` to the right content item targeting a channel. No engine change.

## How to add content (the common case — no engine edits)

- **Resource**: add to `defs/resources.ts` (give `kind`, `color`, `unlock`).
- **Producer tier**: `defs/producers.ts` — keep tiers contiguous (1..n); growth comes from coupling
  + steep cost ratios (NO milestone doublings — they cause double-exponential blowups).
- **Process**: `defs/processes.ts` — set `tapSource` for income that scales with a resource's
  production (non-consuming), or `inputs` for a stock converter.
- **Generator (infra)**: `defs/generators.ts` — `effects` are count-scaled (read `q.count(id)`).
- **Upgrade**: `defs/upgrades.ts` — `effects` are applied once when owned; author per-level scaling
  inside the value closure (helpers: `perLevelMult`, `perLevel`). Set `persistent: true` for
  prestige-shop upgrades that must survive resets.
- **Research / Skill / Prestige / Achievement / Contract / Challenge / Event / Era**: respective
  `defs/*.ts`. All reference resources/flags by id.
- Register nothing manually — `content/index.ts` already spreads each `defs/*` array. Add new upgrade
  categories to `upgrades` or `prestige-upgrades` arrays.

Content validation lives in `tests/content.test.ts` (ref integrity, **skill reachability** — never
require two mutually-exclusive nodes — flag grantability, contiguous tiers). Run tests after edits.

## Save compatibility (important)

- `GameState` is intentionally a bag of `Record<string, …>` so new content never changes the shape.
- Bump `SAVE_VERSION` in `state.ts` and add a migration in `save.ts`'s `migrations` map only for
  **breaking** structural changes. Adding content ids needs no migration.
- `deserialize` fills defaults for missing fields and sanitizes NaN decimals; keep it tolerant.
- Prefer additive changes. Don't rename resource/flag ids in use without a migration.

## Balancing discipline

- The economy is **coupled and logarithmic-at-the-top**: CC/commits scale with LoC production
  (taps); prestige gains are `log10`-based so they never outstrip spend. Don't reintroduce `sqrt`/
  polynomial prestige gains on a resource that itself grows exponentially — it runs away.
- Debt & XP accrue at **log-paced** rates gated on shipping (see `compute.ts` step 8b).
- Validate with `npm run sim <seconds>` and the sim tests. Targets in `BALANCING.md`.
- Never claim real playtesting of hundreds of hours — only simulation has been done.

## Constraints / gotchas

- `noUncheckedIndexedAccess` is on: index access is `T | undefined` — guard or `?? default`.
- `verbatimModuleSyntax` is on: use `import type` for types.
- UI updates the active panel (and sidebar/status/terminal) on a timer by **morphing** the existing
  DOM in place (`ui/morph.ts`), not rebuilding it. This keeps element identity so there is no
  flicker and clicks never drop mid-interaction. Consequences for authoring panels: event handlers
  are set as element properties and tooltip providers are stored on the element, so morph transfers
  the latest ones onto preserved nodes — **write handlers/tips to read current state at call time
  is not required** (the freshly-built handler is transferred each frame), but prefer delegating buy
  actions to self-checking `game.*` methods anyway. Canvases are replaced wholesale (draw them
  synchronously). Panels with persistent inputs still set `staticRender: true` (skips timer updates);
  morph also avoids clobbering a focused input's value.
- Meta/prestige currencies live in `state.meta_currencies`, NOT `state.resources` — read them
  accordingly (the sidebar and prestige UI handle this).
- Don't run `playwright install` locally in this environment; Playwright config resolves the
  pre-installed Chromium. In CI the workflow installs it.

## Definition of done for a change

Typecheck clean, unit + e2e tests pass, `npm run sim` shows no NaN and sane pacing, the UI renders
without console errors (screenshot if visual), docs/CHANGELOG updated for notable changes.
