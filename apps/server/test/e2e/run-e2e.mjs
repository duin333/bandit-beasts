import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import { join, resolve } from "node:path";

const E2E_DIR = import.meta.dirname;
const SERVER_DIR = resolve(E2E_DIR, "../..");

const TIER_FILES = {
  1: ["tier1-maps-b1.test.ts", "tier1-b2-b4.test.ts"],
  2: ["tier2-maps-b1.test.ts", "tier2-b2-b4.test.ts"],
  3: ["tier3-pairwise.test.ts"],
  4: ["tier4-scenarios.test.ts"],
};

const FILE_TIMEOUT_MS = Number(process.env.E2E_FILE_TIMEOUT_MS) || 180_000;

function parseArgs(argv) {
  let tier = "all";
  let feature = null;
  let strict = false;
  let selfTest = false;
  let listOnly = false;

  for (const arg of argv) {
    if (arg === "--strict") {
      strict = true;
    } else if (arg === "--self-test") {
      selfTest = true;
    } else if (arg === "--list") {
      listOnly = true;
    } else if (arg.startsWith("--tier=")) {
      const val = arg.slice("--tier=".length).trim().toLowerCase();
      if (!["1", "2", "3", "4", "all"].includes(val)) {
        throw new Error(`Invalid --tier value "${val}". Expected 1, 2, 3, 4, or all.`);
      }
      tier = val === "all" ? "all" : Number(val);
    } else if (arg.startsWith("--feature=")) {
      const raw = arg.slice("--feature=".length).trim();
      const m = raw.match(/^(?:F)?0*(\d+)$/i);
      if (!m) {
        throw new Error(`Invalid --feature value "${raw}". Expected 1..18 or F01..F18.`);
      }
      const num = Number(m[1]);
      if (num < 1 || num > 18) {
        throw new Error(`Feature id out of range (1..18): ${num}`);
      }
      feature = num;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        [
          "Usage: node --import tsx apps/server/test/e2e/run-e2e.mjs [options]",
          "  --tier=<1|2|3|4|all>   Select E2E tier(s) to run (default: all)",
          "  --feature=<1..18|F06>  Filter test cases to a single feature ID",
          "  --strict               Enforce coverage thresholds (T1>=5/feat, T2>=5/feat, T3>=18, T4>=9)",
          "  --self-test            Run harness.self.test.ts only",
          "  --list                 List selected test files without executing",
        ].join("\n"),
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  return { tier, feature, strict, selfTest, listOnly };
}

function killProcessTree(pid) {
  return new Promise((res) => {
    if (!pid) {
      res();
      return;
    }
    if (process.platform === "win32") {
      const killer = spawn("taskkill", ["/pid", String(pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
      killer.on("exit", () => res());
      killer.on("error", () => res());
    } else {
      try {
        process.kill(-pid, "SIGKILL");
      } catch {
        try {
          process.kill(pid, "SIGKILL");
        } catch {
          /* ignore */
        }
      }
      res();
    }
  });
}

function runTestFile(fileName, { reportFile, tier, feature, selfTest }) {
  const fullPath = join(E2E_DIR, fileName);
  return new Promise((resolveRun) => {
    const env = {
      ...process.env,
      NODE_NO_WARNINGS: process.env.NODE_NO_WARNINGS ?? "1",
      E2E_REPORT_FILE: reportFile,
    };
    if (!selfTest && tier !== "all") env.E2E_TIER = String(tier);
    else delete env.E2E_TIER;

    if (!selfTest && feature !== null) env.E2E_FEATURE = String(feature);
    else delete env.E2E_FEATURE;

    const child = spawn(process.execPath, ["--import", "tsx", fullPath], {
      cwd: SERVER_DIR,
      env,
      stdio: "inherit",
      detached: process.platform !== "win32",
      windowsHide: true,
    });

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      console.error(`\n[TIMEOUT] ${fileName} exceeded ${FILE_TIMEOUT_MS / 1000}s — killing process tree.`);
      void killProcessTree(child.pid);
    }, FILE_TIMEOUT_MS);

    child.on("error", (err) => {
      clearTimeout(timer);
      resolveRun({ code: 1, timedOut, spawnError: err.message });
    });

    child.on("exit", (code) => {
      clearTimeout(timer);
      resolveRun({ code: timedOut ? 124 : (code ?? 1), timedOut, spawnError: null });
    });
  });
}

function pad(str, len) {
  return String(str).padEnd(len, " ");
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`[ERROR] ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  const selectedTiers = opts.selfTest
    ? []
    : opts.tier === "all"
      ? [1, 2, 3, 4]
      : [opts.tier];

  const targetFiles = opts.selfTest
    ? ["harness.self.test.ts"]
    : [...new Set(selectedTiers.flatMap((t) => TIER_FILES[t]))];

  if (opts.listOnly) {
    console.log(
      `E2E selection (selfTest=${opts.selfTest}, tier=${opts.tier}, feature=${opts.feature ?? "all"}):`,
    );
    for (const f of targetFiles) {
      const exists = existsSync(join(E2E_DIR, f));
      console.log(`  ${exists ? "[EXISTS]" : "[MISSING]"} apps/server/test/e2e/${f}`);
    }
    process.exit(0);
  }

  const reportDir = mkdtempSync(join(os.tmpdir(), "bb-e2e-report-"));
  const allResults = [];
  const fileErrors = [];
  const seenIds = new Set();

  try {
    for (let i = 0; i < targetFiles.length; i++) {
      const fileName = targetFiles[i];
      const fullPath = join(E2E_DIR, fileName);

      if (!existsSync(fullPath)) {
        const msg = `Expected E2E test file does not exist: apps/server/test/e2e/${fileName}`;
        console.error(`[MISSING] ${msg}`);
        fileErrors.push({ file: fileName, error: msg });
        continue;
      }

      console.log(`\n>>> Running apps/server/test/e2e/${fileName} ...`);
      const reportFile = join(reportDir, `report-${i}-${fileName.replace(/[^\w.-]/g, "_")}.json`);
      const res = await runTestFile(fileName, {
        reportFile,
        tier: opts.tier,
        feature: opts.feature,
        selfTest: opts.selfTest,
      });

      let fileResults = [];
      let reportLoaded = false;
      if (existsSync(reportFile)) {
        try {
          const parsed = JSON.parse(readFileSync(reportFile, "utf8"));
          if (Array.isArray(parsed?.results)) {
            fileResults = parsed.results;
            reportLoaded = true;
          }
        } catch (err) {
          fileErrors.push({
            file: fileName,
            error: `Failed to parse report JSON: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      }

      for (const r of fileResults) {
        if (!seenIds.has(r.id)) {
          seenIds.add(r.id);
          allResults.push(r);
        } else {
          fileErrors.push({ file: fileName, error: `Duplicate case ID across files: ${r.id}` });
        }
      }

      const fileFailedCount = fileResults.filter((r) => r.status === "fail").length;
      if (res.timedOut) {
        fileErrors.push({ file: fileName, error: `Timed out after ${FILE_TIMEOUT_MS}ms` });
      } else if (res.spawnError) {
        fileErrors.push({ file: fileName, error: `Spawn error: ${res.spawnError}` });
      } else if (!reportLoaded) {
        fileErrors.push({
          file: fileName,
          error: `Process exited (code=${res.code}) without producing E2E_REPORT_FILE`,
        });
      } else if (res.code !== 0 && fileFailedCount === 0) {
        fileErrors.push({
          file: fileName,
          error: `Process exited with non-zero code ${res.code} despite 0 failed cases in report`,
        });
      }
    }
  } finally {
    try {
      rmSync(reportDir, { recursive: true, force: true });
    } catch {
      /* ignore cleanup race */
    }
  }

  // Aggregate Tier stats (1..4) and Feature stats (1..18)
  const tierStats = {
    1: { pass: 0, fail: 0, total: 0 },
    2: { pass: 0, fail: 0, total: 0 },
    3: { pass: 0, fail: 0, total: 0 },
    4: { pass: 0, fail: 0, total: 0 },
  };

  const featStats = {};
  for (let f = 1; f <= 18; f++) {
    featStats[f] = {
      1: { pass: 0, total: 0 },
      2: { pass: 0, total: 0 },
      3: { pass: 0, total: 0 },
      4: { pass: 0, total: 0 },
    };
  }

  const failures = [];
  let totalPassed = 0;
  let totalFailed = 0;

  for (const r of allResults) {
    const isPass = r.status === "pass";
    if (isPass) totalPassed++;
    else {
      totalFailed++;
      failures.push({ id: r.id, error: r.error ?? "Unknown failure" });
    }

    if (tierStats[r.tier]) {
      tierStats[r.tier].total++;
      if (isPass) tierStats[r.tier].pass++;
      else tierStats[r.tier].fail++;
    }

    if (Array.isArray(r.featureIds)) {
      for (const fid of r.featureIds) {
        if (featStats[fid]?.[r.tier]) {
          featStats[fid][r.tier].total++;
          if (isPass) featStats[fid][r.tier].pass++;
        }
      }
    }
  }

  console.log("\n=== E2E Per-Tier Summary ===");
  for (const t of [1, 2, 3, 4]) {
    const s = tierStats[t];
    console.log(`  Tier ${t}: ${s.pass}/${s.total} passed (${s.fail} failed)`);
  }

  if (!opts.selfTest) {
    console.log("\n=== E2E Per-Feature Summary (#1..#18) ===");
    console.log("  Feat | T1      | T2      | T3      | T4");
    console.log("  -----+---------+---------+---------+--------");
    for (let f = 1; f <= 18; f++) {
      const fs = featStats[f];
      const cell = (t) => pad(`${fs[t].pass}/${fs[t].total}`, 7);
      const label = `#${String(f).padStart(2, "0")}`;
      console.log(`  ${pad(label, 4)} | ${cell(1)} | ${cell(2)} | ${cell(3)} | ${cell(4)}`);
    }
  }

  if (failures.length > 0 || fileErrors.length > 0) {
    console.log("\n=== Top Failures ===");
    for (const fe of fileErrors.slice(0, 20)) {
      console.log(`  [FILE ERROR] ${fe.file}: ${fe.error}`);
    }
    for (const f of failures.slice(0, 20)) {
      const oneLine = String(f.error).split(/\r?\n/)[0];
      console.log(`  [FAIL] ${f.id}: ${oneLine}`);
    }
    if (failures.length > 20) {
      console.log(`  ... and ${failures.length - 20} more failed case(s).`);
    }
  }

  const strictErrors = [];
  if (opts.strict && !opts.selfTest) {
    if (opts.feature !== null) {
      strictErrors.push("--strict cannot verify full suite thresholds while --feature filter is active.");
    } else {
      if (selectedTiers.includes(1)) {
        for (let f = 1; f <= 18; f++) {
          if (featStats[f][1].total < 5) {
            strictErrors.push(`Feature #${f} Tier 1 coverage ${featStats[f][1].total} < 5`);
          }
        }
      }
      if (selectedTiers.includes(2)) {
        for (let f = 1; f <= 18; f++) {
          if (featStats[f][2].total < 5) {
            strictErrors.push(`Feature #${f} Tier 2 coverage ${featStats[f][2].total} < 5`);
          }
        }
      }
      if (selectedTiers.includes(3) && tierStats[3].total < 18) {
        strictErrors.push(`Tier 3 coverage ${tierStats[3].total} < 18`);
      }
      if (selectedTiers.includes(4) && tierStats[4].total < 9) {
        strictErrors.push(`Tier 4 coverage ${tierStats[4].total} < 9`);
      }
    }

    if (strictErrors.length > 0) {
      console.log("\n=== Strict Coverage Threshold Failures ===");
      for (const se of strictErrors) console.log(`  [STRICT FAIL] ${se}`);
    }
  }

  console.log(
    `\nE2E Total: ${totalPassed} passed, ${totalFailed} failed, ${fileErrors.length} file error(s), ${strictErrors.length} strict error(s).`,
  );

  const ok = totalFailed === 0 && fileErrors.length === 0 && strictErrors.length === 0;
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error("[FATAL]", err);
  process.exit(1);
});
