// Envelopes da campanha (só administrador): tela, card do início, anotar/editar/limpar e permissões.
const assert = require("assert");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 6).join("\n      ")); } }
const espera = async (fn, ms = 6000) => { const t = Date.now(); let ult; while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch (e) { ult = e; } await new Promise(r => setTimeout(r, 80)); } throw new Error("tempo esgotado" + (ult ? ": " + ult.message : "")); };

// Relógio fixo: "hoje" é 10/12/2026
const RELOGIO = `(()=>{const R=Date,off=new R("2026-12-10T10:00:00").getTime()-R.now();class D extends R{constructor(...a){if(a.length===0)super(R.now()+off);else super(...a);}static now(){return R.now()+off;}}window.Date=D;})();`;
const L = (ano, mes, valor, escritos, sobra) => ({ ano, mes, valor_envelope: valor, escritos, sobra });
function montar(papel = "admin", { dez = true } = {}) {
  const M = criarMock(); M.papel = papel;
  for (let m = 1; m <= 10; m++) M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 1000, saidas: 500, saldo: 500, saldo_acumulado: 500 * m });
  M.d.envelopes_mensal.push(L(2025, 12, 10, 90, 10), L(2025, 12, 25, 60, 2),
    L(2026, 11, 10, 120, 15), L(2026, 11, 25, 80, 4), L(2026, 11, 50, 40, 0), L(2026, 11, 100, 20, 6));
  if (dez) M.d.envelopes_mensal.push(L(2026, 12, 10, 100, null), L(2026, 12, 25, 80, null));
  return M;
}
async function abrir(browser, M, opts = {}) {
  const { page, erros, ctx } = await novaPagina(browser, M, { data: RELOGIO, ...opts }); page.dialogs = [];
  page.on("dialog", d => { page.dialogs.push(d.message()); d.accept(); });
  page.reqs = []; page.on("request", r => { if (/\/rest\/v1\/envelopes_mensal/.test(r.url())) page.reqs.push(r.url()); });
  await entrar(page); await page.waitForSelector(".welcome, .ano-card", { timeout: 8000 });
  return { page, erros, ctx };
}
async function irEnv(page) { await page.evaluate(() => abrirEnvelopes()); await espera(() => page.$("#envTabela")); }
const chamadas = (M, nome) => M.chamadas.filter(c => c.nome === nome);
const toast = page => page.evaluate(() => [...document.querySelectorAll(".comp-toast")].map(t => t.textContent).join(" | "));
const txt = (page, sel) => page.evaluate(s => ((document.querySelector(s) || {}).textContent || "").replace(/\s+/g, " ").trim(), sel);
const linha = (page, mes) => page.evaluate(m => ((document.querySelector(`tr.env-linha-mes[data-mes="${m}"]`) || {}).textContent || "").replace(/\s+/g, " ").trim(), mes);
const modalFechado = page => page.locator("#envModal").evaluate(e => e.style.display === "none");

