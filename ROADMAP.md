# ROADMAP.md

Status of Coreloop and where it can go next. See `CLAUDE.md` for how to extend safely.

## Implemented (v0.1.0)

**Engine**
- break_eternity big-number layer; number formatting with 4 notation modes.
- Modifier-aggregation core (named channels, deterministic fold order) powering all bonuses.
- Data-driven content registry with build-time id validation.
- Recompute pipeline → `Computed` snapshot; fixed-step tick loop; dirty-flag recompute.
- Coupled producer tower, pipeline taps + converters, infrastructure generators, resource caps.
- Versioned save: serialize/deserialize, export/import (checksummed), backup rotation, corruption
  recovery, migration pipeline, NaN sanitization.
- Analytic bounded offline progression with welcome-back report.

**Content**
- 11 resources (incl. 3 prestige currencies); 8-tier metaprogramming tower; 4 pipeline processes;
  6 infrastructure generators; ~22 run optimizations + 13 persistent prestige-shop upgrades
  (Career / Architecture / Singularity);
  16 R&D projects (full automation ladder); 3 skill trees (~27 nodes, keystones, exclusives);
  3 prestige layers; 4 architecture paradigms; 6 automations; 33 achievements; 6 work items;
  5 benchmarks; 11 events; 6 eras; global prestige passives.

**UI** — VS Code-style shell (activity bar, resource registry, editor tabs, terminal, status bar),
12 panels, skill-tree graph view, tooltips with breakdowns, toasts, event/offline modals, command
palette, 4 themes, keyboard shortcuts, charts, modifier inspector.

**Tooling** — headless balance simulation, 56 unit/integration tests, 2 Playwright e2e tests,
GitHub Actions CI, GitHub Pages deploy workflow.

## Known issues / limitations

- **L3 (Singularity) lacks a unique mechanic**: the layer, currency, reset, scaling passive and a
  full **Singularity shop** (Full Autonomy / Recursive Bootstrapping / Omniscient Compiler /
  Singularity Engine) all exist and work, so it is a complete prestige layer. What it still lacks is a
  *bespoke new system* unique to the Autonomous era — the intended Universal-Paperclips-style paradigm
  shift where AI builds AI and the UI itself transforms. Highest-value next work.
- **Debt is easy to neutralize under optimal play** (see `BALANCING.md`); tune so it stays a live
  decision deeper into the game.
- **Late-game (post-L2) balance is under-validated** — the sim only exercises the release loop.
- Production charts start empty on load (samples accumulate live); could seed from a saved ring
  buffer.
- The modifier inspector labels some global passives generically ("base"); could label by source.
- No audio (by design — the brief wants no mandatory audio).

## Planned improvements (prioritized)

1. **Flesh out the Autonomous era (L3)**: a distinct endgame system — e.g. autonomous agents as a
   resource you allocate to objectives, recursive research that rewrites earlier systems, and a
   visible UI shift. Extend the sim to cover L2/L3 for balance.
2. **Deepen Technical Debt tension**: incident severity scaling, a "debt interest" mechanic, or
   quality/debt feeding a visible reliability SLO with consequences.
3. **More skill-tree cross-synergies and hidden nodes**; a prestige/meta skill tree funded by REP.
4. **Contract/benchmark variety**: repeatable scaling benchmarks, timed contracts, deadline risk.
5. **Resizable panels & draggable layout**; persist panel/tab layout.
6. **More events & era-specific flavor**; a discoveries/collection log.
7. **Accessibility pass**: full keyboard navigation of the tree, ARIA on interactive rows,
   focus-visible styling, screen-reader labels on dynamic regions.
8. **Save slots / cloud export** (still local-only, just multiple named slots).
9. **New Game+ / mastery modifiers** after first Singularity.

## Technical debt (code)

- UI re-renders whole panels on a timer; fine at current scale, but a light diffing/keyed-list layer
  would reduce churn for very large trees/tables.
- Some panels recompute derived values inline that could be memoized.
- The event temp-effect system stores resolved contributions; a richer system could support stacking
  rules and visible timers per effect (there is a `temp` array but no dedicated UI surface yet).

## Balancing concerns to monitor

- Debt relevance across playstyles (above).
- Prestige cadence past L1 (ensure migrations feel earned, not spammy).
- REP/ARC passive strength vs run length as more multipliers stack.
