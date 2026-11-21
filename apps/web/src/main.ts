import "./style.css";
import {
  ANIMALS, AUGMENTS, EVENTS, MAPS, SKINS, skinMemo, type EquipSkin, type SkinId, TEAM_COLORS, TEAM_NAMES, quadraticCost,
  type AnimalId, type CardView, type EventId, type FeatureProfile, type MapId, type ModeId, type S2C,
} from "@bb/shared";
import { GameScene } from "./scene";
import { Input } from "./input";
import { Net } from "./net";
import { sfx, toggleMute } from "./audio";
import { loadModels } from "./models";
import { Predictor } from "./predict";
import { airdropDevnet, castVoteOnchain, connectWallet, explorerUrl, payWithMemo, sendPaidVote, signSiws } from "./wallet";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const show = (id: string, on = true) => $(id).classList.toggle("hidden", !on);
const screens = ["menu", "lobby", "hud", "end", "touch"];
const only = (...ids: string[]) => screens.forEach((s) => show(s, ids.includes(s)));

const gs = new GameScene($("game") as HTMLCanvasElement);
const input = new Input($("game") as HTMLCanvasElement, gs, (on) => show("clickToPlay", on));
const net = new Net();
const pred = new Predictor();
gs.override = () => {
  const pos = pred.renderPos();
  return pos ? { pos, yaw: gs.camYaw } : null;
};

let myId = "";
let profile: FeatureProfile | null = null;
let animal: AnimalId = (localStorage.getItem("bb.animal") as AnimalId) || "bear";
let wallet: string | null = null;
let treasury: string | null = null;
let cluster = "devnet";
let spectator = false;
let playing = false;
let target = 1000;
let duration = 600;
let seedCommit = "";
let myTeam = 0;
let aug: { cards: CardView[]; endsAt: number; s?: string; m?: string } | null = null;
let ev: { options: EventId[]; endsAt: number; pick?: EventId; matchId: string; window: number; treasury: string | null; program: string | null; round: string | null } | null = null;
const activeEffects = new Map<string, string>();

// ---------- Toast ----------
function toast(msg: string, kind: "info" | "warn" | "good" = "info") {
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = msg;
  if (kind === "warn" && msg.includes("🚨")) sfx.alarm();
  $("toasts").prepend(el);
  setTimeout(() => el.remove(), 3500);
  while ($("toasts").children.length > 5) $("toasts").lastChild!.remove();
}

// ---------- Menu ----------
($("name") as HTMLInputElement).value = localStorage.getItem("bb.name") ?? "";
function renderAnimals() {
  $("animals").innerHTML = (Object.keys(ANIMALS) as AnimalId[]).map((id) => {
    const a = ANIMALS[id];
    return `<div class="animal ${id === animal ? "sel" : ""}" data-id="${id}" title="${a.passive}"><div class="dot" style="background:${a.color}"></div><b>${a.name}</b><small>${a.role}</small></div>`;
  }).join("");
  $("animals").querySelectorAll<HTMLElement>(".animal").forEach((el) => el.onclick = () => {
    animal = el.dataset.id as AnimalId;
    localStorage.setItem("bb.animal", animal);
    renderAnimals();
  });
}
renderAnimals();

const myName = () => {
  const n = ($("name") as HTMLInputElement).value.trim() || `Thú${Math.floor(Math.random() * 999)}`;
  localStorage.setItem("bb.name", n);
  return n;
};
// ---------- Skin NFT ----------
const ownedKey = () => `bb.skins.${wallet}`;
const owned = (): EquipSkin[] => { try { return JSON.parse(localStorage.getItem(ownedKey()) ?? "[]"); } catch { return []; } };
let equipped: SkinId | null = (localStorage.getItem("bb.equip") as SkinId) || null;
const equipSkin = (): EquipSkin | undefined => (wallet && equipped ? owned().find((o) => o.id === equipped) : undefined);
function renderShop() {
  show("shop", !!wallet && !!profile?.shop.paid);
  const mine = owned();
  $("skins").innerHTML = (Object.keys(SKINS) as SkinId[]).map((id) => {
    const s = SKINS[id], has = mine.find((o) => o.id === id);
    return `<div class="skin ${equipped === id && has ? "on" : ""}"><div class="sw" style="background:linear-gradient(90deg,${s.body} 70%,${s.accent} 70%)"></div><b>${s.name}</b><div class="small">${s.rarity}</div>
      ${has ? `<button data-equip="${id}">${equipped === id ? "Đang dùng" : "Dùng"}</button>` : `<button data-buy="${id}">${s.priceLamports / 1e9} SOL</button>`}</div>`;
  }).join("");
  $("skins").querySelectorAll<HTMLButtonElement>("[data-equip]").forEach((b) => b.onclick = () => {
    equipped = equipped === b.dataset.equip ? null : (b.dataset.equip as SkinId);
    localStorage.setItem("bb.equip", equipped ?? "");
    renderShop();
  });
  $("skins").querySelectorAll<HTMLButtonElement>("[data-buy]").forEach((b) => b.onclick = async () => {
    const id = b.dataset.buy as SkinId;
    if (!treasury) return toast("Server chưa cấu hình kho bạc (TREASURY_PUBKEY)", "warn");
    try {
      b.textContent = "Đang ký…";
      const nonce = Math.random().toString(36).slice(2, 10);
      const signature = await payWithMemo(treasury, SKINS[id].priceLamports, skinMemo(id, nonce));
      b.textContent = "Đang mint…";
      net.send({ t: "buySkin", skin: id, nonce, signature });
    } catch (e) { b.textContent = "Lỗi"; toast((e as Error).message, "warn"); }
  });
  const badges: string[] = JSON.parse(localStorage.getItem(`bb.badges.${wallet}`) ?? "[]");
  $("collection").innerHTML = badges.length ? `🏆 Huy hiệu vô địch: ${badges.map((a, i) => `<a href="${explorerUrl("address", a, cluster)}" target="_blank">#${i + 1}</a>`).join(" ")}` : "";
}

