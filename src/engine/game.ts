import { Decimal, D, ZERO } from './decimal';
import type { GameQuery, Notification } from './types';
import {
  type GameState,
  type Settings,
  addRes,
  getRes,
  incStat,
  pushLog,
  createInitialState,
} from './state';
import type { Content } from '@/content/registry';
import { recompute } from '@/systems/compute';
import { tick } from '@/systems/production';
import { makeQuery } from '@/systems/query';
import type { Computed } from '@/systems/computed';
import {
  buyProducer as doBuyProducer,
  buyGenerator as doBuyGenerator,
  buyUpgrade as doBuyUpgrade,
  startResearch as doStartResearch,
  buySkill as doBuySkill,
  respecSkills as doRespec,
  type BuyAmount,
} from '@/systems/purchase';
import { runProcess } from '@/systems/production';
import { evalNum } from '@/systems/compute';
import { performPrestige as doPrestige, applyReset } from '@/systems/prestige';
import { runAutomation } from '@/systems/automation';
import { rollEvents, applyEventChoice } from '@/systems/events';
import { checkProgression } from '@/systems/progression';
import { simulateOffline, type OfflineReport } from './offline';
import { saveToLocal, exportSave as doExport } from './save';

const OFFLINE_THRESHOLD_MS = 25_000;

export class Game {
  state: GameState;
  content: Content;
  computed: Computed;
  q: GameQuery;

  private dirty = false;
  private carry = 0;
  private running = false;
  private rafId = 0;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private lastAutosave = 0;

  private renderListeners = new Set<() => void>();
  private toastListeners = new Set<(n: Notification) => void>();
  pendingOffline: OfflineReport | null = null;

  constructor(content: Content, state?: GameState) {
    this.content = content;
    this.state = state ?? createInitialState();
    this.q = makeQuery(this.state, () => this.computed);
    this.computed = recompute(this.state, this.content);
  }

  // ---------- reactivity ----------
  onRender(fn: () => void): () => void {
    this.renderListeners.add(fn);
    return () => this.renderListeners.delete(fn);
  }
  onToast(fn: (n: Notification) => void): () => void {
    this.toastListeners.add(fn);
    return () => this.toastListeners.delete(fn);
  }
  private notify(): void {
    for (const fn of this.renderListeners) fn();
  }
  private emit(notes: Notification[]): void {
    for (const n of notes) for (const fn of this.toastListeners) fn(n);
  }

  markDirty(): void {
    this.dirty = true;
  }
  recomputeNow(): void {
    this.computed = recompute(this.state, this.content);
    this.dirty = false;
  }
  private ensureComputed(): void {
    if (this.dirty) this.recomputeNow();
  }

