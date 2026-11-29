import { setTimeout as delay } from "node:timers/promises";
import { TikTokAdapter, createTikTokConnection } from "../apps/server/src/stream/tiktok.ts";

const handles = process.argv.slice(2);
if (!handles.length || handles.length > 3 || handles.some(handle => !/^@?[a-z0-9_.]{2,24}$/i.test(handle))) {
  console.error("Usage: node --import tsx scripts/probe-tiktok-live.mts @public_live_handle");
  process.exit(2);
}

let observedLiveTraffic = false;
for (const handle of handles) {
  const start = performance.now();
  const counts = { gift: 0, like: 0, comment: 0, mappedGift: 0, mappedLikeBurst: 0, voteCommand: 0 };
  let connectedMs: number | undefined;
  let state = "disconnected", message: string | undefined;
  const adapter = new TikTokAdapter({
    handle,
    createConnection: async uniqueId => {
      const connection = await createTikTokConnection(uniqueId);
      connection.on("gift", () => { counts.gift++; });
      connection.on("like", () => { counts.like++; });
      connection.on("chat", () => { counts.comment++; });
      return connection;
    },
    onStatus: status => {
      state = status.state;
      message = status.message;
      if (status.state === "connected") connectedMs ??= Math.round(performance.now() - start);
    },
    onEvent: event => {
      if (event.rawLabel.startsWith("TikTok · 100 Likes")) counts.mappedLikeBurst++;
      else if (event.rawLabel !== "TikTok · Follow") counts.mappedGift++;
    },
    onVote: () => { counts.voteCommand++; },
  });
  try {
    await adapter.connect();
    if (connectedMs !== undefined) await delay(45_000);
    const passed = connectedMs !== undefined && connectedMs < 10_000 && counts.gift > 0 && counts.like > 0 && counts.comment > 0 && counts.mappedGift > 0;
    observedLiveTraffic ||= passed;
    console.log(JSON.stringify({ handle, state, message, connectedMs, counts, passed }));
  } finally { await adapter.disconnect(); }
}
if (!observedLiveTraffic) process.exitCode = 1;
