/* Run a headless balance simulation: `npm run sim [durationSec]` */
import { runSim, ACTIVE } from './engine';

const durationSec = Number(process.argv[2] ?? 7200);

console.log(`\n=== Coreloop balance simulation — active optimizer, ${durationSec}s ===\n`);
const r = runSim(durationSec, ACTIVE);

console.log('Milestones:');
for (const e of r.events.slice(0, 80)) {
  console.log(`  ${String(e.t).padStart(6)}s  ${e.msg}`);
}

console.log('\nCheckpoints:');
console.log(
  '  time     era grade   LoC        commits    CC         RP        debt   REP    LoC/s      CC/s',
);
for (const c of r.checkpoints) {
  console.log(
    `  ${c.label.padEnd(7)} ${String(c.era).padStart(3)} ${String(c.grade).padStart(5)}   ` +
      `${c.loc.padEnd(10)} ${c.commits.padEnd(10)} ${c.cc.padEnd(10)} ${c.rp.padEnd(9)} ${c.debt.padStart(5)} ${c.rep.padStart(5)}  ` +
      `${c.locRate.padEnd(10)} ${c.ccRate}`,
  );
}

console.log('\nSummary:');
console.log(`  First commit:    ${r.firstCommitSec === null ? 'never' : r.firstCommitSec + 's'}`);
console.log(`  First CC:        ${r.firstCcSec === null ? 'never' : r.firstCcSec + 's'}`);
console.log(`  First release:   ${r.firstReleaseSec === null ? 'never' : r.firstReleaseSec + 's'}`);
console.log(`  Total releases:  ${r.prestiges}`);
console.log(`  Final era:       ${r.checkpoints.at(-1)?.era ?? '?'}`);
console.log(`  NaN detected:    ${r.nanDetected ? 'YES — BUG' : 'no'}`);
console.log('');
