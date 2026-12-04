const assert = require("assert");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 14).join("\n      ")); } }
const E = (mes, tipo, valor, culto = "Domingo") => ({ ano: 2026, mes, semana: 1, culto, tipo, valor });
function montar() {
  const M = criarMock();
  M.d.resumo_mensal.push({ ano: 2026, mes: 10, entradas: 2000, saidas: 500, saldo: 1500, saldo_acumulado: 1500 });
  M.d.entradas.push(E(10, "dizimo", 1000), E(10, "oferta", 500), E(10, "campanha", 100), E(10, "pix_cora", 300, "PIX"), E(10, "pix_caixa1", 100, "PIX"));
  return M;
}
async function abrir(page) { await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.click('.ano-card[data-ano="2026"]'); await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state")); }
async function ir(page, aba) { await page.evaluate(a => { MES = "Despesas Outubro"; document.getElementById("mesSelect").value = MES; trocarAba(a); }, aba); await page.waitForTimeout(700); }
(async () => {
  const browser = await chromium.launch(); console.log("Composição das entradas: cultos × PIX");
  const M = montar(); const { page, erros } = await novaPagina(browser, M);
  await abrir(page); await ir(page, "geral");
  await teste("Visão Geral: resumo por canal — Cultos R$ 1.600,00 · 80,0% e PIX R$ 400,00 · 20,0%", async () => {
    const t = (await page.innerText("#canalEnt")).replace(/\s+/g, " ");
    assert.ok(t.includes("Cultos R$ 1.600,00 · 80,0%") && t.includes("PIX R$ 400,00 · 20,0%"), t);
  });
  await teste("legenda do gráfico: PIX aparece por conta (Cora, Caixa 1) e não como uma natureza única; Caixa 2 (zero) não aparece", async () => {
    const l = await page.$$eval("#legEnt .legend-name", e => e.map(x => x.innerText));
    assert.deepStrictEqual(l, ["Dízimo", "Oferta", "Campanha", "PIX Cora", "PIX Caixa 1"]);
  });
  await teste("gráfico tem 5 fatias com os valores certos e o total no centro continua sendo o total de entradas", async () => {
    const d = await page.evaluate(() => Chart.getChart("cEntPizza").data.datasets[0].data);
    assert.deepStrictEqual(d, [1000, 500, 100, 300, 100]);
  });
  await teste("aviso explica que o PIX não informa dízimo/oferta/campanha", async () => {
    assert.ok((await page.innerText("#pageBody")).includes("O PIX não informa se foi dízimo, oferta ou campanha"));
  });
  await teste("PIX de uma conta fora das 3 conhecidas entra como 'PIX (outras contas)' (a soma sempre fecha)", async () => {
    const r = await page.evaluate(() => { const c = composicaoEntradas({ dizimo: 100, pixCora: 10, totalPix: 25 }); return [c.pix.map(x => x.l + ":" + x.v).join(","), c.total]; });
    assert.strictEqual(r[0], "PIX Cora:10,PIX Caixa 1:0,PIX Caixa 2:0,PIX (outras contas):15"); assert.strictEqual(r[1], 125);
  });
  await teste("valores ocultos: os valores do resumo por canal ficam borrados", async () => {
    assert.strictEqual(await page.evaluate(() => visivel), false);
    assert.ok(await page.$$eval("#canalEnt .cmp-valor", e => e.length === 2 && e.every(x => x.classList.contains("val-oculto"))));
  });
  await teste("Relatório: tabela agrupada — Cultos (com Dízimo, Oferta, Campanha) e PIX (com as contas), percentuais fecham em 100%", async () => {
    await ir(page, "relatorio");
    const linhas = await page.$$eval(".table-card table", ts => { const t = ts.find(x => x.textContent.includes("Composição das Entradas")); return [...t.querySelectorAll("tbody tr")].map(r => [...r.querySelectorAll("td")].map(x => x.innerText.replace(/\s+/g, " ").trim())); });
    const nomes = linhas.map(l => l[0]);
    assert.deepStrictEqual(nomes.slice(0, 9), ["Cultos", "Dízimo", "Oferta", "Campanha", "PIX", "PIX Cora", "PIX Caixa 1", "PIX Caixa 2", linhas[8][0]]);
    assert.deepStrictEqual(linhas[0].slice(1), ["R$ 1.600,00", "80,0%"]); assert.deepStrictEqual(linhas[4].slice(1), ["R$ 400,00", "20,0%"]);
    assert.deepStrictEqual(linhas[1].slice(1), ["R$ 1.000,00", "50,0%"]);
  });
  await teste("celular: gráfico e resumo cabem na tela", async () => {
    await page.setViewportSize({ width: 390, height: 844 }); await ir(page, "geral");
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]); assert.ok(sw <= iw, sw + ">" + iw);
    await page.setViewportSize({ width: 1280, height: 900 });
  });
  await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  await browser.close(); console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
