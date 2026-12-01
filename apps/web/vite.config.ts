import { defineConfig, type Plugin } from "vite";
import { seo } from "./seo";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const RIG_FILE = fileURLToPath(new URL("./public/assets/animals/rig.json", import.meta.url));
const ANIM_FILE = fileURLToPath(new URL("./public/assets/animals/anim.json", import.meta.url));
/** Dev: trang editor.html gửi POST /__rig/save để ghi thẳng public/assets/animals/rig.json */
const rigSave = (): Plugin => ({
  name: "rig-save",
  configureServer(server) {
    // Trang chỉnh nền menu (?menuedit): liệt kê mọi model GLB và ghi public/assets/menu.json
    const PROPS = fileURLToPath(new URL("./public/assets/props/", import.meta.url));
    const walk = (d: string, pre = ""): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "Textures" ? [] : walk(d + e.name + "/", pre + e.name + "/")) : e.name.endsWith(".glb") ? [pre + e.name.slice(0, -4)] : []));
    server.middlewares.use("/__menu/models", (_req, res) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(walk(PROPS).sort())); });
    server.middlewares.use("/__menu/save", (req, res) => {
      if (req.method !== "POST") { res.statusCode = 405; res.end("POST only"); return; }
      let body = ""; req.on("data", (c) => (body += c));
      req.on("end", () => { try { const j = JSON.parse(body); if (!Array.isArray(j.items)) throw new Error("thiếu items"); fs.writeFileSync(fileURLToPath(new URL("./public/assets/menu.json", import.meta.url)), JSON.stringify(j) + "\n"); res.setHeader("content-type", "application/json"); res.end('{"ok":true}'); } catch (e) { res.statusCode = 400; res.end(String(e)); } });
    });
    for (const [route, file, label] of [["/__rig/save", RIG_FILE, "rig.json"], ["/__anim/save", ANIM_FILE, "anim.json"]] as const) server.middlewares.use(route, (req, res) => {
      if (req.method !== "POST") { res.statusCode = 405; res.end("POST only"); return; }
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        try {
          const j = JSON.parse(body);
          if (typeof j !== "object" || j === null || Array.isArray(j)) throw new Error("rig phải là object");
          fs.writeFileSync(file, JSON.stringify(j, null, 1) + "\n");
          res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ ok: true, file: `apps/web/public/assets/animals/${label}` }));
        } catch (e) { res.statusCode = 400; res.end(String(e)); }
      });
    });
  },
});

/** Bản dựng không cần JSON mô hình thú (đã có .abin gọn hơn): bỏ khỏi dist, giữ rig/anim/clips/meta */
const dropAnimalJson = (): Plugin => ({
  name: "drop-animal-json", apply: "build",
  closeBundle() {
    const dir = fileURLToPath(new URL("./dist/assets/animals/", import.meta.url));
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir)) if (f.endsWith(".json") && !["rig.json", "anim.json", "clips.json", "meta.json"].includes(f)) fs.unlinkSync(dir + f);
  },
});

/** F4: đổi tên bộ đệm service worker theo mã băm của bản build → cập nhật tự động, không tăng số tay */
const swVersion = (): Plugin => ({
  name: "sw-version", apply: "build",
  closeBundle() {
    const dist = fileURLToPath(new URL("./dist/", import.meta.url));
    const sw = dist + "sw.js"; if (!fs.existsSync(sw)) return;
    const html = fs.existsSync(dist + "index.html") ? fs.readFileSync(dist + "index.html", "utf8") : String(Date.now());
    let h = 0; for (const c of html) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    fs.writeFileSync(sw, fs.readFileSync(sw, "utf8").replace('"bb-dev"', `"bb-${h.toString(36)}"`));
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [tailwindcss(), rigSave(), dropAnimalJson(), seo(mode), swVersion()],
  server: {
    port: 5173,
    host: true,
    proxy: { "/ws": { target: "ws://localhost:2567", ws: true }, "/api": "http://localhost:2567", "/replay": "http://localhost:2567", "/meta": "http://localhost:2567" },
  },
  define: { "process.env": {} },
  build: {
    target: "es2022", chunkSizeWarningLimit: 1500,
    rollupOptions: { output: { manualChunks(id) { if (id.includes("node_modules/three")) return "three"; if (id.includes("@dimforge")) return "rapier"; if (id.includes("@solana") || id.includes("@metaplex") || id.includes("tweetnacl") || id.includes("bs58")) return "solana"; } }, input: { ...(mode === "preview-review" ? { preview: fileURLToPath(new URL("./preview.html", import.meta.url)) } : {}), ...(mode === "map-review" ? { review: fileURLToPath(new URL("./map-review.html", import.meta.url)) } : {}), main: fileURLToPath(new URL("./index.html", import.meta.url)), editor: fileURLToPath(new URL("./editor.html", import.meta.url)), overlay: fileURLToPath(new URL("./overlay.html", import.meta.url)), remote: fileURLToPath(new URL("./remote.html", import.meta.url)) } },
  },
}));
