#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import ts from "typescript";

const args = process.argv.slice(2);
const root = path.resolve(args.find(a => a.startsWith("--root="))?.slice(7) ??
  fileURLToPath(new URL("../", import.meta.url)));
const web = path.join(root, "apps/web");
const read = file => fs.readFileSync(file, "utf8");
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : [file];
});
const dictionary = new Map();
for (const line of read(path.join(web, "src/i18n/i18n-dict.ts")).split("\n")) {
  const [vi, en] = line.split(" | ").map(part => part.trim());
  if (vi && en) dictionary.set(vi, en);
}
const entries = [
  ...walk(path.join(web, "src/ui")),
  ...walk(path.join(web, "src/editors")),
  ...walk(path.join(web, "src/styles")),
  ...fs.readdirSync(web).filter(name => name.endsWith(".html")).map(name => path.join(web, name)),
  path.join(web, "src/main.ts"),
  path.join(web, "src/services/mobile.ts"),
].filter(file => /\.(?:tsx?|html|css)$/.test(file));
const findings = [];
const recorded = new Set();

function add(file, line, category, rule, value, severity = "finding") {
  const relative = path.relative(root, file).replaceAll("\\", "/");
  const key = JSON.stringify([relative, line, category, rule, value]);
  if (recorded.has(key)) return;
  recorded.add(key);
  findings.push({ file: relative, line, category, rule, severity, value: value.slice(0, 180) });
}

const clean = value => value
  .replace(/&(?:amp|quot|apos|nbsp|lt|gt|#\d+);/g, entity => ({
    "&amp;": "&", "&quot;": '"', "&apos;": "'", "&nbsp;": " ", "&lt;": "<", "&gt;": ">",
  }[entity] ?? String.fromCodePoint(Number(entity.slice(2, -1)))))
  .replace(/\s+/g, " ").trim();