(async () => {
  const browser = await chromium.launch();

  console.log("Envelopes — quem pode ver");
  for (const papel of ["lancador", "leitura"]) await teste(`${papel}: sem menu, sem card, não abre a tela e o banco recusa`, async () => {
    const M = montar(papel); const { page, erros, ctx } = await abrir(browser, M);
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.getElementById("navEnvelopes")).display), "none");
    assert.strictEqual(await page.locator("#cardEnvelopesInicio").count(), 0);
    await page.evaluate(() => abrirEnvelopes()); assert.strictEqual(await page.evaluate(() => TELA), "home");
    assert.strictEqual(page.reqs.length, 0, "nem deve pedir os envelopes ao banco");
    const r = await page.evaluate(async () => { try { await dbEscrever("POST", "rpc/salvar_envelopes_mes", { p: { ano: 2026, mes: 12, itens: [{ valor: 10, escritos: 1, sobra: 1 }] } }, "return=representation"); return "gravou"; } catch (e) { return "recusou " + e.status; } });
    assert.strictEqual(r, "recusou 403"); assert.strictEqual(M.d.envelopes_mensal.length, 8, "nada pode ter mudado");
    assert.deepStrictEqual(erros, []); await ctx.close();
  });

  console.log("Envelopes — card da página inicial");
  await teste("mês atual já anotado: mostra escritos e sobra (a contar) de cada valor, sem selo", async () => {
    const { page, erros, ctx } = await abrir(browser, montar());
    await espera(async () => /Mês atual/.test(await txt(page, "#homeEnvTitulo")));
    assert.strictEqual(await txt(page, "#homeEnvTitulo"), "Mês atual: Dezembro");
    const l = await txt(page, "#homeEnvLinhas"); assert.ok(l.includes("R$ 10 escritos 100 · sobra a contar") && l.includes("R$ 25 escritos 80 · sobra a contar"), l); assert.ok(!l.includes("R$ 50"));
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.getElementById("homeEnvBadge")).display), "none");
    await page.click("#cardEnvelopesInicio"); await espera(() => page.$("#envTabela")); assert.strictEqual(await page.evaluate(() => TELA), "envelopes");
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("mês atual sem anotação: mostra a sobra do último mês anotado e chama para anotar", async () => {
    const { page, erros, ctx } = await abrir(browser, montar("admin", { dez: false }));
    await espera(async () => /Sobra de/.test(await txt(page, "#homeEnvTitulo")));
    assert.strictEqual(await txt(page, "#homeEnvTitulo"), "Sobra de Novembro · Dezembro ainda não foi anotado");
    const l = await txt(page, "#homeEnvLinhas"); assert.ok(l.includes("R$ 10 sobra 15") && l.includes("R$ 25 sobra 4") && l.includes("R$ 50 sobra 0") && l.includes("R$ 100 sobra 6"), l); assert.ok(!l.includes("escritos"));
    assert.strictEqual(await txt(page, "#homeEnvBadge"), "Anotar Dezembro");
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("sem nenhum mês anotado, o card explica; sem a tabela no banco, orienta rodar a migração", async () => {
    const M = montar(); M.d.envelopes_mensal.length = 0; const a = await abrir(browser, M);
    await espera(async () => /Nenhum mês anotado/.test(await txt(a.page, "#homeEnvTitulo"))); assert.deepStrictEqual(a.erros, []); await a.ctx.close();
    const b = await novaPagina(browser, montar(), { data: RELOGIO });
    await b.page.route("**/rest/v1/envelopes_mensal*", r => r.fulfill({ status: 404, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ message: "Could not find the table 'public.envelopes_mensal' in the schema cache" }) }));
    await entrar(b.page); await espera(async () => /migracao_envelopes/.test(await txt(b.page, "#homeEnvTitulo"))); assert.deepStrictEqual(b.erros, []); await b.ctx.close();
  });

  console.log("Envelopes — tela do ano");
  await teste("mostra os 12 meses com escritos e sobra, destaca o mês atual e soma os escritos do ano", async () => {
    const { page, erros, ctx } = await abrir(browser, montar()); await irEnv(page);
    assert.strictEqual(await txt(page, "#envAnoNome"), "2026"); assert.strictEqual(await page.locator("tr.env-linha-mes").count(), 12);
    const dez = await linha(page, 12); assert.ok(dez.includes("Dezembro mês atual") && dez.includes("Escritos 100") && dez.includes("Sobra a contar") && dez.includes("Editar"), dez);
    const nov = await linha(page, 11); assert.ok(nov.includes("Escritos 120") && nov.includes("Sobra 15") && nov.includes("Escritos 20") && nov.includes("Sobra 6"), nov);
    const jan = await linha(page, 1); assert.ok(jan.includes("—") && jan.includes("Anotar") && !jan.includes("Escritos"), jan);
    assert.strictEqual(await page.locator("tr.env-atual").count(), 1);
    assert.strictEqual(await txt(page, "#envTotal"), "Escritos em 2026: R$ 10 220 · R$ 25 160 · R$ 50 40 · R$ 100 20");
    await page.click("#envAnoAnt"); await espera(async () => (await txt(page, "#envAnoNome")) === "2025" && (await linha(page, 12)).includes("Escritos 90"));
    assert.strictEqual(await page.locator("tr.env-atual").count(), 0, "2025 não tem mês atual"); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("com animações ligadas (como no navegador de verdade) a tabela aparece, também ao trocar de ano", async () => {
    const { page, erros, ctx } = await abrir(browser, montar()); await page.emulateMedia({ reducedMotion: "no-preference" });
    const visiveis = () => page.evaluate(() => { const l = [...document.querySelectorAll("#envCorpo .fade-in")]; return l.length >= 1 && l.every(e => e.classList.contains("show") && getComputedStyle(e).opacity !== "0"); });
    await irEnv(page); await espera(visiveis, 4000); await page.click("#envAnoAnt"); await espera(async () => (await txt(page, "#envAnoNome")) === "2025"); await espera(visiveis, 4000);
    assert.deepStrictEqual(erros, []); await ctx.close();
  });

  console.log("Envelopes — anotar, editar, limpar");
  await teste("anotar mês novo: mostra o mês anterior como referência, valida e grava só o que foi preenchido", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irEnv(page);
    await page.click("tr.env-linha-mes[data-mes='1'] .env-anotar"); await page.waitForSelector("#envModal", { state: "visible" });
    assert.strictEqual(await txt(page, "#envmTitulo"), "Envelopes de Janeiro de 2026");
    const ref = await txt(page, "#envmAnt"); assert.ok(ref.includes("Dezembro") && ref.includes("R$ 10: escritos 90, sobra 10") && ref.includes("R$ 25: escritos 60, sobra 2"), ref);
    assert.strictEqual(await page.locator("#envmLinhas .env-form-linha").count(), 4);
    await page.click("#envmSalvar"); assert.ok((await txt(page, "#envmMsg")).includes("pelo menos um"));
    await page.fill("#envE10", "abc"); await page.click("#envmSalvar"); assert.ok((await txt(page, "#envmMsg")).includes("R$ 10") && (await txt(page, "#envmMsg")).includes("Escritos"));
    await page.fill("#envE10", "1,5"); await page.click("#envmSalvar"); assert.ok((await txt(page, "#envmMsg")).includes("número inteiro"));
    await page.fill("#envE10", "-3"); await page.click("#envmSalvar"); assert.ok((await txt(page, "#envmMsg")).includes("número inteiro"));
    await page.fill("#envE10", "1.200"); await page.fill("#envS25", "x"); await page.click("#envmSalvar"); assert.ok((await txt(page, "#envmMsg")).includes("R$ 25") && (await txt(page, "#envmMsg")).includes("Sobra"));
    await page.fill("#envS25", "7"); await page.click("#envmSalvar"); assert.ok((await txt(page, "#envmMsg")).includes("R$ 25") && (await txt(page, "#envmMsg")).includes("quantos envelopes foram escritos"));
    assert.strictEqual(chamadas(M, "salvar_envelopes_mes").length, 0, "nada foi enviado enquanto havia erro");
    await page.fill("#envE25", "300"); await page.fill("#envE100", "10"); await page.fill("#envS100", "0");
    await page.click("#envmSalvar"); await espera(modalFechado.bind(null, page));
    const c = chamadas(M, "salvar_envelopes_mes"); assert.strictEqual(c.length, 1);
    assert.deepStrictEqual(c[0].corpo.p, { ano: 2026, mes: 1, itens: [{ valor: 10, escritos: 1200, sobra: null }, { valor: 25, escritos: 300, sobra: 7 }, { valor: 100, escritos: 10, sobra: 0 }] });
    await espera(async () => (await linha(page, 1)).includes("Escritos 1.200")); const jan = await linha(page, 1); assert.ok(jan.includes("Sobra a contar") && jan.includes("Sobra 0") && !jan.includes("R$ 50"), jan);
    await espera(async () => (await toast(page)).includes("Envelopes de Janeiro salvos")); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("editar o mês atual: abre preenchido, preencher a sobra grava; valor fora do padrão é preservado", async () => {
    const M = montar(); M.d.envelopes_mensal.push(L(2026, 12, 5, 30, 3)); const { page, erros, ctx } = await abrir(browser, M); await irEnv(page);
    await page.click("tr.env-linha-mes[data-mes='12'] .env-anotar"); await page.waitForSelector("#envModal", { state: "visible" });
    assert.strictEqual(await page.locator("#envmLinhas .env-form-linha").count(), 5, "R$ 5 aparece junto com os quatro padrão");
    assert.strictEqual(await page.inputValue("#envE10"), "100"); assert.strictEqual(await page.inputValue("#envS10"), ""); assert.strictEqual(await page.inputValue("#envE5"), "30"); assert.strictEqual(await page.inputValue("#envS5"), "3");
    await page.fill("#envS10", "12"); await page.click("#envmSalvar"); await espera(async () => (await linha(page, 12)).includes("Sobra 12"));
    const itens = chamadas(M, "salvar_envelopes_mes")[0].corpo.p.itens; assert.deepStrictEqual(itens.map(i => [i.valor, i.escritos, i.sobra]), [[5, 30, 3], [10, 100, 12], [25, 80, null]]);
    assert.strictEqual(M.d.envelopes_mensal.filter(x => x.mes === 12 && x.ano === 2026).length, 3); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("esvaziar um valor ao editar tira esse valor do mês; Esc e Cancelar fecham sem gravar", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irEnv(page);
    await page.click("tr.env-linha-mes[data-mes='11'] .env-anotar"); await page.fill("#envE50", ""); await page.fill("#envS50", ""); await page.keyboard.press("Escape"); assert.ok(await modalFechado(page)); assert.strictEqual(chamadas(M, "salvar_envelopes_mes").length, 0);
    await page.click("tr.env-linha-mes[data-mes='11'] .env-anotar"); assert.strictEqual(await page.inputValue("#envE50"), "40", "reabrir volta ao que está no banco");
    await page.fill("#envE50", ""); await page.fill("#envS50", ""); await page.click("#envmSalvar"); await espera(async () => !(await linha(page, 11)).includes("Escritos 40"));
    assert.deepStrictEqual(M.d.envelopes_mensal.filter(x => x.mes === 11 && x.ano === 2026).map(x => x.valor_envelope), [10, 25, 100]); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("o servidor recusando mostra o motivo e mantém a janela aberta", async () => {
    const { page, erros, ctx } = await abrir(browser, montar()); await irEnv(page);
    await page.click("tr.env-linha-mes[data-mes='1'] .env-anotar"); await page.fill("#envE10", "5");
    await page.evaluate(() => { dbEscrever = async () => { const e = new Error("Sem permissão para mexer nos envelopes"); e.status = 403; throw e; }; });
    await page.click("#envmSalvar"); await espera(async () => (await txt(page, "#envmMsg")).includes("administrador"));
    assert.strictEqual(await page.locator("#envModal").evaluate(e => e.style.display), "flex"); assert.strictEqual(await page.locator("#envmSalvar").isDisabled(), false); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("limpar o mês: pede confirmação, apaga e a linha volta a 'Anotar'", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irEnv(page);
    await page.click("tr.env-linha-mes[data-mes='11'] .env-limpar"); await espera(async () => (await linha(page, 11)).includes("Anotar"));
    assert.ok(page.dialogs.some(d => /Limpar as anotações de envelopes de Novembro de 2026/.test(d))); assert.strictEqual(M.d.envelopes_mensal.filter(x => x.mes === 11 && x.ano === 2026).length, 0);
    assert.strictEqual(chamadas(M, "excluir_envelopes_mes")[0].corpo.p_mes, 11); await espera(async () => (await toast(page)).includes("apagadas"));
    assert.strictEqual(await txt(page, "#envTotal"), "Escritos em 2026: R$ 10 100 · R$ 25 80 · R$ 50 0 · R$ 100 0"); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("Atualizar na tela de envelopes recarrega os envelopes", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irEnv(page);
    M.d.envelopes_mensal.push(L(2026, 3, 10, 55, 5)); await page.click("#refreshBtn");
    await espera(async () => (await linha(page, 3)).includes("Escritos 55")); assert.strictEqual(await page.evaluate(() => TELA), "envelopes"); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("depois de gravar, o card do início reflete a anotação", async () => {
    const M = montar("admin", { dez: false }); const { page, erros, ctx } = await abrir(browser, M); await irEnv(page);
    await page.click("tr.env-linha-mes[data-mes='12'] .env-anotar"); await page.fill("#envE10", "130"); await page.click("#envmSalvar"); await espera(async () => (await linha(page, 12)).includes("Escritos 130"));
    await page.evaluate(() => { TELA = "home"; render(); }); await espera(async () => (await txt(page, "#homeEnvTitulo")) === "Mês atual: Dezembro");
    assert.ok((await txt(page, "#homeEnvLinhas")).includes("R$ 10 escritos 130 · sobra a contar")); assert.deepStrictEqual(erros, []); await ctx.close();
  });

  await browser.close();
  console.log(`\n${ok} ok, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
