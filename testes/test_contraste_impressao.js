const assert = require("assert");
const { chromium, novaPagina, entrar, criarMock } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 12).join("\n      ")); } }
const mkS = (cod, mes, dia, desc, cat, valor) => ({ codigo: cod, ano: 2026, mes, data: `2026-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`, descricao: desc, categoria: cat, forma_pagamento: "PIX", valor, responsavel: "Rodrigo", observacao: null, comprovante_url: null, origem_aba: "painel", origem_linha: null, excluido_em: null });
function montar() {
  const M = criarMock();
  [8, 9, 10].forEach(m => M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 2000 + m * 10, saidas: 800 + m * 5, saldo: 1200, saldo_acumulado: 1200 }));
  [8, 9, 10].forEach(m => M.d.entradas.push({ ano: 2026, mes: m, semana: 1, culto: "Domingo", tipo: "dizimo", valor: 1500 }, { ano: 2026, mes: m, semana: 1, culto: "Domingo", tipo: "oferta", valor: 300 }, { ano: 2026, mes: m, semana: 1, culto: "PIX", tipo: "pix_cora", valor: 500 }));
  [9, 10].forEach(m => M.d.saidas.push(mkS("R" + m, m, 5, "Repasse", "Dízimo Aliança", 350), mkS("F" + m, m, 6, "Salário Maria", "Funcionários", 450), mkS("L" + m, m, 8, "Conta de luz", "Utilidades", 200)));
  M.d.funcionarios.push({ id: "f1", nome: "Maria", vinculo: "clt", recebe_alimentacao: true, recebe_transporte: true, ativo: true });
  [9, 10].forEach(m => M.d.folha_mensal.push({ ano: 2026, funcionario_id: "f1", mes: m, salario: 2000, aux_alimentacao: 500, transporte: 300, total: 3000, vales: 0, saldo: 3000, parte_13: 100, ferias: 50, ajuda: 0 }));
  return M;
}
const JS = () => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const mix = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const fundo = el => { const pilha = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); const bg = parse(cs.backgroundColor); if (cs.backgroundImage !== "none" && /gradient/.test(cs.backgroundImage)) { pilha.push({ grad: true }); break; } if (bg && bg.a > 0) { pilha.push(bg); if (bg.a >= 1) break; } } let base = { r: 255, g: 255, b: 255, a: 1 }; for (let i = pilha.length - 1; i >= 0; i--) { if (pilha[i].grad) return null; base = mix(pilha[i], base); } return base; };
  const out = [];
  const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const vistos = new Set();
  while (walker.nextNode()) {
    const t = walker.currentNode; const txt = t.textContent.trim(); if (!txt) continue; const el = t.parentElement; if (!el || !vis(el)) continue; if (el.closest("script,style,canvas,svg,option,select")) continue;
    if (el.closest(".val-oculto")) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; if (op < 0.05) continue;
    const cs = getComputedStyle(el); const fg = parse(cs.color); const bg = fundo(el); if (!fg || !bg) continue;
    const fgm = fg.a < 1 ? mix(fg, bg) : fg; const L1 = lum(fgm), L2 = lum(bg); const ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const px = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 700; const grande = px >= 24 || (px >= 18.66 && bold);
    const min = grande ? 3 : 4.5; if (ratio >= min) continue;
    const sel = el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "");
    const k = sel + "|" + cs.color + "|" + JSON.stringify(bg); if (vistos.has(k)) continue; vistos.add(k);
    out.push({ sel, txt: txt.slice(0, 40), cor: cs.color, fundo: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`, razao: +ratio.toFixed(2), min, px });
  }
  return out;
};

(async () => {
  const browser = await chromium.launch(); console.log("Contraste (WCAG AA) e impressão");
  const M = montar(); const { page, erros } = await novaPagina(browser, M);
  await teste("login: nenhum texto abaixo de 4,5:1", async () => { const r = await page.evaluate(JS); assert.deepStrictEqual(r, []); });
  await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.click('.ano-card[data-ano="2026"]');
  await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state"));
  await page.evaluate(() => { visivel = true; pintarOlho(); aplicarOcultamento(); });
  for (const a of ["ano", "geral", "entrada", "saida", "folha", "conferencia", "relatorio"]) {
    await teste("aba " + a + ": nenhum texto abaixo do contraste mínimo (4,5:1; 3:1 para texto grande)", async () => {
      await page.evaluate(x => { MES = "Despesas Outubro"; document.getElementById("mesSelect").value = MES; trocarAba(x); }, a); await page.waitForTimeout(800);
      const r = await page.evaluate(JS); assert.deepStrictEqual(r.map(i => i.razao + " " + i.sel + " " + i.txt), []);
    });
  }
  await teste("impressão do relatório: menu e barra de cima somem, folha A4 com margem, cabeçalho da igreja aparece", async () => {
    await page.evaluate(() => { MES = "Despesas Outubro"; trocarAba("relatorio"); }); await page.waitForTimeout(800);
    await page.emulateMedia({ media: "print" });
    const r = await page.evaluate(() => ({ side: getComputedStyle(document.querySelector(".sidebar")).display, top: getComputedStyle(document.querySelector(".topbar")).display, cab: getComputedStyle(document.querySelector(".rel-print-header")).display, btn: getComputedStyle(document.querySelector("#btnImprimirRel")).display }));
    assert.deepStrictEqual(r, { side: "none", top: "none", cab: "block", btn: "none" });
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true }); assert.ok(pdf.length > 5000);
    const n = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length; assert.ok(n >= 1 && n <= 3, "páginas: " + n);
    await page.emulateMedia({ media: "screen" });
  });
  await teste("impressão: os 3 cartões do mês ficam lado a lado (entradas, saídas, saldo)", async () => {
    await page.emulateMedia({ media: "print" });
    const cols = await page.evaluate(() => getComputedStyle(document.querySelector(".hero-finance")).gridTemplateColumns.split(" ").length); assert.strictEqual(cols, 3);
    await page.emulateMedia({ media: "screen" });
  });
  await teste("botão Imprimir com valores ocultos: pergunta; se cancelar, não imprime e continua oculto", async () => {
    await page.evaluate(() => { visivel = false; aplicarOcultamento(); window.__imp = 0; window.print = () => { window.__imp++; window.dispatchEvent(new Event("afterprint")); }; });
    page.once("dialog", d => d.dismiss()); await page.click("#btnImprimirRel");
    assert.strictEqual(await page.evaluate(() => window.__imp), 0); assert.strictEqual(await page.evaluate(() => visivel), false);
  });
  await teste("se aceitar: imprime com os valores à mostra e volta a ocultar depois", async () => {
    await page.evaluate(() => { window.print = () => { window.__imp++; window.__visNaImpressao = visivel; window.__borradosNaImpressao = document.querySelectorAll(".val-oculto").length; window.dispatchEvent(new Event("afterprint")); }; });
    page.once("dialog", d => d.accept()); await page.click("#btnImprimirRel");
    assert.strictEqual(await page.evaluate(() => window.__imp), 1); assert.strictEqual(await page.evaluate(() => window.__visNaImpressao), true); assert.strictEqual(await page.evaluate(() => window.__borradosNaImpressao), 0);
    assert.strictEqual(await page.evaluate(() => visivel), false); assert.ok(await page.$$eval(".val-oculto", e => e.length > 0));
  });
  await teste("valores já visíveis: imprime direto, sem perguntar", async () => {
    await page.evaluate(() => { visivel = true; aplicarOcultamento(); }); let perguntou = false; page.once("dialog", d => { perguntou = true; d.dismiss(); });
    await page.click("#btnImprimirRel"); assert.strictEqual(perguntou, false); assert.strictEqual(await page.evaluate(() => window.__imp), 2);
  });
  await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });

  const mkC = (id, d, v, val, x = {}) => ({ id, descricao: d, vencimento: v, valor: val, ano: +v.slice(0, 4), mes: +v.slice(5, 7), forma: "BOLETO", grupo: "igreja", pago: false, pago_em: null, observacao: "parcela 2 de 5", excluido_em: null, origem: "manual", ...x });
  const montarContas = () => { const C = criarMock(); C.d.resumo_mensal.push({ ano: 2026, mes: 10, entradas: 2000, saidas: 800, saldo: 1200, saldo_acumulado: 1200 });
    C.d.contas.push(mkC("1", "Aluguel", "2026-12-01", 4000, { pago: true, pago_em: "2026-12-01", forma: "PIX" }), mkC("2", "Light", "2026-12-04", 2491.33, { grupo: "outras" }), mkC("3", "Água", "2026-12-10", null), mkC("4", "Seguro", "2026-12-14", 723.58), mkC("5", "Internet", "2026-12-28", 150, { grupo: "outras" }), mkC("6", "Parcela carro", "2026-11-20", 500, { grupo: "outras" })); return C; };
  const RELOGIO = `(()=>{const R=Date,off=new R("2026-12-10T10:00:00").getTime()-R.now();class D extends R{constructor(...a){if(a.length===0)super(R.now()+off);else super(...a);}static now(){return R.now()+off;}}window.Date=D;})();`;
  await teste("Contas (tela, janelas e card do início): nenhum texto abaixo do contraste mínimo", async () => {
    const C = montarContas(); const r2 = await novaPagina(browser, C, { data: RELOGIO }); await entrar(r2.page); await r2.page.waitForSelector(".ano-card");
    await r2.page.evaluate(() => { visivel = true; pintarOlho(); aplicarOcultamento(); }); await r2.page.waitForFunction(() => document.getElementById("homeCtVencN") && document.getElementById("homeCtVencN").textContent !== "…");
    const ach = async rot => { const r = await r2.page.evaluate(JS); assert.deepStrictEqual(r.map(i => i.razao + " " + i.sel + " " + i.txt), [], rot); };
    await ach("card do início"); await r2.page.evaluate(() => abrirContas()); await r2.page.waitForSelector("#ctTabela"); await r2.page.waitForTimeout(600); await ach("tela de contas");
    for (const f of ["abrirContaModal()", "ctPagarAbrir('3')", "abrirImportarContas()"]) { await r2.page.evaluate(x => eval(x), f); await r2.page.waitForTimeout(300); await ach(f); await r2.page.keyboard.press("Escape"); }
    assert.deepStrictEqual(r2.erros, []); await r2.ctx.close();
  });
  const montarEnv = () => { const C = criarMock(); C.d.resumo_mensal.push({ ano: 2026, mes: 10, entradas: 2000, saidas: 800, saldo: 1200, saldo_acumulado: 1200 });
    [[2026, 11, 10, 120, 15], [2026, 11, 25, 80, 4], [2026, 11, 50, 40, 0], [2026, 11, 100, 20, 6], [2026, 12, 10, 100, null], [2026, 12, 25, 80, null]].forEach(([ano, mes, v, e, s]) => C.d.envelopes_mensal.push({ ano, mes, valor_envelope: v, escritos: e, sobra: s })); return C; };
  await teste("Envelopes (tela, janela e card do início): nenhum texto abaixo do contraste mínimo", async () => {
    const r2 = await novaPagina(browser, montarEnv(), { data: RELOGIO }); await entrar(r2.page); await r2.page.waitForSelector(".ano-card");
    await r2.page.waitForFunction(() => /Mês atual/.test((document.getElementById("homeEnvTitulo") || {}).textContent || ""));
    const ach = async rot => { const r = await r2.page.evaluate(JS); assert.deepStrictEqual(r.map(i => i.razao + " " + i.sel + " " + i.txt), [], rot); };
    await ach("card do início"); await r2.page.evaluate(() => abrirEnvelopes()); await r2.page.waitForSelector("#envTabela"); await r2.page.waitForTimeout(600); await ach("tela de envelopes");
    await r2.page.evaluate(() => abrirEnvelopeModal(11)); await r2.page.waitForTimeout(300); await ach("janela de anotar"); await r2.page.keyboard.press("Escape");
    assert.deepStrictEqual(r2.erros, []); await r2.ctx.close();
  });
  await browser.close(); console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
