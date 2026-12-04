const assert = require("assert");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 4).join("\n      ")); } }
const dinheiro = v => "R$ " + Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mkS = (cod, mes, dia, desc, cat, valor) => ({ codigo: cod, ano: 2026, mes, data: `2026-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`, descricao: desc, categoria: cat, forma_pagamento: "PIX", valor, responsavel: "Rodrigo", observacao: null, comprovante_url: null, origem_aba: "painel", origem_linha: null, excluido_em: null });
const mkE = (mes, valor) => ({ ano: 2026, mes, semana: 1, culto: "Domingo", tipo: "dizimo", valor });
function montar() {
  const M = criarMock();
  [8, 9, 10].forEach(m => M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 1000, saidas: 500, saldo: 500, saldo_acumulado: 500 }));
  M.d.entradas.push(mkE(8, 1000), mkE(9, 2000), mkE(10, 2000));
  M.d.saidas.push(mkS("S1", 9, 5, "Repasse", "Dízimo Aliança", 100), mkS("O1", 10, 5, "Repasse", "Dízimo Aliança", 350), mkS("O2", 10, 6, "Salário Maria", "Funcionários", 2800), mkS("S2", 9, 6, "Salário Maria", "Funcionários", 3000), mkS("O3", 10, 8, "Aluguel", "Aluguel", 500));
  M.d.funcionarios.push({ id: "f1", nome: "Maria", vinculo: "clt", recebe_alimentacao: true, recebe_transporte: true, ativo: true });
  [8, 9, 10].forEach(m => M.d.folha_mensal.push({ ano: 2026, funcionario_id: "f1", mes: m, salario: 2000, aux_alimentacao: 500, transporte: 300, total: 3000, vales: 0, saldo: 3000, parte_13: 0, ferias: 0, ajuda: 0 }));
  return M;
}
const fake = (y, m, d) => `window.__D0 = Date; window.Date = class extends window.__D0 { constructor(...a) { a.length ? super(...a) : super(${y}, ${m - 1}, ${d}); } };`;
async function irMes(page, nome) { await page.evaluate(n => { MES = "Despesas " + n; document.getElementById("mesSelect").value = MES; trocarAba("geral"); }, nome); await page.waitForTimeout(500); }
async function abrir(page) { await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.click('.ano-card[data-ano="2026"]'); await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state")); }
const linha = (page, tab, nome) => page.$$eval(`#${tab} tbody tr`, (trs, n) => { const t = trs.find(r => r.querySelector("td").innerText.trim().startsWith(n)); return t ? [...t.querySelectorAll("td")].map(x => x.innerText.replace(/\s+/g, " ").trim()) : null; }, nome);
(async () => {
  const browser = await chromium.launch();
  console.log("Devido × pago (Catedral e Folha)");
  const M = montar(); const { page, erros } = await novaPagina(browser, M);
  await abrir(page); await irMes(page, "Outubro");
  await teste("quadro aparece na Visão Geral com Catedral e Folha", async () => {
    assert.ok(await page.$("#repasseTab"));
    assert.deepStrictEqual(await page.$$eval("#repasseTab tbody tr td:first-child", t => t.map(e => e.innerText.split("\n")[0].trim())), ["Catedral (10% de cultos + PIX)", "Folha de pagamento (mês anterior)"]);
  });
  await teste("Catedral em outubro: devido 200, pago 350, diferença +150, acumulado −50 → situação do MÊS: 'pago a mais R$ 150,00'", async () => {
    const c = await linha(page, "repasseTab", "Catedral");
    assert.ok(c[1].includes(dinheiro(200)) && c[2].includes(dinheiro(350)), JSON.stringify(c));
    assert.ok(c[3].includes("+R$ 150,00") && c[4].includes("−R$ 50,00") && c[5].includes("pago a mais R$ 150,00"), JSON.stringify(c));
  });
  await teste("Folha em outubro (salário de setembro pago em outubro): devido 3.000, pago 2.800, diferença −200 → 'falta pagar R$ 200,00' (setembro estava em dia)", async () => {
    const f = await linha(page, "repasseTab", "Folha");
    assert.ok(f[1].includes(dinheiro(3000)) && f[2].includes(dinheiro(2800)) && f[3].includes("−R$ 200,00") && f[4].includes("−R$ 200,00") && f[5].includes("falta pagar R$ 200,00"), JSON.stringify(f));
  });
  await teste("mês a mês da Catedral: acumulado −100 (ago), −200 (set), −50 (out)", async () => {
    await page.click("#repasseDetalhe summary");
    const trs = await page.$$eval("#repasseMes_catedral tbody tr", t => t.map(r => [...r.querySelectorAll("td")].map(x => x.innerText.replace(/\s+/g, " ").trim())));
    assert.deepStrictEqual(trs.map(r => r[0]), ["Agosto", "Setembro", "Outubro"]);
    assert.deepStrictEqual(trs.map(r => r[4]), ["−R$ 100,00", "−R$ 200,00", "−R$ 50,00"], JSON.stringify(trs));
  });
  await teste("setembro: Folha 'em dia' e Catedral 'falta pagar R$ 100,00' (devido 200, pago 100: o mês é comparado só com ele mesmo)", async () => {
    await irMes(page, "Setembro");
    const f = await linha(page, "repasseTab", "Folha"), c = await linha(page, "repasseTab", "Catedral");
    assert.ok(f[5].includes("em dia"), JSON.stringify(f)); assert.ok(c[5].includes("falta pagar R$ 100,00"), JSON.stringify(c));
  });
  await teste("agosto: só a Catedral tem devido; Folha sem dados no mês aparece zerada", async () => {
    await irMes(page, "Agosto");
    const c = await linha(page, "repasseTab", "Catedral"); assert.ok(c[1].includes(dinheiro(100)) && c[2].includes(dinheiro(0)) && c[5].includes("falta pagar R$ 100,00"), JSON.stringify(c));
    const f = await linha(page, "repasseTab", "Folha"); assert.ok(f[1].includes(dinheiro(0)) && f[4] === "—" && f[5].includes("em dia"), JSON.stringify(f));
  });
  await teste("mês sem nenhum repasse/folha até ali (Junho): avisa em vez de mostrar tabela", async () => {
    await irMes(page, "Junho");
    assert.strictEqual(await page.$("#repasseTab"), null);
    assert.ok((await page.innerText("#repasseFolha")).includes("Ainda não há repasse nem folha"));
  });
  await teste("Folha e Catedral comparam o mês; a linha da Folha diz que o devido é a folha do mês anterior", async () => {
    await irMes(page, "Outubro");
    const t = await page.innerText("#repasseTab");
    assert.ok(t.includes("Dízimo Aliança · situação do mês") && t.includes("devido = folha de setembro (paga no mês seguinte)") && t.includes("Funcionários"), t);
    assert.ok((await page.innerText("#repasseFolha")).includes("toda segunda"));
  });
  await teste("regras da situação: dentro de R$ 1 = em dia; sobra = pago a mais; mês em andamento = 'a pagar' (não 'falta')", async () => {
    const r = await page.evaluate(() => [situacaoRepasse(0.5, false), situacaoRepasse(30, false), situacaoRepasse(-5, false), situacaoRepasse(-5, true)].map(x => x.txt + "|" + x.cls));
    assert.deepStrictEqual(r, ["em dia|bom", "pago a mais R$ 30,00|neutro", "falta pagar R$ 5,00|ruim", "a pagar R$ 5,00|neutro"]);
  });
  await teste("categoria casa sem diferenciar maiúsculas e acentos (DIZIMO aliança conta como Dízimo Aliança)", async () => {
    const v = await page.evaluate(() => { DD["Despesas Teste"] = { categorias: { "DIZIMO aliança": { x: [{ valor: 10 }, { valor: 5.5 }] }, "Outra": { y: [{ valor: 99 }] } } }; MESES_NOME[11] = "Teste"; const r = pagoNaCategoria(12, "Dízimo Aliança"); MESES_NOME[11] = "Dezembro"; return r; });
    assert.strictEqual(v, 15.5);
  });
  await teste("valores ocultos: devido, pago, diferença e acumulado ficam borrados", async () => {
    await irMes(page, "Outubro");
    assert.strictEqual(await page.evaluate(() => visivel), false);
    assert.ok(await page.$$eval("#repasseTab .cmp-valor, #repasseTab .td-gold, #repasseTab .td-red", e => e.length >= 8 && e.every(x => x.classList.contains("val-oculto"))));
  });
  await teste("celular: tabela vira fichas e nada passa da largura da tela", async () => {
    await page.setViewportSize({ width: 390, height: 844 }); await irMes(page, "Outubro");
    assert.strictEqual(await page.$eval("#repasseTab tbody tr td:nth-child(2)", e => e.dataset.label), "Devido em Outubro");
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]); assert.ok(sw <= iw, sw + ">" + iw);
    await page.setViewportSize({ width: 1280, height: 900 });
  });
  await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  await page.context().close();

  const { page: p2 } = await novaPagina(browser, montar(), { data: fake(2026, 10, 15) });
  await abrir(p2); await irMes(p2, "Outubro");
  await teste("outubro em andamento (hoje = 15/10, sem fechamento): usa 'a pagar' e avisa que o devido ainda pode crescer", async () => {
    const f = await linha(p2, "repasseTab", "Folha"); assert.ok(f[5].includes("a pagar R$ 200,00") && !f[5].includes("falta"), JSON.stringify(f));
    await p2.evaluate(() => { DD["Despesas Outubro"].categorias["Dízimo Aliança"] = { Repasse: [{ valor: 50 }] }; trocarAba("geral"); }); await p2.waitForTimeout(400);
    const c = await linha(p2, "repasseTab", "Catedral"); assert.ok(c[5].includes("a pagar R$ 150,00") && !c[5].includes("falta"), JSON.stringify(c));
    assert.ok((await p2.innerText("#repasseFolha")).includes("ainda está em andamento"));
  });
  await p2.context().close();
  await browser.close();
  console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
