import { Decimal, D, ZERO } from './decimal';
import type { Notation } from './format';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'coreloop.save.v1';
export const BACKUP_KEY = 'coreloop.backup.v1';
export const SETTINGS_KEY = 'coreloop.settings.v1';

/** A serializable modifier contribution (used for temporary/event effects). */
export interface StaticContribution {
  target: string;
  op: 'add' | 'mult' | 'pow' | 'base';
  value: string; // Decimal serialized
}

export interface TempEffect {
  id: string;
  label: string;
  contribs: StaticContribution[];
  expiresAt: number; // playtime ms
  startedAt: number; // playtime ms
}

export interface LogEntry {
  t: number; // wall-clock timestamp
  level: 'info' | 'warn' | 'error' | 'success' | 'debug';
  channel: string;
  msg: string;
}

export interface Settings {
  theme: 'dark' | 'light' | 'midnight' | 'contrast';
  notation: Notation;
  precision: number;
  autosaveSec: number;
  offlineProgress: boolean;
  offlineCapHours: number;
  reducedMotion: boolean;
  confirmPrestige: boolean;
  compactMode: boolean;
  showcaseTips: boolean;
  defaultBuyAmount: '1' | '10' | '100' | 'max';
  tickHz: number;
}

export function defaultSettings(): Settings {
  return {
    theme: 'dark',
    notation: 'scientific',
    precision: 2,
    autosaveSec: 20,
    offlineProgress: true,
    offlineCapHours: 24,
    reducedMotion: false,
    confirmPrestige: true,
    compactMode: false,
    showcaseTips: true,
    defaultBuyAmount: '1',
    tickHz: 20,
  };
}

export interface ResearchState {
  completed: Record<string, true>;
  active: { id: string; remainingMs: number } | null;
  queue: string[];
}

export interface PrestigeStat {
  count: number;
  best: string; // best single gain, Decimal serialized
  lastAt: number; // playtime ms when last performed
}

export interface GameState {
  version: number;
  meta: {
    createdAt: number;
    lastSaved: number;
    lastTick: number; // wall-clock ms of last processed tick
    playtimeMs: number;
    runStartedPlaytimeMs: number; // playtime at start of current layer-1 run
    seed: number;
  };
  resources: Record<string, Decimal>;
  lifetime: Record<string, Decimal>;
  generators: Record<string, number>;
  /** Coupled producer tower: id -> { amount (live, fractional), purchased }. */
  producers: Record<string, { amount: Decimal; purchased: number }>;
  /** Pipeline processes: id -> { auto, allocation 0..1 }. */
  processes: Record<string, { auto: boolean; allocation: number }>;
  upgrades: Record<string, number>;
  research: ResearchState;
  skills: Record<string, number>;
  skillPointsSpent: number;
  grade: number; // engineering grade (derived level, cached)
  prestige: Record<string, PrestigeStat>;
  meta_currencies: Record<string, Decimal>;
  flags: Record<string, boolean>;
  unlocked: Record<string, boolean>;
  achievements: Record<string, number>;
  contracts: {
    completed: Record<string, number>;
    active: Record<string, true>;
  };
  challenge: {
    active: string | null;
    completions: Record<string, number>;
  };
  automation: Record<string, { enabled: boolean; config: Record<string, number | boolean | string> }>;
  events: {
    active: { id: string; startedPlaytimeMs: number } | null;
    history: Record<string, number>; // id -> last fired (playtime ms)
    temp: TempEffect[];
    nextCheckMs: number; // playtime ms of next event roll
  };
  stats: Record<string, number>;
  log: LogEntry[];
  settings: Settings;
}

export function createInitialState(now = Date.now(), seed = (Math.random() * 2 ** 31) | 0): GameState {
  return {
    version: SAVE_VERSION,
    meta: {
      createdAt: now,
      lastSaved: now,
      lastTick: now,
      playtimeMs: 0,
      runStartedPlaytimeMs: 0,
      seed,
    },
    resources: {},
    lifetime: {},
    generators: {},
    producers: {},
    processes: {},
    upgrades: {},
    research: { completed: {}, active: null, queue: [] },
    skills: {},
    skillPointsSpent: 0,
    grade: 0,
    prestige: {},
    meta_currencies: {},
    flags: {},
    unlocked: {},
    achievements: {},
    contracts: { completed: {}, active: {} },
    challenge: { active: null, completions: {} },
    automation: {},
    events: { active: null, history: {}, temp: [], nextCheckMs: 45_000 },
    stats: {},
    log: [],
    settings: defaultSettings(),
  };
}

// --- small state helpers used across systems ---

export function getRes(s: GameState, id: string): Decimal {
  return s.resources[id] ?? ZERO;
}
export function getLifetime(s: GameState, id: string): Decimal {
  return s.lifetime[id] ?? ZERO;
}
export function getMeta(s: GameState, id: string): Decimal {
  return s.meta_currencies[id] ?? ZERO;
}
export function addRes(s: GameState, id: string, amount: Decimal): void {
  const cur = s.resources[id] ?? ZERO;
  const next = cur.add(amount);
  s.resources[id] = next;
  if (amount.gt(0)) {
    s.lifetime[id] = (s.lifetime[id] ?? ZERO).add(amount);
  }
}
export function setRes(s: GameState, id: string, amount: Decimal): void {
  s.resources[id] = amount;
}
export function spendRes(s: GameState, id: string, amount: Decimal): boolean {
  const cur = s.resources[id] ?? ZERO;
  if (cur.lt(amount)) return false;
  s.resources[id] = cur.sub(amount);
  return true;
}

export function pushLog(s: GameState, entry: Omit<LogEntry, 't'>): void {
  s.log.push({ t: Date.now(), ...entry });
  if (s.log.length > 400) s.log.splice(0, s.log.length - 400);
}

export function incStat(s: GameState, key: string, by = 1): void {
  s.stats[key] = (s.stats[key] ?? 0) + by;
}

export function stat(s: GameState, key: string): number {
  return s.stats[key] ?? 0;
}

/** Available skill points = earned - spent. Earned derived from grade + sources. */
export function skillPointsEarned(s: GameState): number {
  // grade grants SP; achievements and contracts add to stats.spBonus.
  return s.grade + (s.stats['spBonus'] ?? 0);
}
export function skillPointsAvailable(s: GameState): number {
  return skillPointsEarned(s) - s.skillPointsSpent;
}

export { D };