  // ---------- loop ----------
  start(): void {
    if (this.running) return;
    this.running = true;
    this.state.meta.lastTick = Date.now();
    this.lastAutosave = Date.now();
    const raf = () => {
      if (!this.running) return;
      this.pump(Date.now());
      this.rafId = requestAnimationFrame(raf);
    };
    this.rafId = requestAnimationFrame(raf);
    // backup driver for background tabs where rAF is paused
    this.intervalId = setInterval(() => this.pump(Date.now()), 500);
  }
  stop(): void {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.intervalId) clearInterval(this.intervalId);
    this.intervalId = null;
  }

  private pump(now: number): void {
    const elapsed = now - this.state.meta.lastTick;
    if (elapsed <= 0) return;
    if (elapsed > OFFLINE_THRESHOLD_MS) {
      this.applyOffline(elapsed);
      this.state.meta.lastTick = now;
      this.recomputeNow();
      this.notify();
      return;
    }
    const hz = Math.max(4, Math.min(60, this.state.settings.tickHz || 20));
    const dt = 1 / hz;
    let acc = elapsed / 1000 + this.carry;
    let steps = 0;
    const maxSteps = hz * 5;
    while (acc >= dt && steps < maxSteps) {
      this.ensureComputed();
      const r = tick(this.state, this.content, this.computed, dt);
      if (r.researchCompleted) this.dirty = true;
      acc -= dt;
      steps++;
    }
    this.carry = Math.min(acc, dt); // avoid unbounded carry
    this.state.meta.lastTick = now;
    this.postStep();
    this.maybeAutosave(now);
    this.notify();
  }

  /** Non-production systems, run once per pump. */
  private postStep(): void {
    this.ensureComputed();
    let changed = runAutomation(this.state, this.content, this.computed, this.q);
    if (changed) this.recomputeNow();

    const ev = rollEvents(this.state, this.content, this.computed, this.q);
    if (ev.notes.length) this.emit(ev.notes);
    changed = changed || ev.changed;

    const pr = checkProgression(this.state, this.content, this.computed, this.q);
    if (pr.notes.length) this.emit(pr.notes);
    changed = changed || pr.changed;

    if (changed) this.recomputeNow();
  }

  private maybeAutosave(now: number): void {
    const sec = Math.max(5, this.state.settings.autosaveSec || 20);
    if (now - this.lastAutosave >= sec * 1000) {
      this.save();
      this.lastAutosave = now;
    }
  }

  // ---------- offline ----------
  applyOffline(elapsedMs: number): void {
    const track = this.content.resources.filter((r) => this.computed.unlocked.has(r.id)).map((r) => r.id);
    const report = simulateOffline(this.state, this.content, elapsedMs, track);
    this.recomputeNow();
    // Run progression once so unlocks/achievements from offline register.
    checkProgression(this.state, this.content, this.computed, this.q);
    this.recomputeNow();
    if (report.gains.length > 0 || report.simulatedMs > 60_000) {
      this.pendingOffline = report;
      if (report.gains.length > 0) incStat(this.state, 'offlineReturns', 1);
    }
  }

  // ---------- derived helpers ----------
  rate(id: string): Decimal {
    return this.computed.rates[id] ?? ZERO;
  }
  clickValue(): Decimal {
    this.ensureComputed();
    return this.computed.mods.mult('click.power').mul(this.computed.globalMult);
  }

  // ---------- actions ----------
  private after(changed: boolean): void {
    if (changed) {
      this.recomputeNow();
      const pr = checkProgression(this.state, this.content, this.computed, this.q);
      if (pr.notes.length) this.emit(pr.notes);
      if (pr.changed) this.recomputeNow();
      this.notify();
    }
  }

  writeCode(): void {
    const v = this.clickValue();
    addRes(this.state, 'loc', v);
    addRes(this.state, 'xp', v.mul(this.computed.mods.mult('click.xp').mul(0.1)));
    incStat(this.state, 'clicks', 1);
    this.after(true);
  }

  buyProducer(id: string, amount: BuyAmount): number {
    this.ensureComputed();
    const k = doBuyProducer(this.state, this.content, this.computed, this.q, id, amount);
    this.after(k > 0);
    return k;
  }
  buyGenerator(id: string, amount: BuyAmount): number {
    this.ensureComputed();
    const k = doBuyGenerator(this.state, this.content, this.computed, this.q, id, amount);
    this.after(k > 0);
    return k;
  }
  buyUpgrade(id: string): boolean {
    this.ensureComputed();
    const ok = doBuyUpgrade(this.state, this.content, this.computed, this.q, id);
    this.after(ok);
    return ok;
  }
  startResearch(id: string): boolean {
    this.ensureComputed();
    const ok = doStartResearch(this.state, this.content, this.computed, this.q, id);
    this.after(ok);
    return ok;
  }
  buySkill(id: string): boolean {
    this.ensureComputed();
    const ok = doBuySkill(this.state, this.content, this.computed, this.q, id);
    this.after(ok);
    return ok;
  }
  respec(treeId?: string): void {
    doRespec(this.state, this.content, treeId);
    this.after(true);
  }
  setProcessAuto(id: string, auto: boolean): void {
    const p = this.state.processes[id] ?? { auto: false, allocation: 1 };
    p.auto = auto;
    this.state.processes[id] = p;
    this.after(true);
  }
  setProcessAllocation(id: string, allocation: number): void {
    const p = this.state.processes[id] ?? { auto: false, allocation: 1 };
    p.allocation = Math.max(0, Math.min(1, allocation));
    this.state.processes[id] = p;
    this.after(true);
  }
  /** Manual single-batch run of a process (pre-automation). */
  runProcessManual(id: string): boolean {
    this.ensureComputed();
    const def = this.content.processById.get(id);
    const io = this.computed.processIO[id];
    if (!def || !io) return false;
    let batch: Decimal;
    if (io.tapSource) {
      // a manual "ship" burst: a few seconds' worth of the tap
      const burstSeconds = def.manualBatch ? evalNum(def.manualBatch, this.q) : D(3);
      batch = io.cap.mul(this.computed.gross[io.tapSource] ?? ZERO).mul(burstSeconds);
    } else {
      batch = def.manualBatch ? evalNum(def.manualBatch, this.q) : io.cap;
    }
    const quality = def.scaleByQuality ? this.computed.quality : D(1);
    const units = runProcess(this.state, id, io, quality, batch);
    this.after(units.gt(0));
    return units.gt(0);
  }

  canPrestige(layerId: string): boolean {
    const def = this.content.prestigeById.get(layerId);
    if (!def) return false;
    if (def.unlock && !def.unlock(this.q)) return false;
    return def.canPrestige(this.q);
  }
  prestigeGain(layerId: string): Decimal {
    const def = this.content.prestigeById.get(layerId);
    return def ? def.gainFormula(this.q) : ZERO;
  }
  performPrestige(layerId: string): Decimal | null {
    this.ensureComputed();
    const gain = doPrestige(this.state, this.content, this.q, layerId);
    if (gain !== null) {
      this.recomputeNow();
      this.emit([
        {
          level: 'success',
          kind: 'milestone',
          title: this.content.prestigeById.get(layerId)?.actionLabel ?? 'Prestige',
          msg: `Gained ${gain.toString()}.`,
        },
      ]);
      this.notify();
    }
    return gain;
  }

  /** Choose an architecture paradigm after a migration (one-time until next migrate). */
  chooseArchitecture(flag: string): void {
    const archFlags = ['arch.monolith', 'arch.microservices', 'arch.serverless', 'arch.eventdriven'];
    if (!archFlags.includes(flag)) return;
    if ((this.state.prestige['migrate']?.count ?? 0) < 1) return;
    if (archFlags.some((f) => this.state.flags[f])) return; // already chosen
    this.state.flags[flag] = true;
    this.after(true);
  }
  hasArchitecture(): boolean {
    return ['arch.monolith', 'arch.microservices', 'arch.serverless', 'arch.eventdriven'].some((f) => this.state.flags[f]);
  }

  resolveEvent(choiceId: string): void {
    const active = this.state.events.active;
    if (!active) return;
    const note = applyEventChoice(this.state, this.content, this.q, active.id, choiceId);
    if (note) this.emit([note]);
    this.after(true);
  }

  acceptContract(id: string): void {
    const def = this.content.contractById.get(id);
    if (!def) return;
    if (this.state.contracts.completed[id] && !def.repeatable) return;
    this.state.contracts.active[id] = true;
    this.after(true);
  }

  enterChallenge(id: string): void {
    const def = this.content.challengeById.get(id);
    if (!def) return;
    this.state.challenge.active = id;
    if (def.resetOnEnter) applyReset(this.state, this.content, def.resetOnEnter);
    incStat(this.state, 'challengesEntered', 1);
    pushLog(this.state, { level: 'info', channel: 'benchmark', msg: `Entered benchmark: ${def.name}` });
    this.after(true);
  }
  exitChallenge(): void {
    const id = this.state.challenge.active;
    if (!id) return;
    const def = this.content.challengeById.get(id);
    if (def) {
      if (def.goal(this.q)) {
        this.state.challenge.completions[id] = (this.state.challenge.completions[id] ?? 0) + 1;
        if (def.grantsFlags) for (const f of def.grantsFlags) this.state.flags[f] = true;
        this.emit([{ level: 'success', kind: 'milestone', title: `Benchmark passed: ${def.name}`, msg: def.rewardText.join(' · ') }]);
        pushLog(this.state, { level: 'success', channel: 'benchmark', msg: `Passed benchmark: ${def.name}` });
      }
      if (def.resetOnEnter) applyReset(this.state, this.content, def.resetOnEnter);
    }
    this.state.challenge.active = null;
    this.after(true);
  }

  toggleAutomation(id: string, enabled: boolean): void {
    const a = this.state.automation[id] ?? { enabled: false, config: {} };
    a.enabled = enabled;
    this.state.automation[id] = a;
    this.after(true);
  }
  setAutomationConfig(id: string, key: string, value: number | boolean | string): void {
    const a = this.state.automation[id] ?? { enabled: false, config: {} };
    a.config[key] = value;
    this.state.automation[id] = a;
    this.after(true);
  }

  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
    this.state.settings[key] = value;
    this.after(true);
  }

  // ---------- persistence ----------
  save(): boolean {
    this.state.meta.lastSaved = Date.now();
    return saveToLocal(this.state);
  }
  export(): string {
    return doExport(this.state);
  }
  loadState(state: GameState): void {
    this.stop();
    this.state = state;
    this.q = makeQuery(this.state, () => this.computed); // rebind to new state
    this.recomputeNow();
    this.start();
    this.notify();
  }
  hardReset(): void {
    this.stop();
    this.state = createInitialState();
    this.q = makeQuery(this.state, () => this.computed);
    this.recomputeNow();
    this.start();
    this.notify();
  }

  // ---------- read helpers for UI ----------
  res(id: string): Decimal {
    return getRes(this.state, id);
  }
  lifetimeGt0(id: string): boolean {
    return (this.state.lifetime[id] ?? ZERO).gt(0);
  }
}
