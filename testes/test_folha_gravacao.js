const assert = require("assert");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 6).join("\n      ")); } }
const espera = async (fn, ms = 6000) => { const t = Date.now(); let ult; while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch (e) { ult = e; } await new Promise(r => setTimeout(r, 80)); } throw new Error("tempo esgotado" + (ult ? ": " + ult.message : "")); };
const func = (id, nome, extra = {}) => ({ id, nome, vinculo: "clt", recebe_alimentacao: true, recebe_transporte: true, ativo: true, ...extra });
const fm = (fid, mes, sal, aux, tra, extra = {}) => ({ ano: 2026, funcionario_id: fid, mes, salario: sal, aux_alimentacao: aux, transporte: tra, total: sal + aux + tra, vales: 0, saldo: sal + aux + tra, parte_13: 0, ferias: 0, ajuda: 0, ...extra });
function montar(papel = "admin", comParams = true) {
  const M = criarMock(); M.papel = papel;
  for (let m = 1; m <= 10; m++) M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 1000, saidas: 500, saldo: 500, saldo_acumulado: 500 * m });
  M.d.funcionarios.push(func("f1", "Maria"), func("f2", "João"));
  M.d.folha_mensal.push(fm("f1", 9, 2000, 640, 294, { vales: 50, saldo: 2884 }), fm("f2", 9, 1500, 640, 294));
  M.d.vales.push({ ano: 2026, mes: 9, funcionario_id: "f1", data: "2026-09-10", valor: 50 });
  if (comParams) M.d.parametros_folha.push({ ano: 2026, valor_dia_alimentacao: 32, valor_dia_transporte: 14.7 });
  return M;
}
async function abrir(browser, M, mes = "Outubro") {
  const { page, erros } = await novaPagina(browser, M); page.dialogs = [];
  await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.click('.ano-card[data-ano="2026"]');
  await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state"));
  await ir(page, mes); return { page, erros };
}
async function ir(page, mes) { await page.evaluate(n => { MES = "Despesas " + n; document.getElementById("mesSelect").value = MES; trocarAba("folha"); }, mes); await espera(() => page.$("#btnExcelMes")); }
const chamadas = (M, nome) => M.chamadas.filter(c => c.nome === nome);
const rotulo = (page, i) => page.evaluate(i => document.querySelectorAll("#folhaCards .fp-card")[i].dataset.nome, i);
const campo = (page, nome, cls) => page.locator(`#folhaCards .fp-card[data-nome="${nome}"] .${cls}`);
const toast = page => page.evaluate(() => [...document.querySelectorAll(".comp-toast")].map(t => t.textContent).join(" | "));
(async () => {
  const browser = await chromium.launch();

  console.log("Folha — quem pode gravar");
  for (const papel of ["lancador", "leitura"]) await teste(`${papel}: não vê os botões da folha, não abre o modal e o banco recusa`, async () => {
    const M = montar(papel); const { page, erros } = await abrir(browser, M, "Setembro");
    assert.strictEqual(await page.locator("#btnFolhaMes").count(), 0); assert.strictEqual(await page.locator("#btnFolhaParam").count(), 0);
    await page.evaluate(() => abrirFolha()); assert.strictEqual(await page.evaluate(() => getComputedStyle(document.getElementById("folhaModal")).display), "none");
    const r = await page.evaluate(async () => { try { await dbEscrever("POST", "rpc/salvar_folha_mes", { p: { ano: 2026, mes: 9, pessoas: [] } }, "return=representation"); return "gravou"; } catch (e) { return "recusou " + (e.status || e.message); } });
    assert.ok(r.startsWith("recusou"), r); assert.strictEqual(M.d.folha_mensal.length, 2, "a folha não pode ter mudado");
    assert.deepStrictEqual(erros, []); await page.context().close();
  });

  console.log("Folha — valores por dia");
  await teste("valores inválidos são barrados na tela; válidos gravam e mudam a conta", async () => {
    const M = montar("admin", false); const { page, erros } = await abrir(browser, M);
    await page.click("#btnFolhaParam"); await page.waitForSelector("#folhaParamModal", { state: "visible" });
    await page.fill("#fpmAl", "abc"); await page.fill("#fpmTr", "14,70"); await page.click("#fpmSalvar");
    assert.ok((await page.innerText("#fpmMsg")).includes("alimentação")); assert.strictEqual(chamadas(M, "salvar_parametros_folha").length, 0);
    await page.fill("#fpmAl", "32,00"); await page.fill("#fpmTr", "-1"); await page.click("#fpmSalvar");
    assert.ok((await page.innerText("#fpmMsg")).includes("transporte")); assert.strictEqual(chamadas(M, "salvar_parametros_folha").length, 0);
    await page.fill("#fpmTr", "14,70"); await page.click("#fpmSalvar");
    await espera(() => chamadas(M, "salvar_parametros_folha").length === 1);
    assert.deepStrictEqual(chamadas(M, "salvar_parametros_folha")[0].corpo.p, { ano: 2026, valor_dia_alimentacao: 32, valor_dia_transporte: 14.7 });
    await espera(() => page.evaluate(() => PARAM_FOLHA[2026] && PARAM_FOLHA[2026].al === 32)); assert.deepStrictEqual(await page.evaluate(() => PARAM_FOLHA[2026]), { al: 32, tr: 14.7 });
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.getElementById("folhaParamModal")).display), "none");
    assert.deepStrictEqual(erros, []); await page.context().close();
  });

  console.log("Folha — lançar e conferir os números");
  const M1 = montar(); const { page: p1, erros: e1 } = await abrir(browser, M1);
  let dias;
  await teste("abre a folha de Outubro com as duas pessoas e dias úteis de novembro (benefício do mês seguinte)", async () => {
    assert.ok((await p1.innerText("#btnFolhaMes")).includes("Lançar folha de Outubro"));
    await p1.click("#btnFolhaMes"); await p1.waitForSelector("#folhaModal", { state: "visible" });
    assert.strictEqual(await p1.locator("#folhaCards .fp-card").count(), 2);
    dias = await p1.evaluate(() => +document.getElementById("folhaDias").value);
    assert.strictEqual(dias, 19, "novembro de 2026: 21 dias de seg a sex menos Finados (2/11) e Consciência Negra (20/11)");
    await p1.fill("#folhaDias", "20"); dias = 20;   // o contador conta 20: o número digitado vale mais que a sugestão
    assert.ok((await p1.innerText("#folhaBenefTit")).includes("Novembro"));
    assert.strictEqual(await p1.locator("#folhaExcluir").isVisible(), false);
  });
  await teste("salário + benefícios automáticos − vale = saldo; soma por pessoa e total do mês", async () => {
    await campo(p1, "Maria", "fp-sal").fill("2000,00");
    assert.strictEqual(await campo(p1, "Maria", "fp-aux").inputValue(), "640,00"); assert.strictEqual(await campo(p1, "Maria", "fp-tra").inputValue(), "294,00");
    await p1.locator('#folhaCards .fp-card[data-nome="Maria"] .fp-vales-hdr button').click();
    await p1.locator('#folhaCards .fp-card[data-nome="Maria"] .fp-vd').last().fill("2026-10-15");
    await p1.locator('#folhaCards .fp-card[data-nome="Maria"] .fp-vv').last().fill("100,00");
    const sm = await p1.locator('#folhaCards .fp-card[data-nome="Maria"] .fp-saldo').innerText();
    assert.ok(sm.includes("2.834,00"), sm);
    await campo(p1, "João", "fp-sal").fill("1.500,00"); await campo(p1, "João", "fp-13").fill("750,00"); await campo(p1, "João", "fp-fer").fill("500,00"); await campo(p1, "João", "fp-aju").fill("80,00");
    const j = await p1.locator('#folhaCards .fp-card[data-nome="João"] .fp-r-soma').innerText();
    assert.ok(j.includes("3.764,00"), j);   // 1500+640+294 + 750 + 500 + 80
  });
  await teste("alimentação digitada à mão vale mais que o cálculo e some a dica 'calcular de novo'", async () => {
    await campo(p1, "João", "fp-aux").fill("600,00");
    assert.ok((await p1.locator('#folhaCards .fp-card[data-nome="João"] .fp-aux-hint').innerText()).includes("à mão"));
    await p1.locator('#folhaCards .fp-card[data-nome="João"] .fp-aux-hint .desp-usar').click();
    assert.strictEqual(await campo(p1, "João", "fp-aux").inputValue(), "640,00");
  });
  await teste("mudar os dias recalcula os benefícios de quem não foi digitado à mão", async () => {
    await p1.fill("#folhaDias", "10"); assert.strictEqual(await campo(p1, "Maria", "fp-aux").inputValue(), "320,00"); assert.strictEqual(await campo(p1, "Maria", "fp-tra").inputValue(), "147,00");
    await p1.fill("#folhaDias", "20"); assert.strictEqual(await campo(p1, "Maria", "fp-aux").inputValue(), "640,00");
  });
  await teste("campo inválido é barrado com mensagem e marcado; nada vai para o banco", async () => {
    const antes = chamadas(M1, "salvar_folha_mes").length;
    await campo(p1, "João", "fp-fer").fill("abc"); await p1.click("#folhaSalvar");
    assert.ok((await p1.innerText("#folhaMsg")).includes("João") && (await p1.innerText("#folhaMsg")).includes("férias"));
    assert.ok(await campo(p1, "João", "fp-fer").evaluate(e => e.classList.contains("erro")));
    await campo(p1, "João", "fp-fer").fill("500,00");
    await p1.fill("#folhaDias", "45"); await p1.click("#folhaSalvar"); assert.ok((await p1.innerText("#folhaMsg")).includes("Dias trabalhados"));
    await p1.fill("#folhaDias", "20");
    await p1.locator('#folhaCards .fp-card[data-nome="João"] .fp-vales-hdr button').click(); await p1.locator('#folhaCards .fp-card[data-nome="João"] .fp-vd').last().fill("2026-10-20");
    await p1.click("#folhaSalvar"); assert.ok((await p1.innerText("#folhaMsg")).includes("vale"));
    await p1.locator('#folhaCards .fp-card[data-nome="João"] .fp-vales-lista .fp-mini').last().click();
    assert.strictEqual(chamadas(M1, "salvar_folha_mes").length, antes);
  });
  await teste("saldo negativo pede confirmação: cancelar não grava", async () => {
    await p1.locator('#folhaCards .fp-card[data-nome="João"] .fp-vales-hdr button').click(); await p1.locator('#folhaCards .fp-card[data-nome="João"] .fp-vv').last().fill("9.000,00");
    let texto = ""; p1.once("dialog", d => { texto = d.message(); d.dismiss(); });
    await p1.click("#folhaSalvar"); await espera(() => texto);
    assert.ok(texto.includes("João") && texto.includes("negativo")); assert.strictEqual(chamadas(M1, "salvar_folha_mes").length, 0);
    assert.strictEqual(await p1.locator("#folhaSalvar").isDisabled(), false);
    await p1.locator('#folhaCards .fp-card[data-nome="João"] .fp-vales-lista .fp-mini').last().click();
  });
  await teste("salvar: grava os valores certos, avisa, fecha o modal e a tela passa a dizer 'Editar'", async () => {
    await p1.click("#folhaSalvar"); await espera(() => chamadas(M1, "salvar_folha_mes").length === 1);
    const c = chamadas(M1, "salvar_folha_mes")[0].corpo.p;
    assert.strictEqual(c.ano, 2026); assert.strictEqual(c.mes, 10); assert.strictEqual(c.dias_beneficio, 20); assert.strictEqual(c.pessoas.length, 2);
    const mar = c.pessoas.find(x => x.funcionario_id === "f1"), joa = c.pessoas.find(x => x.funcionario_id === "f2");
    assert.deepStrictEqual([mar.salario, mar.aux_alimentacao, mar.transporte, mar.vales.length, mar.vales[0].valor, mar.vales[0].data], [2000, 640, 294, 1, 100, "2026-10-15"]);
    assert.deepStrictEqual([joa.salario, joa.parte_13, joa.ferias, joa.ajuda, joa.vales.length], [1500, 750, 500, 80, 0]);
    await espera(() => p1.evaluate(() => document.getElementById("folhaModal").style.display === "none"));
    await espera(() => p1.evaluate(() => /Editar folha de Outubro/.test(document.getElementById("btnFolhaMes").innerText)));
    assert.ok((await toast(p1)).includes("lançada"), await toast(p1));
    const out = M1.d.folha_mensal.filter(r => r.mes === 10); assert.strictEqual(out.length, 2);
    assert.strictEqual(out.find(r => r.funcionario_id === "f1").saldo, 2834);
    assert.strictEqual(M1.d.folha_mensal.filter(r => r.mes === 9).length, 2, "setembro não pode mudar");
    assert.deepStrictEqual(M1.d.dias_trabalhados.find(d => d.ano === 2026 && d.mes === 11), { ano: 2026, mes: 11, dias: 20 });
    assert.strictEqual(await p1.evaluate(() => DIAS_TRAB["2026-11"]), 20);
  });
  await teste("reabrir Outubro mostra o que foi salvo (sem duplicar) e liga o botão Excluir", async () => {
    await p1.click("#btnFolhaMes"); await p1.waitForSelector("#folhaModal", { state: "visible" });
    assert.strictEqual(await p1.locator("#folhaCards .fp-card").count(), 2);
    assert.strictEqual(await campo(p1, "Maria", "fp-sal").inputValue(), "2000,00"); assert.strictEqual(await campo(p1, "João", "fp-13").inputValue(), "750,00");
    assert.strictEqual(await p1.locator('#folhaCards .fp-card[data-nome="Maria"] .fp-vv').first().inputValue(), "100,00");
    assert.strictEqual(await p1.evaluate(() => +document.getElementById("folhaDias").value), 20);
    assert.ok(await p1.locator("#folhaExcluir").isVisible());
  });
  await teste("editar e salvar de novo substitui (continua 2 linhas) e diz 'alterada'", async () => {
    await campo(p1, "Maria", "fp-sal").fill("2.100,00"); await p1.click("#folhaSalvar"); await espera(() => chamadas(M1, "salvar_folha_mes").length === 2);
    await espera(async () => (await toast(p1)).includes("alterada"));
    const out = M1.d.folha_mensal.filter(r => r.mes === 10); assert.strictEqual(out.length, 2); assert.strictEqual(out.find(r => r.funcionario_id === "f1").salario, 2100);
    assert.strictEqual(M1.d.vales.filter(v => v.mes === 10).length, 1, "o vale não pode duplicar");
  });
  await teste("excluir a folha: cancelar mantém; confirmar apaga linhas e vales e some do painel", async () => {
    await p1.click("#btnFolhaMes"); await p1.waitForSelector("#folhaModal", { state: "visible" });
    p1.once("dialog", d => d.dismiss()); await p1.click("#folhaExcluir"); await p1.waitForTimeout(300);
    assert.strictEqual(chamadas(M1, "excluir_folha_mes").length, 0); assert.strictEqual(M1.d.folha_mensal.filter(r => r.mes === 10).length, 2);
    p1.once("dialog", d => d.accept()); await p1.click("#folhaExcluir"); await espera(() => chamadas(M1, "excluir_folha_mes").length === 1);
    assert.deepStrictEqual(chamadas(M1, "excluir_folha_mes")[0].corpo, { p_ano: 2026, p_mes: 10 });
    await espera(() => p1.evaluate(() => !DF["OUTUBRO"]));
    assert.strictEqual(M1.d.folha_mensal.filter(r => r.mes === 10).length, 0); assert.strictEqual(M1.d.vales.filter(v => v.mes === 10).length, 0);
    assert.strictEqual(M1.d.folha_mensal.filter(r => r.mes === 9).length, 2, "setembro intacto");
    await espera(() => p1.evaluate(() => /Lançar folha de Outubro/.test(document.getElementById("btnFolhaMes").innerText)));
  });
  await teste("sem erro de JavaScript nesta sequência", async () => { assert.deepStrictEqual(e1, []); });
  await p1.context().close();

  console.log("Folha — cadastro, flags e saída do mês");
  const M2 = montar(); const { page: p2, erros: e2 } = await abrir(browser, M2, "Setembro");
  await teste("Setembro já existe: abre preenchido (edição, não lançamento) com o vale antigo", async () => {
    await p2.click("#btnFolhaMes"); await p2.waitForSelector("#folhaModal", { state: "visible" });
    assert.ok((await p2.innerText("#folhaTitulo")).includes("Editar a folha de Setembro"));
    assert.strictEqual(await campo(p2, "Maria", "fp-sal").inputValue(), "2000,00");
    assert.strictEqual(await p2.locator('#folhaCards .fp-card[data-nome="Maria"] .fp-vv').first().inputValue(), "50,00");
    assert.ok((await p2.locator('#folhaCards .fp-card[data-nome="Maria"] .fp-saldo').innerText()).includes("2.884,00"));
  });
  await teste("nova pessoa: nome vazio, repetido e comprido demais são barrados", async () => {
    const msg = () => p2.innerText("#folhaMsg"); const btn = p2.locator("#folhaModal button", { hasText: /Cadastrar|Adicionar/ }).first();
    await p2.evaluate(() => folhaNovaPessoa(document.createElement("button"))); assert.ok((await msg()).includes("nome"));
    await p2.fill("#folhaNovoNome", "maria"); await p2.evaluate(() => folhaNovaPessoa(document.createElement("button"))); assert.ok((await msg()).includes("Já existe"));
    await p2.evaluate(() => { document.getElementById("folhaNovoNome").value = "x".repeat(41); }); await p2.evaluate(() => folhaNovaPessoa(document.createElement("button"))); assert.ok((await msg()).includes("40"));
    assert.strictEqual(chamadas(M2, "salvar_funcionario").length, 0); assert.strictEqual(await p2.locator("#folhaCards .fp-card").count(), 2);
  });
  await teste("nova pessoa (honorário) é cadastrada sem benefícios e ganha um cartão; nome com HTML não executa", async () => {
    const xss = '<img src=x onerror="window.__xss=1">Ana';
    await p2.fill("#folhaNovoNome", xss); await p2.selectOption("#folhaNovoVinc", "honorario");
    await p2.evaluate(() => folhaNovaPessoa(document.createElement("button"))); await espera(() => chamadas(M2, "salvar_funcionario").length === 1);
    const c = chamadas(M2, "salvar_funcionario")[0].corpo.p;
    assert.deepStrictEqual([c.nome, c.vinculo, c.recebe_alimentacao, c.recebe_transporte, c.ativo], [xss, "honorario", false, false, true]);
    await espera(() => p2.locator("#folhaCards .fp-card").count().then(n => n === 3));
    assert.strictEqual(await p2.evaluate(() => window.__xss), undefined); assert.strictEqual(await p2.locator("#folhaCards img").count(), 0);
    assert.strictEqual(await p2.locator("#folhaCards .fp-card").last().locator(".fp-aux").count(), 0, "honorário não tem alimentação");
    const nome = await p2.locator("#folhaCards .fp-card").last().getAttribute("data-nome"); assert.strictEqual(nome, xss);
  });
  await teste("almoço no local zera a alimentação e, ao salvar, grava no cadastro; 'saiu da folha' também", async () => {
    await p2.locator('#folhaCards .fp-card[data-nome="João"] .fp-chk-al').check();
    assert.strictEqual(await campo(p2, "João", "fp-aux").inputValue(), "0,00");
    await p2.locator('#folhaCards .fp-card[data-nome="Maria"] .fp-chk-at').check();
    await campo(p2, "João", "fp-sal").fill("1.600,00");
    await p2.locator('#folhaCards .fp-card[data-nome^="<img"] .fp-sal').fill("900,00");
    await p2.click("#folhaSalvar"); await espera(() => chamadas(M2, "salvar_folha_mes").length === 1);
    const sf = chamadas(M2, "salvar_funcionario").slice(1).map(c => c.corpo.p);
    const j = sf.find(p => p.id === "f2"), m = sf.find(p => p.id === "f1");
    assert.deepStrictEqual([j.recebe_alimentacao, j.recebe_transporte, j.ativo], [false, true, true]);
    assert.deepStrictEqual([m.recebe_alimentacao, m.recebe_transporte, m.ativo], [true, true, false]);
    assert.strictEqual(M2.d.funcionarios.find(f => f.id === "f1").ativo, false); assert.strictEqual(M2.d.funcionarios.find(f => f.id === "f2").recebe_alimentacao, false);
    const ordem = M2.chamadas.map(c => c.nome); assert.ok(ordem.lastIndexOf("salvar_funcionario") < ordem.indexOf("salvar_folha_mes"), "cadastro grava antes da folha");
    const l = M2.d.folha_mensal.filter(r => r.mes === 9); assert.strictEqual(l.length, 3);
    assert.strictEqual(l.find(r => r.funcionario_id === "f2").aux_alimentacao, 0); assert.strictEqual(l.find(r => r.funcionario_id === "f2").salario, 1600);
  });
  await teste("'Tirar do mês' (com confirmação) retira a pessoa da gravação e apaga o lançamento dela", async () => {
    await p2.click("#btnFolhaMes"); await p2.waitForSelector("#folhaModal", { state: "visible" });
    p2.once("dialog", d => d.accept()); await p2.locator('#folhaCards .fp-card[data-nome="João"] .fp-tirar').click();
    assert.ok((await p2.innerText("#folhaMsg")).includes("João")); await p2.click("#folhaSalvar"); await espera(() => chamadas(M2, "salvar_folha_mes").length === 2);
    const ids = chamadas(M2, "salvar_folha_mes")[1].corpo.p.pessoas.map(x => x.funcionario_id); assert.ok(!ids.includes("f2") && ids.length >= 1, JSON.stringify(ids));
    assert.ok(!M2.d.folha_mensal.some(r => r.mes === 9 && r.funcionario_id === "f2"));
  });
  await teste("se o banco recusar, a tela mostra o erro, não fecha e deixa tentar de novo", async () => {
    await p2.click("#btnFolhaMes").catch(() => { }); await p2.waitForSelector("#folhaModal", { state: "visible" });
    M2.papel = "leitura";
    await p2.locator("#folhaCards .fp-card").first().locator(".fp-sal").fill("1.234,50"); await p2.click("#folhaSalvar");
    await espera(async () => (await p2.innerText("#folhaMsg")).trim().length > 0);
    assert.ok(await p2.locator("#folhaModal").isVisible()); assert.strictEqual(await p2.locator("#folhaSalvar").isDisabled(), false); assert.strictEqual(await p2.innerText("#folhaSalvar"), "Salvar folha");
    M2.papel = "admin"; await p2.click("#folhaSalvar"); await espera(() => p2.evaluate(() => document.getElementById("folhaModal").style.display === "none"));
  });
  await teste("sem erro de JavaScript nesta sequência", async () => { assert.deepStrictEqual(e2, []); });
  await p2.context().close();

  await browser.close(); console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
