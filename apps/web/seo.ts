import { loadEnv, type Plugin } from "vite";
import { fileURLToPath } from "node:url";

/** PUBLIC_URL phải là origin công khai. Không tạo canonical theo host do người truy cập gửi. */
export function seo(mode = "production"): Plugin {
  const env = loadEnv(mode, fileURLToPath(new URL("../../", import.meta.url)), "PUBLIC_URL");
  const site = loadEnv(mode, fileURLToPath(new URL("./", import.meta.url)), "SEO_SITE_URL");
  const configured = (process.env.SEO_SITE_URL ?? site.SEO_SITE_URL ?? process.env.PUBLIC_URL ?? env.PUBLIC_URL)?.trim();
  const url = configured ? new URL(configured) : null;
  if (url && (!/^https?:$/.test(url.protocol) || url.pathname !== "/" || url.search || url.hash || url.username || url.password)) throw new Error("PUBLIC_URL phải là origin HTTP(S), không gồm path/query/thông tin đăng nhập");
  const origin = process.env.VERCEL_ENV !== "preview" && url && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ? url.origin : null;
  const paths = ["/", "/huong-dan.html"];
  return {
    name: "search-metadata",
    transformIndexHtml(html, context) {
      const path = context.filename.endsWith("index.html") ? "/" : "/" + context.filename.split(/[\\/]/).pop();
      return html.replace("</head>", `${metadata(path)}</head>`);
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "robots.txt", source: origin ? `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /replay/\nDisallow: /meta/\nSitemap: ${origin}/sitemap.xml\n` : "User-agent: *\nDisallow: /\n" });
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${origin ? paths.map(path => `<url><loc>${origin}${path}</loc></url>`).join("") : ""}</urlset>` });
    },
    // Hướng dẫn nằm trong public nên Vite không chạy transformIndexHtml.
    async closeBundle() {
      const fs = await import("node:fs");
      const file = new URL("./dist/huong-dan.html", import.meta.url);
      if (fs.existsSync(file)) fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("</head>", metadata("/huong-dan.html") + "</head>"));
    },
  };
  function metadata(path: string) {
    if (!origin || !paths.includes(path)) return '<meta name="robots" content="noindex, follow" />';
    const canonical = origin + path;
    const image = origin + "/icons/icon-512.png";
    const schema = { "@context": "https://schema.org", "@type": "VideoGame", name: "Bandit Beasts", url: origin + "/", image, description: "Game thú tranh kho báu online, chơi theo đội 4v4 hoặc Duo trên trình duyệt.", gamePlatform: "Web browser", playMode: "MultiPlayer", genre: ["Action", "Party game"], inLanguage: "vi" };
    return `<meta name="robots" content="index, follow, max-image-preview:large" /><link rel="canonical" href="${canonical}" /><meta property="og:url" content="${canonical}" /><meta property="og:image" content="${image}" /><meta property="og:image:alt" content="Biểu tượng Bandit Beasts" /><meta name="twitter:image" content="${image}" />${path === "/" ? `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script>` : ""}`;
  }
}
