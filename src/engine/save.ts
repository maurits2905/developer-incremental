import { Decimal, D } from './decimal';
import {
  type GameState,
  type Settings,
  SAVE_VERSION,
  SAVE_KEY,
  BACKUP_KEY,
  createInitialState,
  defaultSettings,
} from './state';

const EXPORT_PREFIX = 'CORELOOP';

type Json = Record<string, unknown>;

function decMapToStr(m: Record<string, Decimal>): Record<string, string> {
  const o: Record<string, string> = {};
  for (const k in m) o[k] = m[k]!.toString();
  return o;
}
/** Parse a serialized Decimal, returning 0 for NaN / invalid input. */
function safeDec(v: unknown): Decimal {
  try {
    const d = D((v as string | number) ?? 0);
    if (Number.isNaN(d.mag) || Number.isNaN(d.sign) || Number.isNaN(d.layer)) return D(0);
    return d;
  } catch {
    return D(0);
  }
}

function strToDecMap(o: unknown): Record<string, Decimal> {
  const m: Record<string, Decimal> = {};
  if (o && typeof o === 'object') {
    for (const k in o as Json) m[k] = safeDec((o as Record<string, string>)[k]);
  }
  return m;
}

/** Serialize runtime state into a JSON-safe plain object. */
export function serialize(state: GameState): Json {
  return {
    v: state.version,
    meta: state.meta,
    resources: decMapToStr(state.resources),
    lifetime: decMapToStr(state.lifetime),
    generators: state.generators,
    producers: Object.fromEntries(
      Object.entries(state.producers).map(([k, v]) => [k, { amount: v.amount.toString(), purchased: v.purchased }]),
    ),
    processes: state.processes,
    upgrades: state.upgrades,
    research: state.research,
    skills: state.skills,
    skillPointsSpent: state.skillPointsSpent,
    grade: state.grade,
    prestige: state.prestige,
    meta_currencies: decMapToStr(state.meta_currencies),
    flags: state.flags,
    unlocked: state.unlocked,
    achievements: state.achievements,
    contracts: state.contracts,
    challenge: state.challenge,
    automation: state.automation,
    events: state.events,
    stats: state.stats,
    // keep only the tail of the log to bound save size
    log: state.log.slice(-80),
    settings: state.settings,
  };
}

/** Migrations keyed by the version they upgrade *from*. */
const migrations: Record<number, (s: Json) => Json> = {
  // 0: (s) => { ...; s.v = 1; return s; }
};

function migrate(raw: Json): Json {
  let s = raw;
  let v = typeof s.v === 'number' ? s.v : 0;
  while (v < SAVE_VERSION && migrations[v]) {
    s = migrations[v]!(s);
    v = typeof s.v === 'number' ? s.v : v + 1;
  }
  s.v = SAVE_VERSION;
  return s;
}

/** Reconstruct runtime state from a plain object (after migration). */
export function deserialize(raw: Json): GameState {
  const data = migrate(raw);
  const base = createInitialState();
  const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : d);
  const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});

  const metaIn = obj(data.meta);
  const state: GameState = {
    version: SAVE_VERSION,
    meta: {
      createdAt: num(metaIn.createdAt, base.meta.createdAt),
      lastSaved: num(metaIn.lastSaved, Date.now()),
      lastTick: num(metaIn.lastTick, Date.now()),
      playtimeMs: num(metaIn.playtimeMs, 0),
      runStartedPlaytimeMs: num(metaIn.runStartedPlaytimeMs, 0),
      seed: num(metaIn.seed, (Math.random() * 2 ** 31) | 0),
    },
    resources: strToDecMap(data.resources),
    lifetime: strToDecMap(data.lifetime),
    generators: (obj(data.generators) as Record<string, number>) ?? {},
    producers: Object.fromEntries(
      Object.entries(obj(data.producers)).map(([k, v]) => {
        const vv = obj(v);
        return [k, { amount: safeDec(vv.amount), purchased: num(vv.purchased, 0) }];
      }),
    ),
    processes: (obj(data.processes) as GameState['processes']) ?? {},
    upgrades: (obj(data.upgrades) as Record<string, number>) ?? {},
    research: {
      completed: obj(obj(data.research).completed) as Record<string, true>,
      active: (obj(data.research).active as GameState['research']['active']) ?? null,
      queue: Array.isArray(obj(data.research).queue) ? (obj(data.research).queue as string[]) : [],
    },
    skills: (obj(data.skills) as Record<string, number>) ?? {},
    skillPointsSpent: num(data.skillPointsSpent, 0),
    grade: num(data.grade, 0),
    prestige: (obj(data.prestige) as GameState['prestige']) ?? {},
    meta_currencies: strToDecMap(data.meta_currencies),
    flags: (obj(data.flags) as Record<string, boolean>) ?? {},
    unlocked: (obj(data.unlocked) as Record<string, boolean>) ?? {},
    achievements: (obj(data.achievements) as Record<string, number>) ?? {},
    contracts: {
      completed: obj(obj(data.contracts).completed) as Record<string, number>,
      active: obj(obj(data.contracts).active) as Record<string, true>,
    },
    challenge: {
      active: (obj(data.challenge).active as string | null) ?? null,
      completions: obj(obj(data.challenge).completions) as Record<string, number>,
    },
    automation: (obj(data.automation) as GameState['automation']) ?? {},
    events: {
      active: (obj(data.events).active as GameState['events']['active']) ?? null,
      history: obj(obj(data.events).history) as Record<string, number>,
      temp: Array.isArray(obj(data.events).temp) ? (obj(data.events).temp as GameState['events']['temp']) : [],
      nextCheckMs: num(obj(data.events).nextCheckMs, 45_000),
    },
    stats: (obj(data.stats) as Record<string, number>) ?? {},
    log: Array.isArray(data.log) ? (data.log as GameState['log']) : [],
    settings: mergeSettings(data.settings),
  };
  return state;
}

