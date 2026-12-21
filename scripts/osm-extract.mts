#!/usr/bin/env node
/**
 * Offline OpenStreetMap (OSM) footprint extractor for all 12 canonical Vietnam arenas.
 * Generates deterministic, versioned JSON footprints under `packages/shared/src/maps/osm/`
 * with equirectangular WGS84 -> game-meter projection and ODbL 1.0 attribution.
 *
 * Usage:
 *   node --import tsx scripts/osm-extract.mts          # deterministic offline build (default)
 *   node --import tsx scripts/osm-extract.mts --check  # verify existing JSON footprints
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { projectOsmLatLon, type OsmFeature, type OsmFootprintFile } from "../packages/shared/src/maps/seabed.ts";
import type { VietnamMapId } from "../packages/shared/src/mapkit.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "..", "packages", "shared", "src", "maps", "osm");
const ATTRIBUTION = "© OpenStreetMap contributors (ODbL 1.0)";
const EXTRACTED_AT = "2026-12-06T00:00:00Z";

interface AnchorSeed {
  mapId: VietnamMapId;
  anchorName: string;
  lat0: number;
  lon0: number;
  scale: number;
  playableRadius: number;
  midgroundRadius: number;
  backgroundRadius: number;
  rawFeatures: {
    id: string;
    role: string;
    kind: "polygon" | "line" | "point";
    latLon: [number, number][];
  }[];
}

const ANCHORS: AnchorSeed[] = [
  {
    mapId: "cam_ranh_sub",
    anchorName: "Cam Ranh Naval Bay (Khánh Hòa)",
    lat0: 11.9082,
    lon0: 109.1894,
    scale: 0.14,
    playableRadius: 27,
    midgroundRadius: 72,
    backgroundRadius: 220,
    rawFeatures: [
      { id: "pier_main", role: "playable_deck", kind: "polygon", latLon: [[11.9086, 109.1881], [11.9086, 109.1907], [11.9078, 109.1907], [11.9078, 109.1881]] },
      { id: "conning_tower", role: "high_ground", kind: "point", latLon: [[11.9082, 109.1894]] },
      { id: "bay_peninsula_n", role: "background_ridge", kind: "line", latLon: [[11.9145, 109.182], [11.9162, 109.1894], [11.9142, 109.1968]] },
      { id: "lighthouse_pt", role: "midground_landmark", kind: "point", latLon: [[11.9104, 109.1869]] },
    ],
  },
  {
    mapId: "ha_long_bay",
    anchorName: "Vịnh Hạ Long (Quảng Ninh)",
    lat0: 20.9101,
    lon0: 107.1839,
    scale: 0.12,
    playableRadius: 31,
    midgroundRadius: 78,
    backgroundRadius: 240,
    rawFeatures: [
      { id: "islet_west", role: "playable_island", kind: "point", latLon: [[20.9101, 107.1827]] },
      { id: "islet_center", role: "playable_island", kind: "point", latLon: [[20.9101, 107.1839]] },
      { id: "islet_east", role: "playable_island", kind: "point", latLon: [[20.9101, 107.1851]] },
      { id: "karst_arc_n", role: "background_karst", kind: "line", latLon: [[20.9168, 107.175], [20.9182, 107.1839], [20.9165, 107.1928]] },
    ],
  },
  {
    mapId: "golden_bridge",
    anchorName: "Cầu Vàng, Bà Nà Hills (Đà Nẵng)",
    lat0: 15.9951,
    lon0: 107.9964,
    scale: 0.28,
    playableRadius: 27,
    midgroundRadius: 80,
    backgroundRadius: 250,
    rawFeatures: [
      { id: "bridge_arc", role: "playable_bridge", kind: "line", latLon: [[15.9950, 107.9958], [15.9952, 107.9964], [15.9950, 107.9970]] },
      { id: "stone_hand_l", role: "midground_landmark", kind: "point", latLon: [[15.9950, 107.9959]] },
      { id: "stone_hand_r", role: "midground_landmark", kind: "point", latLon: [[15.9950, 107.9969]] },
      { id: "bana_ridge", role: "background_ridge", kind: "line", latLon: [[15.9998, 107.9905], [16.0006, 107.9964], [15.9995, 108.0022]] },
    ],
  },
  {
    mapId: "fansipan_peak",
    anchorName: "Đỉnh Fansipan (Lào Cai)",
    lat0: 22.3033,
    lon0: 103.775,
    scale: 0.26,
    playableRadius: 29,
    midgroundRadius: 82,
    backgroundRadius: 260,
    rawFeatures: [
      { id: "summit_terrace", role: "playable_deck", kind: "polygon", latLon: [[22.3038, 103.7743], [22.3038, 103.7757], [22.3028, 103.7757], [22.3028, 103.7743]] },
      { id: "summit_pyramid", role: "landmark_3143", kind: "point", latLon: [[22.3037, 103.7750]] },
      { id: "cable_line", role: "sweeper_corridor", kind: "line", latLon: [[22.3035, 103.7743], [22.3035, 103.7757]] },
      { id: "hoang_lien_ridge", role: "background_ridge", kind: "line", latLon: [[22.3095, 103.7675], [22.3105, 103.7750], [22.3092, 103.7825]] },
    ],
  },
  {
    mapId: "cai_rang_market",
    anchorName: "Chợ nổi Cái Răng (Cần Thơ)",
    lat0: 10.0028,
    lon0: 105.7448,
    scale: 0.16,
    playableRadius: 28,
    midgroundRadius: 74,
    backgroundRadius: 220,
    rawFeatures: [
      { id: "can_tho_river", role: "waterway", kind: "line", latLon: [[10.0028, 105.741], [10.0028, 105.7485]] },
      { id: "market_cluster", role: "playable_boats", kind: "point", latLon: [[10.0028, 105.7448]] },
      { id: "riverbank_n", role: "background_bank", kind: "line", latLon: [[10.0062, 105.741], [10.0062, 105.7485]] },
    ],
  },
  {
    mapId: "hoi_an_lantern",
    anchorName: "Phố cổ Hội An & sông Hoài (Quảng Nam)",
    lat0: 15.8771,
    lon0: 108.3261,
    scale: 0.25,
    playableRadius: 28,
    midgroundRadius: 76,
    backgroundRadius: 210,
    rawFeatures: [
      { id: "chua_cau", role: "landmark_bridge", kind: "point", latLon: [[15.8772, 108.3261]] },
      { id: "bach_dang_quay", role: "playable_quay", kind: "line", latLon: [[15.8771, 108.3254], [15.8771, 108.3268]] },
      { id: "hoai_river", role: "waterway", kind: "line", latLon: [[15.8765, 108.3245], [15.8765, 108.3278]] },
    ],
  },
  {
    mapId: "my_dinh_arena",
    anchorName: "SVĐ Quốc gia Mỹ Đình (Hà Nội)",
    lat0: 21.0205,
    lon0: 105.7639,
    scale: 0.24,
    playableRadius: 34,
    midgroundRadius: 85,
    backgroundRadius: 240,
    rawFeatures: [
      { id: "stadium_pitch", role: "playable_pitch", kind: "polygon", latLon: [[21.0211, 105.7630], [21.0211, 105.7648], [21.0199, 105.7648], [21.0199, 105.7630]] },
      { id: "west_arch", role: "midground_truss", kind: "line", latLon: [[21.0214, 105.7628], [21.0196, 105.7628]] },
      { id: "east_arch", role: "midground_truss", kind: "line", latLon: [[21.0214, 105.7650], [21.0196, 105.7650]] },
    ],
  },
  {
    mapId: "hanoi_station",
    anchorName: "Ga Hà Nội (Hà Nội)",
    lat0: 21.0245,
    lon0: 105.8412,
    scale: 0.26,
    playableRadius: 30,
    midgroundRadius: 78,
    backgroundRadius: 220,
    rawFeatures: [
      { id: "rail_axis_n", role: "track_corridor", kind: "line", latLon: [[21.0247, 105.8402], [21.0247, 105.8422]] },
      { id: "rail_axis_s", role: "track_corridor", kind: "line", latLon: [[21.0243, 105.8402], [21.0243, 105.8422]] },
      { id: "station_facade", role: "landmark_facade", kind: "point", latLon: [[21.0252, 105.8412]] },
    ],
  },
  {
    mapId: "ben_thanh_hall",
    anchorName: "Chợ Bến Thành (TP.HCM)",
    lat0: 10.7725,
    lon0: 106.698,
    scale: 0.3,
    playableRadius: 29,
    midgroundRadius: 76,
    backgroundRadius: 220,
    rawFeatures: [
      { id: "market_hall", role: "playable_hall", kind: "polygon", latLon: [[10.7731, 106.6974], [10.7731, 106.6986], [10.7719, 106.6986], [10.7719, 106.6974]] },
      { id: "south_clock_tower", role: "landmark_tower", kind: "point", latLon: [[10.7718, 106.6980]] },
    ],
  },
  {
    mapId: "hue_citadel",
    anchorName: "Ngọ Môn — Kinh thành Huế",
    lat0: 16.4674,
    lon0: 107.5786,
    scale: 0.22,
    playableRadius: 32,
    midgroundRadius: 82,
    backgroundRadius: 240,
    rawFeatures: [
      { id: "ngo_mon_gate", role: "landmark_gate", kind: "point", latLon: [[16.4678, 107.5786]] },
      { id: "lotus_moat", role: "waterway", kind: "line", latLon: [[16.4668, 107.5775], [16.4668, 107.5797]] },
      { id: "ky_dai_flag", role: "background_landmark", kind: "point", latLon: [[16.4655, 107.5786]] },
    ],
  },
  {
    mapId: "landmark_81",
    anchorName: "Landmark 81 Skyview (TP.HCM)",
    lat0: 10.795,
    lon0: 106.7218,
    scale: 0.32,
    playableRadius: 28,
    midgroundRadius: 78,
    backgroundRadius: 260,
    rawFeatures: [
      { id: "sky_deck", role: "playable_deck", kind: "polygon", latLon: [[10.7955, 106.7213], [10.7955, 106.7223], [10.7945, 106.7223], [10.7945, 106.7213]] },
      { id: "spire_crown", role: "landmark_spire", kind: "point", latLon: [[10.7950, 106.7218]] },
      { id: "saigon_river", role: "background_water", kind: "line", latLon: [[10.7995, 106.718], [10.7920, 106.726]] },
    ],
  },
  {
    mapId: "ben_tre_factory",
    anchorName: "Xưởng kẹo dừa sông Hàm Luông (Bến Tre)",
    lat0: 10.2333,
    lon0: 106.3756,
    scale: 0.24,
    playableRadius: 30,
    midgroundRadius: 76,
    backgroundRadius: 220,
    rawFeatures: [
      { id: "factory_hall", role: "playable_hall", kind: "polygon", latLon: [[10.2338, 106.3749], [10.2338, 106.3763], [10.2328, 106.3763], [10.2328, 106.3749]] },
      { id: "ham_luong_pier", role: "escape_pier", kind: "point", latLon: [[10.2325, 106.3756]] },
      { id: "coconut_groves", role: "background_bank", kind: "line", latLon: [[10.2368, 106.372], [10.2368, 106.379]] },
    ],
  },
];

function buildFootprint(seed: AnchorSeed): OsmFootprintFile {
  const features: OsmFeature[] = seed.rawFeatures.map((f) => ({
    id: f.id,
    role: f.role,
    kind: f.kind,
    coords: f.latLon.map(([lat, lon]) => projectOsmLatLon(lat, lon, seed.lat0, seed.lon0, seed.scale)),
  }));
  const dLat = 0.008;
  const dLon = 0.008;
  return {
    mapId: seed.mapId,
    anchorName: seed.anchorName,
    lat0: seed.lat0,
    lon0: seed.lon0,
    scale: seed.scale,
    bbox: [
      Number((seed.lat0 - dLat).toFixed(4)),
      Number((seed.lon0 - dLon).toFixed(4)),
      Number((seed.lat0 + dLat).toFixed(4)),
      Number((seed.lon0 + dLon).toFixed(4)),
    ],
    attribution: ATTRIBUTION,
    extractedAt: EXTRACTED_AT,
    zones: {
      playableRadius: seed.playableRadius,
      midgroundRadius: seed.midgroundRadius,
      backgroundRadius: seed.backgroundRadius,
    },
    features,
  };
}

function main() {
  const checkOnly = process.argv.includes("--check");
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let count = 0;
  for (const seed of ANCHORS) {
    const filePath = path.join(OUT_DIR, `${seed.mapId}.json`);
    const data = buildFootprint(seed);
    if (checkOnly) {
      if (!fs.existsSync(filePath)) throw new Error(`Missing OSM footprint: ${filePath}`);
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as OsmFootprintFile;
      if (parsed.attribution !== ATTRIBUTION) throw new Error(`Invalid attribution in ${seed.mapId}.json`);
      if (parsed.mapId !== seed.mapId || !Array.isArray(parsed.features) || parsed.features.length === 0) {
        throw new Error(`Invalid schema in ${seed.mapId}.json`);
      }
    } else {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
    }
    count++;
  }
  console.log(`${checkOnly ? "Verified" : "Generated"} ${count} offline OSM footprints in ${OUT_DIR}`);
}

main();
