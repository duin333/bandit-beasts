import { ANIMALS, MAP_IDS, GAME_MODES, isGameMode, type GameModeId, type TeamFormat, type AnimalId, type C2S, type MapId, type ModeId, type S2C, type Visibility } from "@bb/shared";
import { modeMaps, modeFormats, normalizeModePool } from './mode-options';
import type {EquipSkin} from '@bb/shared';
import { isAnimalUnlocked } from "../state/progression";

export type Lobby = Extract<S2C, { t: "lobby" }>;

export interface Host {
  voiceAction?:()=>void;
  friendsAction?:()=>void;
  socialState?:()=>{voiceActive:boolean;voicePending:boolean;voicePeers:number;friendsOnline:number;friendRequests:number};
  connected?:()=>boolean;
  lobbySkins?:()=>readonly EquipSkin[];
  send(m: C2S): void;
  toast(msg: string, kind?: "info" | "warn" | "good"): void;
  only(...ids: string[]): void;
  myId(): string;
  applyMap(id: MapId, mode: ModeId): void;
  setSpectator(v: boolean): void;
  setShowcase(on: boolean): void;
  leaveRoom(): void;
  walletState?: () => { address: string | null; enabled: boolean; cluster: string };
  walletAction?: () => void;
  walletDisconnect?: () => void;
}

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const cleanName = (s: string) => s.replace(/[^\p{L}\p{N} _.\-]/gu, "").slice(0, 16);

export interface Draft {
  gameMode: GameModeId;
  teamFormat: TeamFormat;
  mapPool: MapId[];
  name: string;
  mode: ModeId;
  animal: AnimalId;
  map: MapId;
  roomName: string;
  visibility: Visibility;
  password: string;
  bots: boolean;
  night: boolean;
  durationSec: number;
}

export const DURS: [number, string][] = [
  [300, "5 phút"],
  [600, "10 phút"],
  [900, "15 phút"],
  [1200, "20 phút"],
  [1800, "30 phút"],
  [0, "Không giới hạn"],
];

const KEY = "bb.draft";
export const draft: Draft = (() => {
  const d: Draft = {
    gameMode: 'heist_rush', teamFormat: 'squad', mapPool: modeMaps('heist_rush'),
    name: localStorage.getItem("bb.name") ?? "",
    mode: "squad",
    animal: (localStorage.getItem("bb.animal") as AnimalId) || "bear",
    map: "harbor_sunset",
    roomName: "",
    visibility: "public",
    password: "",
    bots: true,
    night: false,
    durationSec: 600,
  };
  try { Object.assign(d, JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch { /* ignore */ }
  if (!isGameMode(d.gameMode)) d.gameMode = 'heist_rush';
  if (!modeFormats(d.gameMode).includes(d.teamFormat)) d.teamFormat = GAME_MODES[d.gameMode].defaultFormat;
  d.mapPool = Array.isArray(d.mapPool) ? normalizeModePool(d.gameMode, d.mapPool) : modeMaps(d.gameMode);
  if (!isAnimalUnlocked(d.animal)) d.animal = "bear";
  if (d.mode !== "duo") d.mode = "squad";
  if (!ANIMALS[d.animal]) d.animal = "bear";
  const legacy = d as Draft & { maps?: MapId[] };
  d.map = (Array.isArray(legacy.maps) && legacy.maps.find((id) => MAP_IDS.includes(id))) || (MAP_IDS.includes(d.map) ? d.map : "harbor_sunset");
  delete legacy.maps;
  d.password = "";
  return d;
})();

const draftListeners: (() => void)[] = [];
export function onDraftSaved(fn: () => void) { draftListeners.push(fn); }

export function saveDraft() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...draft, password: "" }));
    localStorage.setItem("bb.name", draft.name);
    localStorage.setItem("bb.animal", draft.animal);
  } catch { /* private mode */ }
  draftListeners.forEach((fn) => fn());
}

export const getDraft = () => draft;

let _host!: Host;
export const setUiHost = (h: Host) => { _host = h; };
export const uiHost = () => _host;