export function mergeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (raw && typeof raw === 'object') {
    return { ...d, ...(raw as Partial<Settings>) };
  }
  return d;
}

// --- integrity + encoding ---

function checksum(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) & 0xffffffff;
  return (h >>> 0).toString(16);
}

function toBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  if (typeof btoa !== 'undefined') return btoa(bin);
  return Buffer.from(s, 'utf-8').toString('base64');
}
function fromBase64(s: string): string {
  if (typeof atob !== 'undefined') {
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(s, 'base64').toString('utf-8');
}

/** Produce a portable export string (prefixed, checksummed, base64). */
export function exportSave(state: GameState): string {
  const json = JSON.stringify(serialize(state));
  const b64 = toBase64(json);
  return `${EXPORT_PREFIX}:${SAVE_VERSION}:${checksum(json)}:${b64}`;
}

export class SaveError extends Error {}

/** Parse an export string (tolerant of raw JSON / raw base64). */
export function importSave(text: string): GameState {
  const trimmed = text.trim();
  try {
    if (trimmed.startsWith(`${EXPORT_PREFIX}:`)) {
      const parts = trimmed.split(':');
      const b64 = parts.slice(3).join(':');
      const sum = parts[2];
      const json = fromBase64(b64);
      if (sum && checksum(json) !== sum) throw new SaveError('Checksum mismatch — save may be corrupted.');
      return deserialize(JSON.parse(json));
    }
    if (trimmed.startsWith('{')) {
      return deserialize(JSON.parse(trimmed));
    }
    // assume bare base64
    return deserialize(JSON.parse(fromBase64(trimmed)));
  } catch (e) {
    if (e instanceof SaveError) throw e;
    throw new SaveError(`Could not import save: ${(e as Error).message}`);
  }
}

// --- localStorage persistence ---

function safeSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveToLocal(state: GameState): boolean {
  const json = JSON.stringify(serialize(state));
  // rotate current -> backup before overwriting
  const prev = safeGet(SAVE_KEY);
  if (prev) safeSet(BACKUP_KEY, prev);
  return safeSet(SAVE_KEY, json);
}

export interface LoadResult {
  state: GameState;
  source: 'save' | 'backup' | 'new';
  warning?: string;
}

export function loadFromLocal(): LoadResult {
  const raw = safeGet(SAVE_KEY);
  if (raw) {
    try {
      return { state: deserialize(JSON.parse(raw)), source: 'save' };
    } catch (e) {
      // try backup
      const backup = safeGet(BACKUP_KEY);
      if (backup) {
        try {
          return {
            state: deserialize(JSON.parse(backup)),
            source: 'backup',
            warning: `Primary save was corrupted (${(e as Error).message}); recovered from backup.`,
          };
        } catch {
          /* fall through */
        }
      }
      return {
        state: createInitialState(),
        source: 'new',
        warning: `Save was corrupted and no backup could be recovered. Started fresh.`,
      };
    }
  }
  return { state: createInitialState(), source: 'new' };
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(BACKUP_KEY);
  } catch {
    /* ignore */
  }
}
