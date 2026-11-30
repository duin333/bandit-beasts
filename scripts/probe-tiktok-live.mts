import { setTimeout as delay } from "node:timers/promises";
import { TikTokAdapter } from "../apps/server/src/stream/tiktok.ts";

const handles = process.argv.slice(2);
if (!handles.length || handles.length > 3 || handles.some(handle => !/^@?[a-z0-9_.]{2,24}$/i.test(handle))) {
  console.error("Usage: node --import tsx scripts/probe-tiktok-live.mts @public_live_handle");
  process.exit(2);
}

let observedLiveTraffic = false;
for (const handle of handles) {
  const start = performance.now();
  const counts = { gift: 0, likeOrFollow: 0, voteCommand: 0 };
  let connectedMs: number | undefined;
  let state = "disconnected", message: string | undefined;
  const adapter = new TikTokAdapter({
    handle,
    onStatus: status => {
      state = status.state;
      message = status.message;
      if (status.state === "connected") connectedMs ??= Math.round(performance.now() - start);
    },
    onEvent: event => {
      if (event.rawLabel.includes("Like") || event.rawLabel.includes("Follow")) counts.likeOrFollow++;
      else counts.gift++;
    },
    onVote: () => { counts.voteCommand++; },
  });
  try {
    await adapter.connect();
    if (connectedMs !== undefined) await delay(12_000);
    observedLiveTraffic ||= connectedMs !== undefined && Object.values(counts).some(count => count > 0);
    console.log(JSON.stringify({ handle, state, message, connectedMs, counts }));
  } finally { await adapter.disconnect(); }
}
if (!observedLiveTraffic) process.exitCode = 1;
