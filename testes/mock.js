// Simulador mínimo do Supabase para testar o painel (somente leitura).
const { chromium } = require("playwright");
const fs = require("fs");
const HTML = process.env.HTML_PATH || require("path").join(__dirname, "..", "index.html");
const EXCELJS = fs.existsSync(__dirname + "/node_modules/exceljs/dist/exceljs.min.js") ? fs.readFileSync(__dirname + "/node_modules/exceljs/dist/exceljs.min.js", "utf8") : "window.ExcelJS = undefined;";
const CHART = fs.readFileSync(__dirname + "/node_modules/chart.js/dist/chart.umd.js", "utf8");
const SB = "https://cmrnwtfvjoztwcbzdnmc.supabase.co";
const IGREJA = "igreja-1";
function criarMock() {
  return { papel: "admin", chamadas: [], equipe: [{ email: "rodrigo.digofq@gmail.com", nome: "Rodrigo", papel: "admin", ativo: true }], d: { resumo_mensal: [], conferencia_mensal: [], saidas: [], entradas: [], entradas_semanas: [], funcionarios: [], folha_mensal: [], vales: [], parametros_folha: [], dias_trabalhados: [], contas: [], envelopes_mensal: [], categorias: [], igrejas: [{ inicio_controle: "2026-06-01" }] }, naoTratados: [] };
}
const json = (st, body) => ({ status: st, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
// Regras do banco que o painel espera (o banco real confere de novo): leitura não grava; lançador não exclui nem mexe em mês fechado.
const erro = (st, message) => json(st, { message });
const mesFechado = (M, ano, mes) => M.d.conferencia_mensal.some(c => (c.ano === undefined || c.ano === ano) && c.mes === mes && c.saldo_real != null);
const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
// Mesmas regras de validação do banco (migracao_contas.sql, função _conta_limpar)
function contaLimpar(p) {
  const d = String(p.descricao || "").replace(/\s+/g, " ").trim(); if (!d) return "Informe o nome da conta"; if (d.length > 120) return "Nome muito longo";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.vencimento || "") || isNaN(Date.parse(p.vencimento))) return "Vencimento inválido";
  if (p.valor != null && !(Number(p.valor) > 0 && /^[0-9]{1,9}(\.[0-9]{1,2})?$/.test(String(p.valor)))) return "Valor inválido";
  if (!["BOLETO", "PIX", "OUTRO"].includes(p.forma)) return "Forma inválida"; if (!["igreja", "outras"].includes(p.grupo)) return "Grupo inválido";
  const o = String(p.observacao || "").replace(/\s+/g, " ").trim(); if (o.length > 300) return "Observação muito longa";
  return { descricao: d, valor: p.valor == null ? null : Number(p.valor), vencimento: p.vencimento, forma: p.forma, grupo: p.grupo, observacao: o || null };
}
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
  salvar_conta(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão para mexer nas contas"); const p = b.p, c = contaLimpar(p); if (typeof c === "string") return erro(400, c);
    let l = p.id ? M.d.contas.find(x => x.id === p.id) : null; if (p.id && !l) return erro(404, "Conta não encontrada"); const novo = !l;
    if (!l) { l = { id: "c" + (M.d.contas.length + 1), pago: false, pago_em: null, excluido_em: null, origem: "manual" }; M.d.contas.push(l); }
    Object.assign(l, c, { ano: +c.vencimento.slice(0, 4), mes: +c.vencimento.slice(5, 7) }); return json(200, { id: l.id, ano: l.ano, mes: l.mes, novo });
  },
  marcar_conta_paga(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão para mexer nas contas"); const l = M.d.contas.find(x => x.id === b.p_id && !x.excluido_em); if (!l) return erro(404, "Conta não encontrada");
    if (b.p_pago) { if (l.valor == null && b.p_valor == null) return erro(400, "Informe o valor pago"); if (b.p_valor != null) l.valor = b.p_valor; l.pago = true; l.pago_em = b.p_data || "2026-12-05"; } else { l.pago = false; l.pago_em = null; }
    return json(200, { id: l.id, pago: l.pago, pago_em: l.pago_em, valor: l.valor });
  },
  excluir_conta(M, b) { if (M.papel !== "admin") return erro(403, "Sem permissão para mexer nas contas"); const l = M.d.contas.find(x => x.id === b.p_id && !x.excluido_em); if (!l) return erro(404, "Conta não encontrada"); l.excluido_em = "2026-12-05T12:00:00Z"; return json(200, { id: l.id }); },
  salvar_contas_lote(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão para mexer nas contas"); const lista = b.p.contas || []; if (!lista.length || lista.length > 300) return erro(400, "Envie de 1 a 300 contas");
    const novas = []; let ign = 0;
    for (let i = 0; i < lista.length; i++) {
      const c = contaLimpar(lista[i]); if (typeof c === "string") return erro(400, "Linha " + (i + 1) + ": " + c);
      const igual = x => !x.excluido_em && x.descricao.toLowerCase() === c.descricao.toLowerCase() && x.vencimento === c.vencimento;
      if (M.d.contas.some(igual) || novas.some(igual)) { ign++; continue; }
      novas.push(Object.assign({ id: "c" + (M.d.contas.length + novas.length + 1), pago: !!lista[i].pago, pago_em: lista[i].pago ? c.vencimento : null, excluido_em: null, origem: b.p.origem, ano: +c.vencimento.slice(0, 4), mes: +c.vencimento.slice(5, 7) }, c));
    }
    M.d.contas.push(...novas); return json(200, { criadas: novas.length, ignoradas: ign });
  },
  salvar_envelopes_mes(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão para mexer nos envelopes"); const p = b.p || {};
    if (!/^\d{4}$/.test(String(p.ano)) || p.ano < 2000 || p.ano > 2100) return erro(400, "Ano inválido"); if (!/^\d{1,2}$/.test(String(p.mes)) || p.mes < 1 || p.mes > 12) return erro(400, "Mês inválido");
    if (!Array.isArray(p.itens) || p.itens.length < 1 || p.itens.length > 10) return erro(400, "Informe de 1 a 10 valores de envelope");
    const vistos = [], novos = [];
    for (const it of p.itens) {
      if (!/^\d{1,6}$/.test(String(it.valor)) || +it.valor < 1) return erro(400, "Valor do envelope inválido"); if (vistos.includes(+it.valor)) return erro(400, "Valor de envelope repetido: R$ " + it.valor); vistos.push(+it.valor);
      if (!/^\d{1,7}$/.test(String(it.escritos)) || +it.escritos > 1e6) return erro(400, "Escritos do envelope de R$ " + it.valor + ": informe um número inteiro de 0 a 1.000.000");
      const vz = it.sobra === null || it.sobra === undefined || it.sobra === ""; if (!vz && (!/^\d{1,7}$/.test(String(it.sobra)) || +it.sobra > 1e6)) return erro(400, "Sobra do envelope de R$ " + it.valor + ": informe um número inteiro de 0 a 1.000.000 (ou deixe vazio)");
      novos.push({ ano: +p.ano, mes: +p.mes, valor_envelope: +it.valor, escritos: +it.escritos, sobra: vz ? null : +it.sobra });
    }
    const antes = M.d.envelopes_mensal.filter(x => x.ano === +p.ano && x.mes === +p.mes).length;
    M.d.envelopes_mensal = M.d.envelopes_mensal.filter(x => !(x.ano === +p.ano && x.mes === +p.mes)).concat(novos); return json(200, { ano: +p.ano, mes: +p.mes, itens: novos.length, novo: antes === 0 });
  },
  excluir_envelopes_mes(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão para mexer nos envelopes"); const n = M.d.envelopes_mensal.filter(x => x.ano === b.p_ano && x.mes === b.p_mes).length; if (!n) return erro(400, "Não há anotações de envelopes nesse mês");
    M.d.envelopes_mensal = M.d.envelopes_mensal.filter(x => !(x.ano === b.p_ano && x.mes === b.p_mes)); return json(200, { ano: b.p_ano, mes: b.p_mes });
  },
  listar_equipe(M) { return M.papel === "admin" ? json(200, M.equipe) : erro(403, "Sem permissão"); },
  salvar_usuario(M, b) {
    if (M.papel !== "admin") return erro(403, "Sem permissão"); const p = b.p; let u = M.equipe.find(x => x.email === p.email); const novo = !u; if (!u) { u = { email: p.email }; M.equipe.push(u); }
    Object.assign(u, { nome: p.nome, papel: p.papel, ativo: p.ativo }); return json(200, { email: u.email, nome: u.nome, novo });
  }
};

function filtrar(rows, q) {
  return rows.filter(r => { for (const [k, v] of q) { if (["select", "order", "limit", "offset"].includes(k)) continue; const m = /^eq\.(.*)$/.exec(v); if (m && r[k] !== undefined && String(r[k]) !== m[1]) return false; if (v === "is.null" && r[k] != null) return false; const o = /^(lt|lte|gte|gt)\.(.*)$/.exec(v); if (o && r[k] != null) { const a = String(r[k]), b = o[2]; if (o[1] === "lt" && !(a < b)) return false; if (o[1] === "lte" && !(a <= b)) return false; if (o[1] === "gte" && !(a >= b)) return false; if (o[1] === "gt" && !(a > b)) return false; } } return true; });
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
      if ((tab === "contas" || tab === "envelopes_mensal") && M.papel !== "admin") return route.fulfill(json(200, []));
      if (tab === "contas" || tab === "envelopes_mensal") { const cs = (u.searchParams.get("order") || "").split(",").filter(Boolean), l = filtrar(M.d[tab], u.searchParams).slice(); l.sort((x, y) => { for (const k of cs) { if (x[k] < y[k]) return -1; if (x[k] > y[k]) return 1; } return 0; }); return route.fulfill(json(200, l)); }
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
