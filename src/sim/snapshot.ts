/* Generate a mid-game save snapshot for UI screenshots: `tsx src/sim/snapshot.ts [sec] [outfile]` */
import { writeFileSync } from 'node:fs';
import { runSim, ACTIVE } from './engine';
import { serialize } from '@/engine/save';

const sec = Number(process.argv[2] ?? 1400);
const out = process.argv[3] ?? '/tmp/coreloop-snapshot.json';

const r = runSim(sec, { ...ACTIVE, autoPrestige: sec > 1300 });
const json = JSON.stringify(serialize(r.final));
writeFileSync(out, json);
console.log(`snapshot written to ${out} (${json.length} bytes) · era ${r.checkpoints.at(-1)?.era} · releases ${r.prestiges}`);
