// Simulador mínimo do Supabase para testar o painel (somente leitura).
const { chromium } = require("playwright");
const fs = require("fs");
const HTML = process.env.HTML_PATH || require("path").join(__dirname, "..", "index.html");
const EXCELJS = fs.existsSync(__dirname + "/node_modules/exceljs/dist/exceljs.min.js") ? fs.readFileSync(__dirname + "/node_modules/exceljs/dist/exceljs.min.js", "utf8") : "window.ExcelJS = undefined;";
const CHART = fs.readFileSync(__dirname + "/node_modules/chart.js/dist/chart.umd.js", "utf8");
const SB = "https://cmrnwtfvjoztwcbzdnmc.supabase.co";
const IGREJA = "igreja-1";
function criarMock() {
  return { papel: "admin", chamadas: [], equipe: [{ email: "rodrigo.digofq@gmail.com", nome: "Rodrigo", papel: "admin", ativo: true }], d: { resumo_mensal: [], conferencia_mensal: [], saidas: [], entradas: [], entradas_semanas: [], funcionarios: [], folha_mensal: [], vales: [], parametros_folha: [], dias_trabalhados: [], categorias: [], igrejas: [{ inicio_controle: "2026-06-01" }] }, naoTratados: [] };
}
const json = (st, body) => ({ status: st, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
// Regras do banco que o painel espera (o banco real confere de novo): leitura não grava; lançador não exclui nem mexe em mês fechado.
const erro = (st, message) => json(st, { message });
const mesFechado = (M, ano, mes) => M.d.conferencia_mensal.some(c => (c.ano === undefined || c.ano === ano) && c.mes === mes && c.saldo_real != null);
const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const RPCS = {
  salvar_despesa(M, b) {
    if (M.papel === "leitura") return erro(403, "Sem permissão"); const p = b.p; const ano = +p.data.slice(0, 4), mes = +p.data.slice(5, 7);
    if (M.papel !== "admin" && mesFechado(M, ano, mes)) return erro(400, "O mês de " + NOMES_MES[mes - 1] + " já foi fechado: só o administrador pode lançar nele.");
    let linha = p.codigo ? M.d.saidas.find(r => r.codigo === p.codigo) : null;
    if (p.codigo && !linha) return erro(404, "Despesa não encontrada");
    if (!linha) { linha = { codigo: "N" + (M.d.saidas.length + 1000), origem_aba: "painel", origem_linha: null, excluido_em: null }; M.d.saidas.push(linha); }
    Object.assign(linha, { ano, mes, data: p.data, descricao: p.descricao, categoria: p.categoria, forma_pagamento: p.forma_pagamento, valor: p.valor, responsavel: p.responsavel, observacao: p.observacao, comprovante_url: p.comprovante_url });
    return json(200, { codigo: linha.codigo, ano, mes, valor: p.valor });
  },
  excluir_despesa(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão"); const l = M.d.saidas.find(r => r.codigo === b.p_codigo); if (!l) return erro(404, "Despesa não encontrada");
    l.excluido_em = "2026-12-04T12:00:00Z"; return json(200, { codigo: l.codigo });
  },
  salvar_semana_entradas(M, b) {
    if (M.papel === "leitura") return erro(403, "Sem permissão");
    if (M.papel !== "admin" && mesFechado(M, b.p_ano, b.p_mes)) return erro(400, "O mês de " + NOMES_MES[b.p_mes - 1] + " já foi fechado: só o administrador pode lançar nele.");
    M.d.entradas = M.d.entradas.filter(r => !(r.ano === b.p_ano && r.mes === b.p_mes && r.semana === b.p_semana));
    b.p_linhas.forEach(l => M.d.entradas.push({ ano: b.p_ano, mes: b.p_mes, semana: b.p_semana, culto: l.culto, tipo: l.tipo, valor: l.valor }));
    M.d.entradas_semanas = M.d.entradas_semanas.filter(r => !(r.ano === b.p_ano && r.mes === b.p_mes && r.semana === b.p_semana)); M.d.entradas_semanas.push({ ano: b.p_ano, mes: b.p_mes, semana: b.p_semana, periodo: b.p_periodo });
    return json(200, { total: b.p_linhas.reduce((s, l) => s + l.valor, 0) });
  },
  excluir_semana_entradas(M, b) { if (M.papel !== "admin") return erro(403, "Sem permissão"); M.d.entradas = M.d.entradas.filter(r => !(r.ano === b.p_ano && r.mes === b.p_mes && r.semana === b.p_semana)); return json(200, { ok: true }); },
  salvar_funcionario(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão"); const p = b.p; let f = p.id ? M.d.funcionarios.find(x => x.id === p.id) : null;
    if (!f) { f = { id: "f" + (M.d.funcionarios.length + 1) }; M.d.funcionarios.push(f); }
    Object.assign(f, { nome: p.nome, vinculo: p.vinculo, recebe_alimentacao: p.recebe_alimentacao, recebe_transporte: p.recebe_transporte, ativo: p.ativo }); return json(200, { id: f.id, nome: f.nome });
  },
  salvar_folha_mes(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão"); const p = b.p;
    M.d.folha_mensal = M.d.folha_mensal.filter(r => !(r.ano === p.ano && r.mes === p.mes)); M.d.vales = M.d.vales.filter(r => !(r.ano === p.ano && r.mes === p.mes));
    p.pessoas.forEach(x => {
      const vales = Math.round(x.vales.reduce((s, v) => s + v.valor, 0) * 100) / 100, total = Math.round((x.salario + x.aux_alimentacao + x.transporte) * 100) / 100;
      M.d.folha_mensal.push({ ano: p.ano, funcionario_id: x.funcionario_id, mes: p.mes, salario: x.salario, aux_alimentacao: x.aux_alimentacao, transporte: x.transporte, total, vales, saldo: Math.round((total - vales) * 100) / 100, parte_13: x.parte_13, ferias: x.ferias, ajuda: x.ajuda });
      x.vales.forEach(v => M.d.vales.push({ ano: p.ano, mes: p.mes, funcionario_id: x.funcionario_id, data: v.data || null, valor: v.valor }));
    });
    if (p.dias_beneficio !== "" && p.dias_beneficio != null) { const by = p.mes === 12 ? p.ano + 1 : p.ano, bm = p.mes === 12 ? 1 : p.mes + 1; M.d.dias_trabalhados = M.d.dias_trabalhados.filter(r => !(r.ano === by && r.mes === bm)); M.d.dias_trabalhados.push({ ano: by, mes: bm, dias: p.dias_beneficio }); }
    return json(200, { pessoas: p.pessoas.length });
  },
  excluir_folha_mes(M, b) { if (M.papel !== "admin") return erro(403, "Sem permissão"); M.d.folha_mensal = M.d.folha_mensal.filter(r => !(r.ano === b.p_ano && r.mes === b.p_mes)); M.d.vales = M.d.vales.filter(r => !(r.ano === b.p_ano && r.mes === b.p_mes)); return json(200, { ok: true }); },
  salvar_parametros_folha(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão"); const p = b.p; M.d.parametros_folha = (M.d.parametros_folha || []).filter(r => r.ano !== p.ano); M.d.parametros_folha.push({ ano: p.ano, valor_dia_alimentacao: p.valor_dia_alimentacao, valor_dia_transporte: p.valor_dia_transporte }); return json(200, { ok: true });
  },
  listar_equipe(M) { return M.papel === "admin" ? json(200, M.equipe) : erro(403, "Sem permissão"); },
  salvar_usuario(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão"); const p = b.p; let u = M.equipe.find(x => x.email === p.email); const novo = !u; if (!u) { u = { email: p.email }; M.equipe.push(u); }
    Object.assign(u, { nome: p.nome, papel: p.papel, ativo: p.ativo }); return json(200, { email: u.email, nome: u.nome, novo });
  }
};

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
    if (m && req.method() === "POST" && m[1] === "fechamentos") {
      if (M.papel !== "admin") return route.fulfill(erro(403, "Sem permissão")); const b = JSON.parse(req.postData() || "{}"); M.chamadas.push({ nome: "fechamentos", corpo: b });
      const primeiro = !M.d.conferencia_mensal.some(c => c.saldo_real != null); let c = M.d.conferencia_mensal.find(x => x.mes === b.mes); if (!c) { c = { ano: b.ano, mes: b.mes }; M.d.conferencia_mensal.push(c); }
      Object.assign(c, { saldo_real: b.saldo_real, observacao: b.observacao, saldo_acumulado: b.saldo_real, diferenca: 0, variacao_no_mes: 0, primeiro_fechamento: primeiro }); return route.fulfill(json(200, [c]));
    }
    const r = /^\/rest\/v1\/rpc\/([^/]+)$/.exec(p);
    if (r && req.method() === "POST") { let corpo = {}; try { corpo = JSON.parse(req.postData() || "{}"); } catch (e) { } M.chamadas.push({ nome: r[1], corpo }); if (RPCS[r[1]]) return route.fulfill(RPCS[r[1]](M, corpo)); return route.fulfill(json(200, {})); }
    M.naoTratados.push(req.method() + " " + p); return route.fulfill(json(200, []));
  };
}
async function novaPagina(browser, M, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 900 }, locale: "pt-BR", reducedMotion: "reduce" });
  const page = await ctx.newPage(); const erros = [];
  page.on("pageerror", e => erros.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erros.push("console: " + m.text()); });
  for (const h of ["https://cdnjs.cloudflare.com/**", "https://cdn.jsdelivr.net/**"]) await page.route(h, r => r.fulfill({ contentType: "application/javascript", body: CHART }));
  // o Playwright dá prioridade à rota registrada por último: o ExcelJS vem depois da regra geral
  for (const h of ["https://cdnjs.cloudflare.com/ajax/libs/exceljs/**", "https://cdn.jsdelivr.net/npm/exceljs@**"]) await page.route(h, r => r.fulfill({ contentType: "application/javascript", body: EXCELJS }));
  await page.route("https://fonts.googleapis.com/**", r => r.fulfill({ contentType: "text/css", body: "" }));
  await page.route(SB + "/**", handler(M));
  await page.route("https://script.google.com/**", r => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "{}" }));
  if (opts.data) await page.addInitScript(opts.data);
  await page.goto("file://" + HTML);
  return { page, ctx, erros };
}
async function entrar(page) { await page.fill("#emailInput", "rodrigo.digofq@gmail.com"); await page.fill("#senhaInput", "SenhaCorreta#2026"); await page.click("#loginBtn"); }
module.exports = { chromium, criarMock, novaPagina, entrar, IGREJA };
