// Simulador mínimo do Supabase para testar o painel (somente leitura).
const { chromium } = require("playwright");
const fs = require("fs");
const HTML = process.env.HTML_PATH || require("path").join(__dirname, "..", "index.html");
const CHART = fs.readFileSync(__dirname + "/node_modules/chart.js/dist/chart.umd.js", "utf8");
const SB = "https://cmrnwtfvjoztwcbzdnmc.supabase.co";
const IGREJA = "igreja-1";
function criarMock() {
  return { papel: "admin", d: { resumo_mensal: [], conferencia_mensal: [], saidas: [], entradas: [], entradas_semanas: [], funcionarios: [], folha_mensal: [], vales: [], categorias: [], igrejas: [{ inicio_controle: "2026-06-01" }] }, naoTratados: [] };
}
const json = (st, body) => ({ status: st, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
function filtrar(rows, q) {
  return rows.filter(r => { for (const [k, v] of q) { if (["select", "order", "limit", "offset"].includes(k)) continue; const m = /^eq\.(.*)$/.exec(v); if (m && r[k] !== undefined && String(r[k]) !== m[1]) return false; if (v === "is.null" && r[k] != null) return false; } return true; });
}
function handler(M) {
  return async route => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname;
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (p === "/auth/v1/token") return route.fulfill(json(200, { access_token: "tk", refresh_token: "rf", expires_in: 3600, user: { email: "rodrigo.digofq@gmail.com" } }));
    if (p === "/auth/v1/logout") return route.fulfill(json(204, {}));
    const m = /^\/rest\/v1\/([^/]+)$/.exec(p);
    if (m && req.method() === "GET") {
      const tab = m[1];
      if (tab === "usuarios_autorizados") return route.fulfill(json(200, [{ email: "rodrigo.digofq@gmail.com", nome: "Rodrigo", papel: M.papel, igreja_id: IGREJA }]));
      if (tab in M.d) return route.fulfill(json(200, filtrar(M.d[tab], u.searchParams)));
      M.naoTratados.push(tab); return route.fulfill(json(200, []));
    }
    M.naoTratados.push(req.method() + " " + p); return route.fulfill(json(200, []));
  };
}
async function novaPagina(browser, M, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 900 }, locale: "pt-BR", reducedMotion: "reduce" });
  const page = await ctx.newPage(); const erros = [];
  page.on("pageerror", e => erros.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erros.push("console: " + m.text()); });
  for (const h of ["https://cdnjs.cloudflare.com/**", "https://cdn.jsdelivr.net/**"]) await page.route(h, r => r.fulfill({ contentType: "application/javascript", body: CHART }));
  await page.route("https://fonts.googleapis.com/**", r => r.fulfill({ contentType: "text/css", body: "" }));
  await page.route(SB + "/**", handler(M));
  await page.route("https://script.google.com/**", r => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "{}" }));
  if (opts.data) await page.addInitScript(opts.data);
  await page.goto("file://" + HTML);
  return { page, ctx, erros };
}
async function entrar(page) { await page.fill("#emailInput", "rodrigo.digofq@gmail.com"); await page.fill("#senhaInput", "SenhaCorreta#2026"); await page.click("#loginBtn"); }
module.exports = { chromium, criarMock, novaPagina, entrar, IGREJA };
