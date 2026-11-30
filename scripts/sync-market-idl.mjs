import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const built = path.join(root, 'programs/bb-market/target/idl/bb_market.json');
const checked = path.join(root, 'packages/shared/src/bb-market-idl.json');
const idl = JSON.parse(fs.readFileSync(built, 'utf8'));
if (idl.address !== '6bfuqxsYX7Vgg3TAc91PE5TDcAEvnes3kviQiGryqBB6') throw new Error('Built marketplace IDL has an unexpected program ID');
const content = JSON.stringify(idl, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (fs.readFileSync(checked, 'utf8') !== content) throw new Error('Checked-in marketplace IDL differs from anchor build; run node scripts/sync-market-idl.mjs');
} else fs.writeFileSync(checked, content);
console.log('Marketplace IDL matches the built program');
