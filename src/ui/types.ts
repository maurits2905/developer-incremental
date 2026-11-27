import type { Game } from '@/engine/game';
import type { BuyAmount } from '@/systems/purchase';

export interface UICtx {
  game: Game;
  buyAmount: BuyAmount;
  setBuyAmount(a: BuyAmount): void;
  open(id: string): void;
  openModal(el: HTMLElement): void;
  closeModal(): void;
  /** Force an immediate re-render of the active panel. */
  refresh(): void;
}

export interface PanelMeta {
  id: string;
  title: string;
  icon: string;
  group: 'build' | 'optimize' | 'advance' | 'meta';
  /** Panel visible in activity bar only when this passes. */
  unlock?: (game: Game) => boolean;
  /** Don't auto re-render on the timer (panels with live inputs). */
  staticRender?: boolean;
  /** Small badge count in the activity bar. */
  badge?: (game: Game) => number | string | null;
  /** Red alert badge (e.g. active incident). */
  alert?: (game: Game) => boolean;
}

export interface PanelModule {
  meta: PanelMeta;
  render: (ctx: UICtx) => HTMLElement;
}
