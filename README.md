# Coreloop

**A throughput engineering simulator disguised as a professional developer workspace.**

Coreloop is an original incremental/idle game themed around software engineering. You start as a
solo developer writing code by hand and grow into an autonomous, self-improving software ecosystem,
climbing a metaprogramming tower, running a CI/CD pipeline, managing technical debt, researching
automation, specializing through skill trees, and shipping release after release.

It is deliberately built to look like a real engineering tool — a VS Code-style workspace with an
activity bar, resource registry, editor tabs, a live terminal and a status bar — so it reads as a
dev utility at a glance, not a game.

> This is a game. "Lines of Code", "Compute Credits", "Technical Debt" etc. are game resources.

## Screenshots

![Coreloop workspace — the metaprogramming tower and CI/CD pipeline](docs/screenshots/workspace.png)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/skills.png" alt="Skill-tree graph with keystones and exclusive builds" /><br/><sub><b>Architecture Configuration</b> — three skill trees with keystones and mutually-exclusive builds.</sub></td>
    <td width="50%"><img src="docs/screenshots/prestige.png" alt="Prestige panel with release layers and permanent shop" /><br/><sub><b>Prestige</b> — three nesting layers, architecture paradigms and a permanent shop.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/research.png" alt="R&D tree with timed research and the automation ladder" /><br/><sub><b>R&D Pipeline</b> — timed research that unlocks the automation ladder.</sub></td>
    <td width="50%"><img src="docs/screenshots/automation.png" alt="Automation panel with autobuyers and agents" /><br/><sub><b>Automation</b> — from CI/CD toggles to autonomous agents.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/workspace-light.png" alt="Workspace in the light theme" /><br/><sub><b>Light theme</b> — four themes ship (dark, light, midnight, high-contrast).</sub></td>
    <td width="50%"><img src="docs/screenshots/telemetry-light.png" alt="Telemetry panel with charts and a modifier inspector" /><br/><sub><b>Telemetry</b> — live charts, lifetime stats and a production inspector.</sub></td>
  </tr>
</table>

## Highlights

- **Metaprogramming tower** — an Antimatter-Dimensions-style coupled producer chain (Snippet →
  Script → Macro → … → Self-Modifying Kernel) that generates Lines of Code.
- **CI/CD pipeline** — Commit and Deploy are production-rate "taps" (income scales with how fast you
  write code); Refactor and Provision are converters. Manual until you research automation.
- **Technical Debt** — the cross-cutting tension: ship fast and debt taxes your throughput and
  raises incident risk; refactor to pay it down.
- **R&D + automation ladder** — manual → CI/CD → scripted builds → infrastructure-as-code →
  autonomous agents.
- **Three skill trees** (Engineering, Infrastructure/DevOps, AI/Research) with keystones and
  mutually-exclusive build choices — most nodes change rules, not just numbers.
- **Three prestige layers** — Ship Release → Architecture Migration (pick a paradigm:
  Monolith / Microservices / Serverless / Event-Driven) → Technological Singularity.
- **Eras, milestones, work items, benchmarks, random incidents**, offline progression, four themes,
  configurable number notation, command palette, full save export/import.

## Tech stack

- [Vite](https://vite.dev) + **TypeScript** (strict), **vanilla CSS** (no UI framework)
- [break_eternity.js](https://github.com/Patashu/break_eternity.js) for unbounded big numbers
- [Vitest](https://vitest.dev) (unit/integration) + [Playwright](https://playwright.dev) (e2e)
- GitHub Actions CI + GitHub Pages deployment
- No backend, no accounts, no network requests, no tracking. All data is local.

## Local development

```bash
npm install
npm run dev          # start the dev server (http://localhost:5173)
```

### Scripts

```bash
npm run dev          # Vite dev server
npm run build        # typecheck + production build to dist/
npm run preview      # preview the production build
npm run typecheck    # tsc --noEmit
npm run test         # Vitest unit/integration tests
npm run coverage     # Vitest with coverage
npm run e2e          # Playwright end-to-end tests (builds + previews first)
npm run sim          # headless balance simulation, e.g. `npm run sim 7200`
```

The balance simulation (`src/sim`) runs the real engine headlessly and prints a progression
timeline and checkpoints — the primary tool for tuning the economy. See `BALANCING.md`.

## Build & deploy

The app is a fully static site. Production builds use a base path for GitHub Pages:

```bash
BASE_PATH=/developer-incremental/ npm run build
```

Deployment is automated via `.github/workflows/deploy.yml`: pushing to `main` builds the site and
publishes it to GitHub Pages. **To enable it once:** in the repository, go to
**Settings → Pages → Build and deployment → Source: GitHub Actions**. The deployed site will be at
`https://<owner>.github.io/developer-incremental/`.

`BASE_PATH` is injected automatically in CI from the repository name, so no code changes are needed
to deploy under a different repo name.

## Save system

- **Automatic saving** every 20s (configurable) to `localStorage`, plus a rotating backup slot.
- **Offline progression** is calculated analytically (bounded coarse steps, not millions of ticks)
  at a configurable rate and cap, with a "Background Processing" welcome-back summary.
- **Export / Import** a portable, checksummed save string (Preferences → Save Data) to move
  progress between browsers or machines.
- **Corruption recovery**: a corrupted primary save falls back to the backup, then to a fresh start,
  and the save format is versioned with a migration pipeline for forward compatibility.

## Documentation

| File | Contents |
|------|----------|
| `GAME_DESIGN.md` | Full game design: loop, resources, systems, prestige, progression |
| `BALANCING.md` | Economy formulas, simulation methodology and results |
| `RESEARCH.md` | Genre research and how it shaped the design |
| `ROADMAP.md` | Implemented / planned features, known issues, future content |
| `CHANGELOG.md` | Version history |
| `CLAUDE.md` | Architecture & conventions for contributors (and future AI sessions) |

## License

MIT
