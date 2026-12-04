const assert = require("assert");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 14).join("\n      ")); } }
const E = (mes, tipo, valor, culto = "Domingo") => ({ ano: 2026, mes, semana: 1, culto, tipo, valor });
function montar() {
  const M = criarMock();
  M.d.resumo_mensal.push({ ano: 2026, mes: 9, entradas: 1500, saidas: 400, saldo: 1100, saldo_acumulado: 1100 }, { ano: 2026, mes: 10, entradas: 2000, saidas: 500, saldo: 1500, saldo_acumulado: 2600 });
  M.d.entradas.push(E(9, "dizimo", 800), E(9, "oferta", 500), E(10, "dizimo", 1000), E(10, "oferta", 500), E(10, "campanha", 100), E(10, "pix_cora", 300, "PIX"), E(10, "pix_caixa1", 100, "PIX"));
  return M;
}
async function abrir(page) { await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.click('.ano-card[data-ano="2026"]'); await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state")); }
async function ir(page, aba) { await page.evaluate(a => { MES = "Despesas Outubro"; document.getElementById("mesSelect").value = MES; trocarAba(a); }, aba); await page.waitForTimeout(700); }
(async () => {
  const browser = await chromium.launch(); console.log("Telas enxutas (Etapa 2 — último item)");
  const M = montar(); const { page, erros } = await novaPagina(browser, M);
  await abrir(page);
  await ir(page, "geral");
  await teste("Visão Geral: 4 cartões (Catedral 10%, Extra 5%, Lançamentos, Maior categoria)", async () => {
    const l = await page.$$eval("#pageBody .kpi-grid:first-of-type .kpi-label, #pageBody .kpi-card .kpi-label", e => e.map(x => x.innerText.trim().toLowerCase()));
    for (const n of ["catedral 10%", "extra 5%", "lançamentos", "maior categoria"]) assert.ok(l.includes(n), n + " :: " + l);
    for (const n of ["dízimo", "oferta", "campanha", "total pix"]) assert.ok(!l.includes(n), "não deveria ter " + n);
  });
  await teste("Visão Geral: 'Resumo por Mês' saiu; 'Evolução Mensal' continua com o gráfico", async () => {
    const t = await page.innerText("#pageBody");
    assert.ok(!/resumo por m[eê]s/i.test(t)); assert.ok(/evolução mensal/i.test(t));
    assert.ok(await page.evaluate(() => !!Chart.getChart("cLinhas")));
  });
  await teste("Visão Geral: continuam o devido × pago, comparativos e composição das entradas", async () => {
    const t = (await page.innerText("#pageBody")).toLowerCase();
    assert.ok(t.includes("composição das entradas")); assert.ok(await page.$("#comparativos")); assert.ok(t.includes("distribuição das saídas"));
  });
  await ir(page, "entrada");
  await teste("Entradas: 'Cultos por Tipo' tem só Dízimo/Oferta/Campanha e centro = total dos cultos", async () => {
    const d = await page.evaluate(() => ({ l: Chart.getChart("cTipoPizza").data.labels, v: Chart.getChart("cTipoPizza").data.datasets[0].data, c: document.getElementById("ccTipo").innerText }));
    assert.deepStrictEqual(d.l, ["Dízimo", "Oferta", "Campanha"]); assert.deepStrictEqual(d.v, [1000, 500, 100]);
    assert.ok(/1[,.]6/.test(d.c), d.c);
    assert.ok((await page.innerText("#pageBody")).includes("Cultos por Tipo"));
    assert.ok(!(await page.innerText("#pageBody")).includes("Distribuição por Tipo"));
  });
  await teste("Entradas: 'PIX por Conta' continua (Cora e Caixa 1)", async () => {
    assert.deepStrictEqual(await page.evaluate(() => Chart.getChart("cPixPizza").data.labels), ["Cora", "Caixa 1"]);
  });
  await ir(page, "saida");
  await teste("Saídas: sem gráfico 'Evolução Mensal'; análise e categorias continuam", async () => {
    assert.ok(await page.evaluate(() => !Chart.getChart("cLinhas")));
    const t = await page.innerText("#pageBody"); assert.ok(!/evolução mensal/i.test(t));
    assert.ok(await page.$("#analiseDespesas"));
  });
  await teste("celular: Visão Geral cabe na tela", async () => {
    await page.setViewportSize({ width: 390, height: 844 }); await ir(page, "geral");
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]); assert.ok(sw <= iw, sw + ">" + iw);
  });
  await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  await browser.close(); console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