const emoji = /(?:\p{Extended_Pictographic}|[\u{1f1e6}-\u{1f1ff}])[\uFE0F]?/u;
const internal = /^(?:https?:|\/|#|[A-Z][A-Z0-9_-]*$|[\w.-]+@[\w.-]+$|[\d.:×/–+ -]+s?$)/;
const sharedTerms = /^(?:Bandit Beasts|Bandit|3D|s|Lv\.\d*|[+\s·]*EXP)$/i;
const languageText = /\p{L}/u;

function checkCopy(file, line, value, localized) {
  const core = clean(value);
  const text = dictionary.has(core) ? core : core.replace(/^[·•–:×\s]+|[·•–:\s]+$/g, "");
  if (!text || !languageText.test(text) || internal.test(text) || sharedTerms.test(text)) return;
  if (!dictionary.has(text)) {
    add(file, line, "i18n", "missing-vi-en-entry", text);
  } else if (!localized) {
    add(file, line, "i18n", "wrap-dynamic-ui-copy-in-tr", text);
  }
}

function checkAssetText(file, line, text) {
  const match = clean(text).match(emoji);
  if (match) add(file, line, "asset", "emoji-in-ui-copy", clean(text));
}

const tags = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?[A-Za-z][\w:-]*(?:[^<>"'`]|"[^"]*"|'[^']*')*>/gi;
const labels = /\b(title|aria-label|placeholder|alt)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const hidden = new Set(["script", "style", "svg", "title"]);

function checkMarkup(file, markup, lineOf, staticHtml = false) {
  let previous = 0;
  let ignored = null;
  const visible = (value, offset) => {
    if (ignored) return;
    checkAssetText(file, lineOf(offset + Math.max(0, value.search(/\S/))), value);
    checkCopy(file, lineOf(offset + Math.max(0, value.search(/\S/))), value, staticHtml);
  };
  for (const match of markup.matchAll(tags)) {
    const start = match.index;
    const tag = match[0];
    visible(markup.slice(previous, start), previous);
    previous = start + tag.length;
    if (tag.startsWith("<!--")) continue;
    const name = tag.match(/^<\/?([\w:-]+)/)?.[1].toLowerCase();
    const closing = tag.startsWith("</");
    if (ignored) {
      if (closing && name === ignored) ignored = null;
      continue;
    }
    if (closing) continue;
    if (name === "svg") {
      const svg = markup.slice(start, markup.indexOf("</svg>", start) + 6);
      const chart = path.basename(file) === "MarketScreen.ts" && /<polyline\b/.test(svg) &&
        /\bpoints=["']/.test(svg) && !/<(?:path|circle|rect|use)\b/.test(svg);
      if (!chart) add(file, lineOf(start), "asset", "inline-svg-icon", tag);
    }
    for (const attribute of tag.matchAll(labels)) {
      const value = attribute[2] ?? attribute[3];
      const line = lineOf(start + attribute.index);
      checkCopy(file, line, value, staticHtml);
      checkAssetText(file, line, value);
    }
    if (hidden.has(name) && !tag.endsWith("/>")) ignored = name;
  }
  visible(markup.slice(previous), previous);
}

function checkTypeScript(file, source) {
  const program = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const lineAt = offset => program.getLineAndCharacterOfPosition(Math.min(source.length, offset)).line + 1;
  const copySinks = new Set(["textContent", "innerText", "title", "placeholder", "ariaLabel", "alt"]);
  const literal = node => node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node));
  const embeddedStyles = new Set();
  const findStyleElements = node => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) &&
        node.initializer?.getText(program) === 'document.createElement("style")') embeddedStyles.add(node.name.text);
    ts.forEachChild(node, findStyleElements);
  };
  findStyleElements(program);
  const visit = (node) => {
    if (ts.isTemplateExpression(node) || literal(node)) {
      const start = node.getStart(program) + 1;
      let text = source.slice(start, node.end - 1);
      if (ts.isTemplateExpression(node)) {
        for (const { expression } of [...node.templateSpans].reverse()) {
          const from = expression.getFullStart() - start - 2;
          const to = expression.end - start + 1;
          if (from >= 0) text = text.slice(0, from) + text.slice(from, to).replace(/[^\r\n]/g, " ") + text.slice(to);
        }
      }
      if (/^\s*(?:<!--[\s\S]*?-->\s*)*<[a-zA-Z][\w-]*(?:\s|>|\/)/.test(text)) checkMarkup(file, text, offset => lineAt(start + offset));
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isPropertyAccessExpression(node.left) && copySinks.has(node.left.name.text) && literal(node.right)) {
      const line = lineAt(node.right.getStart(program));
      if (node.left.name.text === "textContent" && embeddedStyles.has(node.left.expression.getText(program))) {
        checkCss(file, "\n".repeat(line - 1) + node.right.text);
      } else {
        checkCopy(file, line, node.right.text, false);
        checkAssetText(file, line, node.right.text);
      }
    }
    if (ts.isCallExpression(node)) {
      const name = ts.isIdentifier(node.expression) ? node.expression.text : ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : "";
      const arg = node.arguments[0];
      if (literal(arg) && ["tr", "alert", "confirm", "prompt", "toast"].includes(name)) {
        checkCopy(file, lineAt(arg.getStart(program)), arg.text, name === "tr");
      }
      if (name === "setAttribute" && literal(arg) && ["aria-label", "title", "placeholder", "alt"].includes(arg.text) && literal(node.arguments[1])) {
        checkCopy(file, lineAt(node.arguments[1].getStart(program)), node.arguments[1].text, false);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(program);
}

function rgb(value) {
  const named = { white: "#ffffff", black: "#000000" };
  value = named[value.toLowerCase()] ?? value;
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (!hex) return null;
  return (hex.length === 3 ? [...hex].map(c => c + c) : hex.match(/../g)).map(x => parseInt(x, 16));
}

function contrast(fg, bg) {
  const linear = n => (n /= 255) <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  const light = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  const a = light(fg), b = light(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function checkCss(file, source) {
  const ast = postcss.parse(source, { from: file });
  ast.walkRules(rule => {
    const declarations = new Map((rule.nodes ?? []).filter(n => n.type === "decl").map(n => [n.prop, n.value.trim()]));
    const line = rule.source.start.line;
    const fg = declarations.get("color");
    const bg = declarations.get("background-color") ?? declarations.get("background");
    if (fg && bg && rgb(fg) && rgb(bg)) {
      const ratio = contrast(rgb(fg), rgb(bg));
      if (ratio < 4.5) add(file, line, "contrast", "solid-colors-below-4.5", `${rule.selector} (${fg} on ${bg}, ${ratio.toFixed(2)}:1)`);
    }
    const controls = /(^|[\s>,+~])(dialog|input|select|table|a)(?![\w-])/.test(rule.selector) &&
      !/::(?:-moz-range|-webkit-slider)/.test(rule.selector);
    if (controls && bg && !fg && rgb(bg)) {
      add(file, line, "contrast", "verify-inherited-color-on-control", `${rule.selector} (${bg})`, "review");
    }
    const panel = /(?:^|[.#])(?:[\w-]*-)?(?:dialog|panel|card|drawer|modal|badge|pill)$/i.test(rule.selector);
    if (panel && bg && rgb(bg) && ![...declarations.keys()].some(key => key.startsWith("border-image")) &&
        path.basename(file) !== "kenney.css") {
      add(file, line, "asset", "verify-kenney-frame-on-surface", rule.selector, "review");
    }
  });
}

for (const file of entries.sort()) {
  const source = read(file);
  if (file.endsWith(".css")) checkCss(file, source);
  else if (file.endsWith(".html")) {
    checkMarkup(file, source, offset => source.slice(0, offset).split("\n").length, true);
    for (const block of source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
      const before = source.slice(0, block.index + block[0].indexOf(block[1])).split("\n").length - 1;
      checkCss(file, "\n".repeat(before) + block[1]);
    }
  } else checkTypeScript(file, source);
}

findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.rule.localeCompare(b.rule));
const counts = Object.fromEntries(["asset", "i18n", "contrast"].map(category => [
  category, {
    findings: findings.filter(f => f.category === category && f.severity === "finding").length,
    review: findings.filter(f => f.category === category && f.severity === "review").length,
  },
]));
if (args.includes("--json")) console.log(JSON.stringify({ files: entries.length, counts, findings }, null, 2));
else {
  for (const f of findings) console.log(`${f.file}:${f.line} [${f.category}/${f.severity}] ${f.rule} — ${f.value}`);
  console.log(`Scanned ${entries.length} files`);
  for (const [category, n] of Object.entries(counts)) console.log(`  ${category}: ${n.findings} findings, ${n.review} to verify in browser`);
}
if (args.includes("--strict") && findings.some(f => f.severity === "finding")) process.exitCode = 1;
