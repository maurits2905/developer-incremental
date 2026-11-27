import { createInitialState, type GameState } from '@/engine/state';
import { getContent } from '@/content';
import type { Content } from '@/content/registry';
import { recompute } from '@/systems/compute';
import { makeQuery } from '@/systems/query';
import type { Computed } from '@/systems/computed';
import type { GameQuery } from '@/engine/types';
import { D, type Decimal } from '@/engine/decimal';

export interface TestCtx {
  content: Content;
  state: GameState;
  q: GameQuery;
  computed: Computed;
  recompute(): void;
}

export function setup(seed = 777): TestCtx {
  const content = getContent();
  const state = createInitialState(0, seed);
  const ctx = {
    content,
    state,
    computed: recompute(state, content),
  } as TestCtx;
  ctx.q = makeQuery(state, () => ctx.computed);
  ctx.recompute = () => {
    ctx.computed = recompute(state, content);
  };
  return ctx;
}

/** Give a resource a specific amount (and lifetime) for test setup. */
export function grant(ctx: TestCtx, res: string, amount: number | string | Decimal): void {
  ctx.state.resources[res] = D(amount);
  ctx.state.lifetime[res] = (ctx.state.lifetime[res] ?? D(0)).add(D(amount));
  ctx.recompute();
}
