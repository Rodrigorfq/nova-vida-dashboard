const assert = require("assert");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 10).join("\n      ")); } }
(async () => {
  const browser = await chromium.launch(); console.log("Mostrar/ocultar valores lembrado");
  const M = criarMock(); M.d.resumo_mensal.push({ ano: 2026, mes: 10, entradas: 2000, saidas: 500, saldo: 1500, saldo_acumulado: 1500 });
  const { page, erros } = await novaPagina(browser, M);
  await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]');
  await teste("login novo: valores ocultos e nada lembrado", async () => {
    assert.strictEqual(await page.evaluate(() => visivel), false);
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("nvVisivel")), null);
  });
  await teste("ao revelar, a escolha é guardada e o botão diz 'Ocultar'→'Revelar'", async () => {
    await page.click("#eyeBtn"); assert.strictEqual(await page.evaluate(() => localStorage.getItem("nvVisivel")), "1");
    assert.ok((await page.innerText("#eyeBtn")).includes("Revelar") || await page.$eval("#eyeBtn", b => b.classList.contains("ativo")));
  });
  await teste("F5 com a sessão aberta: continua revelado (valores sem borrão) e botão no estado certo", async () => {
    await page.reload(); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.waitForTimeout(500);
    assert.strictEqual(await page.evaluate(() => visivel), true);
    assert.ok(await page.$eval("#eyeBtn", b => b.classList.contains("ativo")));
    assert.strictEqual(await page.$$eval(".val-oculto", e => e.length), 0);
  });
  await teste("ocultar de novo e F5: continua oculto", async () => {
    await page.click("#eyeBtn"); assert.strictEqual(await page.evaluate(() => localStorage.getItem("nvVisivel")), null);
    await page.reload(); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.waitForTimeout(500);
    assert.strictEqual(await page.evaluate(() => visivel), false);
  });
  await teste("revelar, sair da conta: lembrança apagada e novo login começa oculto", async () => {
    await page.click("#eyeBtn"); page.once("dialog", d => d.accept());
    await page.evaluate(() => fazerLogout()); await page.waitForSelector("#emailInput"); await page.waitForTimeout(400);
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("nvVisivel")), null);
    await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]');
    assert.strictEqual(await page.evaluate(() => visivel), false);
  });
  await teste("sessão que expira: lembrança também some", async () => {
    await page.click("#eyeBtn"); assert.strictEqual(await page.evaluate(() => localStorage.getItem("nvVisivel")), "1");
    await page.evaluate(() => sessaoGravar(null)); assert.strictEqual(await page.evaluate(() => localStorage.getItem("nvVisivel")), null);
  });
  await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  await browser.close(); console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
