import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";

export interface BotPolicy { steal: number; chase: number; fight: number; sprint: number; navigation?: boolean }
export const baseline: BotPolicy = { steal: 0.3, chase: 0.3, fight: 0.7, sprint: 30 };
const file = join(process.env.DATA_DIR ?? "data", "bot-policy.json");
let champion = { ...baseline };
try { if (existsSync(file)) champion = { ...baseline, ...JSON.parse(readFileSync(file, "utf8")) }; } catch { /* dùng chiến thuật gốc nếu tệp hỏng */ }
const policies = new WeakMap<object, BotPolicy[]>();
export function setTrainingPolicies(match: object, values: BotPolicy[]) { policies.set(match, values); }
export function botPolicy(match: object, team: number) { return policies.get(match)?.[team] ?? champion; }
export function currentPolicy() { return { ...champion }; }
export function promote(policy: BotPolicy) {
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify(policy));
  renameSync(file + ".tmp", file);
  champion = { ...policy };
}
