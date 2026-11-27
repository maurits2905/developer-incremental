import './styles/index.css';
import { getContent } from './content';
import { loadFromLocal } from './engine/save';
import { Game } from './engine/game';
import { mountApp } from './ui/app';
import { applyTheme, applyReducedMotion } from './ui/theme';
import { initTooltips } from './ui/tooltip';
import { initToasts } from './ui/toasts';
import { setNotation } from './engine/format';

function setBoot(msg: string): void {
  const el = document.getElementById('boot-status');
  if (el) el.textContent = msg;
}

function boot(): void {
  try {
    setBoot('loading content…');
    const content = getContent();

    setBoot('restoring workspace…');
    const { state, warning, source } = loadFromLocal();

    // apply persisted preferences before first paint
    applyTheme(state.settings.theme);
    applyReducedMotion(state.settings.reducedMotion);
    setNotation(state.settings.notation);

    const game = new Game(content, state);

    // offline progression for time elapsed since last save/tick
    if (source !== 'new') {
      const elapsed = Date.now() - state.meta.lastTick;
      if (elapsed > 10_000) {
        setBoot('computing background processing…');
        game.applyOffline(elapsed);
      }
    }

    initTooltips();
    initToasts(state.settings.reducedMotion);

    game.start();
    mountApp(game, { warning });

    // expose for debugging / diagnostics (not used by production UI)
    (window as unknown as { coreloop: unknown }).coreloop = game;

    const bootScreen = document.getElementById('boot-screen');
    if (bootScreen) {
      bootScreen.classList.add('hide');
      setTimeout(() => bootScreen.remove(), 300);
    }

    // save on unload
    window.addEventListener('beforeunload', () => game.save());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') game.save();
    });
  } catch (err) {
    console.error('Boot failure', err);
    setBoot('boot failed: ' + (err as Error).message);
  }
}

boot();