const mode = () => (document.querySelector<HTMLInputElement>("input[name=mode]:checked")!.value as ModeId);

$("btnCreate").onclick = () => net.send({ t: "create", name: myName(), animal, mode: mode(), bots: ($("bots") as HTMLInputElement).checked, map: ($("map") as HTMLSelectElement).value as MapId, skin: equipSkin() });
$("btnJoin").onclick = () => { spectator = false; net.send({ t: "join", code: ($("code") as HTMLInputElement).value.trim(), name: myName(), animal, skin: equipSkin() }); };
$("btnSpectate").onclick = () => { spectator = true; net.send({ t: "spectate", code: ($("code") as HTMLInputElement).value.trim() }); };
$("btnStart").onclick = () => net.send({ t: "start" });
$("btnAgain").onclick = () => location.reload();

$("btnWallet").onclick = async () => {
  try {
    if (!wallet) {
      wallet = await connectWallet();
      net.send({ t: "siwsNonce" });
    } else {
      $("walletInfo").textContent = "Đang xin SOL devnet…";
      const sig = await airdropDevnet(wallet);
      $("walletInfo").textContent = sig ? "✅ Đã nhận 1 SOL devnet" : "Faucet bận, mở faucet.solana.com";
    }
  } catch (e) {
    toast((e as Error).message, "warn");
  }
};

