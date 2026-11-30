#!/usr/bin/env node
/**
 * serve-ranking-pja.js — servidor local para ver a página do ranking PJA
 * (`ranking-pja/`) como na Vercel: a pasta na raiz e `/data/*` lido de
 * `public/data/` (lá é um rewrite para golf-fpg.vercel.app/data). O Vite não
 * serve bem esta página (os módulos inline ficam presos no html-proxy).
 *
 *   node scripts/serve-ranking-pja.js [porta]     (por omissão 5321)
 *   → http://localhost:5321/  ·  http://localhost:5321/#provas
 */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const PAGINA = path.join(ROOT, "ranking-pja");
const DADOS = path.join(ROOT, "public", "data");
const PORTA = Number(process.argv[2]) || 5321;
const TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

http.createServer((req, res) => {
  let u = decodeURIComponent(String(req.url || "/").split("?")[0]);
  const dados = u.startsWith("/data/");
  const base = dados ? DADOS : PAGINA;
  if (u === "/") u = "/index.html";
  const f = path.resolve(base, "." + (dados ? u.slice("/data".length) : u));
  if (!f.startsWith(base)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f, (e, b) => {
    if (e) { res.writeHead(404, { "Content-Type": "text/plain" }); res.end("404"); return; }
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(b);
  });
}).listen(PORTA, () => console.log(`ranking-pja em http://localhost:${PORTA}/`));
