# Changelog

All notable changes to Coreloop are documented here. Format loosely follows
[Keep a Changelog](https://keepachangelog.com/); the game is pre-1.0 so saves may need migrations
between minor versions (handled by the versioned save pipeline).

## [0.1.0] — 2026-11-27

First playable release.

### Added
- **Core engine**: break_eternity big numbers, modifier-aggregation system, data-driven content
  registry, recompute + fixed-step tick loop, coupled producer tower, CI/CD pipeline (production-rate
  taps + stock converters), infrastructure generators, resource caps.
- **Save system**: versioned serialize/deserialize, checksummed export/import, backup rotation,
  corruption recovery with migration pipeline, analytic offline progression + welcome-back summary.
- **Content**: 11 resources, 8-tier metaprogramming tower, 4 pipeline stages, 6 infrastructure tiers,
  35 optimizations (incl. 13 persistent prestige-shop upgrades across Career / Architecture /
  Singularity tracks), 16 R&D projects with a full automation
  ladder, 3 skill trees with keystones and mutually-exclusive builds, 3 prestige layers
  (Release / Migration / Singularity), 4 architecture paradigms, 6 automations, 33 achievements,
  6 work items, 5 benchmarks, 11 events, 6 eras, and prestige-currency global passives.
- **UI**: VS Code-style workspace shell (activity bar, resource registry, editor tabs, terminal,
  status bar), 12 panels, interactive skill-tree graph, tooltips with production breakdowns, toasts,
  event and offline modals, command palette, 4 themes (dark/light/midnight/contrast), notation
  toggle, keyboard shortcuts, telemetry charts and a modifier inspector.
- **Tooling**: headless balance simulation harness (`src/sim`), 56 unit/integration tests,
  Playwright e2e smoke + save-persistence tests, GitHub Actions CI, GitHub Pages deploy workflow.
- Documentation: README, CLAUDE, GAME_DESIGN, BALANCING, RESEARCH, ROADMAP.

### Fixed
- **Live re-render flicker & dropped clicks.** The UI rebuilt the whole active
  panel (and sidebar/status/terminal) ~8×/sec, destroying and recreating every
  button each frame. This flickered on hover and dropped clicks whose
  mousedown/mouseup spanned a rebuild. Replaced the rebuild with in-place DOM
  **morphing** (`ui/morph.ts`): elements keep their identity, so there is no
  flicker, hover/focus persist, and clicks always register. Event handlers are
  now set as element properties and tooltip providers stored on the element so
  the latest ones transfer onto preserved nodes; charts draw synchronously.
  Covered by a new e2e regression test.

### Balancing
- Economy coupled so Compute Credits and Commits scale with Lines-of-Code production (taps).
- Logarithmic prestige gains and log-paced Technical Debt / XP to prevent runaway loops.
- Validated via simulation: first reward in seconds, first release ~20 min, no NaN through 10-hour
  runs. See `BALANCING.md`.