// ---------- Network ----------
net.on(async (m: S2C) => {
  switch (m.t) {
    case "welcome":
      myId = m.id;
      gs.myId = m.id;
      profile = m.profile;
      treasury = m.treasury;
      cluster = m.explorerCluster;
      $("banner").textContent = m.profile.banner;
      show("banner");
      show("walletBox", m.profile.wallet.connect);
      break;
    case "lobby": {
      only("lobby");
      $("lobbyCode").textContent = m.code;
      $("lobbyMode").textContent = m.mode === "solo" ? "Solo 4×1" : "Duo 4×2";
      $("lobbyMap").textContent = MAPS[m.map].name;
      if (gs.mapDef.id !== m.map) gs.buildMap(MAPS[m.map]);
      const isHost = m.host === myId;
      show("btnStart", isHost);
      show("lobbyWait", !isHost);
      $("lobbyTeams").innerHTML = [0, 1, 2, 3].map((t) =>
        `<div class="team" style="border-color:${TEAM_COLORS[t]}"><b>Đội ${TEAM_NAMES[t]}</b>${m.players.filter((p) => p.team === t).map((p) => `<div>${p.id === myId ? "⭐ " : ""}${p.name} · ${ANIMALS[p.animal].name}</div>`).join("")}</div>`).join("");
      myTeam = m.players.find((p) => p.id === myId)?.team ?? 0;
      pred.animal = m.players.find((p) => p.id === myId)?.animal ?? animal;
      gs.myTeam = myTeam;
      history.replaceState(null, "", `?room=${m.code}`);
      break;
    }
    case "start":
      gs.reset();
      if (gs.mapDef.id !== m.mapId) gs.buildMap(MAPS[m.mapId]);
      pred.reset();
      pred.mapId = m.mapId;
      playing = true;
      input.enabled = !spectator;
      target = m.target;
      duration = m.durationSec;
      seedCommit = m.seedCommit;
      only("hud", ...(input.isTouch && !spectator ? ["touch"] : []));
      show("clickToPlay", !input.isTouch && !spectator);
      gs.camYaw = Math.atan2(-gs.mapDef.vaults[myTeam][0], -gs.mapDef.vaults[myTeam][2]); // nhìn từ két về tâm map
      toast(spectator ? "Bạn đang xem trận. Có thể vote Sự kiện Hỗn loạn!" : "Gom xu → mang về két. Giữ E ở két địch để cướp!", "good");
      break;
    case "snap":
      if (!spectator) pred.onSnapshot(m, myId);
      gs.pushSnapshot(m);
      renderHud();
      break;
    case "augVote":
      aug = { cards: m.cards, endsAt: performance.now() + m.endsAt * 1000 };
      toast(`🃏 Vote Lõi giai đoạn ${m.phase} (${m.tier})`, "info");
      renderVote();
      break;
    case "augResult": {
      aug = null;
      show("vote", false);
      const mine = m.teamPicks[myTeam];
      const all = [mine, m.mapPick].filter(Boolean);
      const nm = (id: string | null) => AUGMENTS.find((a) => a.id === id)?.name ?? id;
      if (!spectator && mine) toast(`✅ Đội bạn nhận lõi ${nm(mine)}`, "good");
      if (m.mapPick) toast(`🌍 Lõi môi trường: ${nm(m.mapPick)}`, "info");
      for (const id of all) activeEffects.set(`aug-${id}`, `🃏 ${AUGMENTS.find((a) => a.id === id)?.name ?? id}`);
      if (m.mapPick === "M01") gs.setFog(true);
      if (mine === "S07") gs.xray = true;
      pred.teamMods.push(...(AUGMENTS.find((a) => a.id === mine)?.modifiers ?? []));
      pred.mapMods.push(...(AUGMENTS.find((a) => a.id === m.mapPick)?.modifiers ?? []));
      break;
    }
    case "eventVote":
      ev = { options: m.options, endsAt: performance.now() + m.endsAt * 1000, matchId: m.matchId, window: m.window, treasury: m.treasury, program: m.program, round: m.round };
      toast("🌀 Vote Sự kiện Hỗn loạn!", "info");
      renderEventVote();
      break;
    case "eventResult":
      ev = null;
      show("eventVote", false);
      toast(`🌀 Sự kiện: ${EVENTS[m.option].name}!`, "warn");
      console.info("[event] kết quả", m.option, JSON.stringify(m.tally));
      activeEffects.set(`ev-${m.option}`, `🌀 ${EVENTS[m.option].name}`);
      if (m.option === "fog") gs.setFog(true);
      if (m.option === "big_head") gs.bigHead = true;
      if (m.option === "low_grav") pred.lowGrav = true;
      break;
    case "eventEnd":
      activeEffects.delete(`ev-${m.option}`);
      if (m.option === "fog" && !activeEffects.has("aug-M01")) gs.setFog(false);
      if (m.option === "big_head") gs.bigHead = false;
      if (m.option === "low_grav") pred.lowGrav = false;
      break;
    case "toast":
      toast(m.msg, m.kind);
      break;
    case "end": {
      playing = false;
      input.enabled = false;
      document.exitPointerLock?.();
      only("end");
      const win = m.winner === myTeam && !spectator;
      (win ? sfx.win : sfx.lose)();
      $("endTitle").textContent = spectator ? `🏆 Đội ${TEAM_NAMES[m.winner]} thắng!` : win ? "🏆 ĐỘI BẠN THẮNG!" : `Đội ${TEAM_NAMES[m.winner]} thắng`;
      $("endBanks").innerHTML = m.banks.map((b, t) => `<div class="team" style="border-color:${TEAM_COLORS[t]}"><b>${TEAM_NAMES[t]}</b><div>${b} xu</div></div>`).join("");
      // Commit–reveal: kiểm chứng seed roll lõi là công bằng
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(m.seedReveal)))).map((x) => x.toString(16).padStart(2, "0")).join("");
      $("endSeed").textContent = `Seed commit ${seedCommit.slice(0, 12)}… → reveal ${hash === seedCommit ? "✅ khớp (random công bằng)" : "❌ KHÔNG khớp"}`;
      break;
    }
    case "siwsNonce": {
      if (!wallet) return;
      try {
        const { message, signature } = await signSiws(m.message, wallet);
        net.send({ t: "siwsVerify", pubkey: wallet, message, signature });
      } catch (e) { toast((e as Error).message, "warn"); }
      break;
    }
    case "siwsOk":
      $("walletInfo").textContent = `✅ ${m.pubkey.slice(0, 4)}…${m.pubkey.slice(-4)}`;
      $("btnWallet").textContent = "Nhận SOL devnet";
      localStorage.setItem("bb.token", m.token);
      renderShop();
      break;
    case "nftMinted": {
      const link = explorerUrl("address", m.asset, m.cluster);
      if (m.kind === "skin" && m.skin) {
        localStorage.setItem(ownedKey(), JSON.stringify([...owned().filter((o) => o.id !== m.skin), { id: m.skin, asset: m.asset }]));
        equipped = m.skin;
        localStorage.setItem("bb.equip", m.skin);
        toast(`🎨 Đã mint skin ${SKINS[m.skin].name}! Vào phòng mới để dùng`, "good");
      } else {
        const k = `bb.badges.${wallet}`;
        localStorage.setItem(k, JSON.stringify([...JSON.parse(localStorage.getItem(k) ?? "[]"), m.asset]));
        toast("🏆 Đã mint huy hiệu vô địch vào ví của bạn!", "good");
        $("endSeed").insertAdjacentHTML("afterend", `<p class="small">🏆 Huy hiệu NFT: <a href="${link}" target="_blank">xem trên Explorer</a></p>`);
      }
      console.info("[nft]", m.kind, link);
      renderShop();
      break;
    }
    case "error":
      toast(`⚠️ ${m.msg}`, "warn");
      break;
  }
});

// ---------- HUD ----------
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function renderHud() {
  const s = gs.latest;
  if (!s) return;
  $("timer").textContent = fmt(Math.max(0, duration - s.time));
  $("scores").innerHTML = s.vaults.map((v) =>
    `<div class="score ${v.team === myTeam && !spectator ? "me" : ""} ${v.cracked ? "cracked" : ""}" style="border-color:${TEAM_COLORS[v.team]}">
      <b>${TEAM_NAMES[v.team]}</b> ${v.bank} / ${target}
      <div class="bar"><i style="width:${Math.min(100, (v.bank / target) * 100)}%;background:${TEAM_COLORS[v.team]}"></i></div></div>`).join("");
  const me = s.players.find((p) => p.id === myId);
  if (me) {
    $("carry").textContent = me.dead ? "💦 Đang hồi sinh…" : me.dazed ? "💫 Choáng!" : `💰 ${me.carry} xu trong túi`;
    show("steal", me.stealing > 0);
    (($("steal").querySelector("i")) as HTMLElement).style.width = `${me.stealing * 100}%`;
  } else {
    $("carry").textContent = "👀 Đang xem";
  }
  $("effects").innerHTML = [...activeEffects.values()].map((e) => `<span>${e}</span>`).join("");
  const cdA = $("vote").querySelector(".cd"), cdE = $("eventVote").querySelector(".cd");
  if (aug && cdA) cdA.textContent = `${Math.max(0, Math.ceil((aug.endsAt - performance.now()) / 1000))}s`;
  if (ev && cdE) cdE.textContent = `${Math.max(0, Math.ceil((ev.endsAt - performance.now()) / 1000))}s`;
}

function renderVote() {
  if (!aug || spectator) return;
  show("vote");
  const keys = ["1", "2", "3", "4", "5"];
  $("vote").innerHTML = `<div class="vhead"><span>🃏 Chọn Lõi</span><span class="cd"></span></div>
    <div class="small">1 phiếu thẻ Bản thân (đội) + 1 phiếu thẻ Môi trường (cả map)</div>` +
    aug.cards.map((c, i) => `<div class="card tier-${c.tier} ${aug!.s === c.id || aug!.m === c.id ? "on" : ""}" data-id="${c.id}">
      <kbd>${keys[i]}</kbd><div><b>${c.name}</b> <span class="small">${c.scope === "team" ? "Bản thân" : "Môi trường"} · ${c.tier}</span><div class="small">${c.desc}</div></div></div>`).join("");
  $("vote").querySelectorAll<HTMLElement>(".card").forEach((el) => el.onclick = () => voteCard(el.dataset.id!));
}
function voteCard(id: string) {
  if (!aug) return;
  const c = aug.cards.find((x) => x.id === id);
  if (!c) return;
  if (c.scope === "team") aug.s = id; else aug.m = id;
  net.send({ t: "voteAug", cardId: id });
  sfx.vote();
  renderVote();
}

function renderEventVote() {
  if (!ev) return;
  show("eventVote");
  const paid = spectator && profile?.chaosVote.paid && (ev.treasury || ev.program) && wallet;
  $("eventVote").innerHTML = `<div class="vhead"><span>🌀 Sự kiện Hỗn loạn</span><span class="cd"></span></div>
    <div class="small">Phiếu miễn phí (phím 7/8/9)${paid ? " · Khán giả có thể mua thêm phiếu (devnet, quadratic)" : ""}</div>` +
    ev.options.map((o, i) => `<div class="card ${ev!.pick === o ? "on" : ""}" data-id="${o}"><kbd>${7 + i}</kbd><div><b>${EVENTS[o].name}</b><div class="small">${EVENTS[o].desc}</div>
      ${paid ? `<button class="buy" data-id="${o}">+3 phiếu · ${(quadraticCost(3) / 1e9).toFixed(3)} SOL</button>` : ""}</div></div>`).join("");
  $("eventVote").querySelectorAll<HTMLElement>(".card").forEach((el) => el.onclick = () => voteEvent(el.dataset.id as EventId));
  $("eventVote").querySelectorAll<HTMLButtonElement>(".buy").forEach((b) => b.onclick = async (e) => {
    e.stopPropagation();
    if (!ev || !(ev.treasury || ev.program)) return;
    try {
      b.textContent = "Đang ký…";
      const signature = ev.program && ev.round
        ? await castVoteOnchain({ program: ev.program, round: ev.round, optionIndex: ev.options.indexOf(b.dataset.id as EventId), qty: 3 })
        : await sendPaidVote({ treasury: ev.treasury!, matchId: ev.matchId, window: ev.window, option: b.dataset.id!, qty: 3 });
      net.send({ t: "paidVote", signature, option: b.dataset.id as EventId, qty: 3 });
      b.textContent = "✅ Đã gửi";
    } catch (err) { b.textContent = "Lỗi"; toast((err as Error).message, "warn"); }
  });
}
function voteEvent(o: EventId) {
  if (!ev) return;
  ev.pick = o;
  net.send({ t: "voteEvent", option: o });
  renderEventVote();
}

addEventListener("keydown", (e) => {
  if (e.code === "KeyM" && (e.target as HTMLElement)?.tagName !== "INPUT") toast(toggleMute() ? "🔇 Tắt tiếng" : "🔊 Bật tiếng");
  if (!playing) return;
  const n = Number(e.key);
  if (aug && n >= 1 && n <= 5) voteCard(aug.cards[n - 1]?.id);
  if (ev && n >= 7 && n <= 9 && ev.options[n - 7]) voteEvent(ev.options[n - 7]);
});

// ---------- Vòng lặp ----------
let last = performance.now();
let inputAcc = 0;
let netStatsOn = false, netLast = 0, netBytes = 0, netFrames = 0;
addEventListener("keydown", (e) => {
  if (e.code === "Tab" && spectator && playing) { e.preventDefault(); gs.spectateIdx++; }
  if (e.code === "F3") { e.preventDefault(); netStatsOn = !netStatsOn; show("netstats", netStatsOn); }
  if (e.code === "F4") { e.preventDefault(); pred.enabled = !pred.enabled; localStorage.setItem("bb.predict", pred.enabled ? "1" : "0"); toast(`Client prediction: ${pred.enabled ? "BẬT" : "TẮT"}`); }
});
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing && input.enabled) {
    pred.step(dt, input.peek()); // dự đoán mỗi frame → phản hồi phím tức thì
    inputAcc += dt;
    if (inputAcc >= 1 / 30) { // gửi input 30Hz
      inputAcc = 0;
      const i = input.read();
      pred.markSent(i.seq);
      net.send({ t: "input", i });
    }
  }
  // F3: thông số mạng để kiểm tra
  if (netStatsOn) {
    netFrames++;
    if (now - netLast > 1000) {
      $("netstats").textContent = `FPS ${netFrames} · ping ~${Math.round(pred.rtt)}ms · tải xuống ${((net.bytesIn - netBytes) * 8 / 1000).toFixed(0)} kbps · dự đoán ${pred.enabled ? (pred.active ? "BẬT" : "chờ") : "TẮT"} (lệch ${pred.lastError.toFixed(2)}m)`;
      netBytes = net.bytesIn; netLast = now; netFrames = 0;
    }
  }
  gs.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- Khởi động ----------
(async () => {
  void loadModels(); // model glTF tùy chọn (public/models/manifest.json)
  try {
    await net.connect();
  } catch (e) {
    toast((e as Error).message + " — đã chạy `npm run dev:server` chưa?", "warn");
  }
  const room = new URLSearchParams(location.search).get("room");
  if (room) ($("code") as HTMLInputElement).value = room;
  if (navigator.serviceWorker && import.meta.env.PROD) navigator.serviceWorker.register("/sw.js").catch(() => {});
})();
