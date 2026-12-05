// Contas (só administrador): tela, card do início, cadastro, pagamento, exclusão, importação da planilha e permissões.
const assert = require("assert");
const ExcelJS = require("exceljs");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 6).join("\n      ")); } }
const espera = async (fn, ms = 6000) => { const t = Date.now(); let ult; while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch (e) { ult = e; } await new Promise(r => setTimeout(r, 80)); } throw new Error("tempo esgotado" + (ult ? ": " + ult.message : "")); };

// Relógio fixo: "hoje" é 10/12/2026 (quinta-feira), para os vencimentos não dependerem do dia em que o teste roda.
const RELOGIO = `(()=>{const R=Date,off=new R("2026-12-10T10:00:00").getTime()-R.now();class D extends R{constructor(...a){if(a.length===0)super(R.now()+off);else super(...a);}static now(){return R.now()+off;}}window.Date=D;})();`;
const cc = (id, descricao, venc, valor, extra = {}) => ({ id, descricao, vencimento: venc, valor, ano: +venc.slice(0, 4), mes: +venc.slice(5, 7), forma: "BOLETO", grupo: "igreja", pago: false, pago_em: null, observacao: null, excluido_em: null, origem: "manual", ...extra });
function montar(papel = "admin") {
  const M = criarMock(); M.papel = papel;
  for (let m = 1; m <= 10; m++) M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 1000, saidas: 500, saldo: 500, saldo_acumulado: 500 * m });
  M.d.contas.push(
    cc("a1", "Aluguel Est. do BV 06", "2026-12-01", 4000, { pago: true, pago_em: "2026-12-01", forma: "PIX" }),
    cc("a2", "Light BV 06", "2026-12-04", 2491.33, { grupo: "outras" }),            // vencida há 6 dias
    cc("a3", "Águas do Rio BV 06", "2026-12-10", null),                              // vence hoje, sem valor
    cc("a4", "Seguro Prédio Allianz", "2026-12-14", 723.58),                         // em 4 dias
    cc("a5", "Internet", "2026-12-28", 150, { grupo: "outras" }),                    // a vencer
    cc("a6", "Parcela carro", "2026-11-20", 500, { grupo: "outras" }),               // vencida, de novembro
    cc("a7", "Conta antiga apagada", "2026-12-12", 99, { excluido_em: "2026-12-01T00:00:00Z" }),
    cc("a8", "Cartão", "2026-12-17", 300),                                           // em 7 dias (limite da janela)
    cc("a9", "Fora da janela", "2026-12-18", 100)                                    // em 8 dias
  );
  return M;
}
async function abrir(browser, M, opts = {}) {
  const { page, erros, ctx } = await novaPagina(browser, M, { data: RELOGIO, ...opts }); page.dialogs = [];
  page.on("dialog", d => { page.dialogs.push(d.message()); d.accept(); });
  page.reqs = []; page.on("request", r => { if (/\/rest\/v1\/contas/.test(r.url())) page.reqs.push(r.url()); });
  await entrar(page); await page.waitForSelector(".welcome, .ano-card", { timeout: 8000 });
  return { page, erros, ctx };
}
async function irContas(page) { await page.evaluate(() => abrirContas()); await espera(() => page.$("#ctTabela, #ctVazio")); }
const chamadas = (M, nome) => M.chamadas.filter(c => c.nome === nome);
const toast = page => page.evaluate(() => [...document.querySelectorAll(".comp-toast")].map(t => t.textContent).join(" | "));
const linhas = page => page.evaluate(() => [...document.querySelectorAll("#ctTabela tr.ct-linha")].map(tr => tr.dataset.id));
const txt = (page, sel) => page.evaluate(s => (document.querySelector(s) || {}).textContent || "", sel);
const linhaTxt = (page, id) => page.evaluate(i => (document.querySelector(`tr.ct-linha[data-id="${i}"]`) || {}).textContent || "", id);

(async () => {
  const browser = await chromium.launch();

  console.log("Contas — quem pode ver");
  for (const papel of ["lancador", "leitura"]) await teste(`${papel}: sem menu, sem card, não abre a tela e o banco recusa`, async () => {
    const M = montar(papel); const { page, erros, ctx } = await abrir(browser, M);
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.getElementById("navContas")).display), "none");
    assert.strictEqual(await page.locator("#cardContasInicio").count(), 0);
    await page.evaluate(() => abrirContas()); assert.strictEqual(await page.evaluate(() => TELA), "home", "a tela não pode abrir");
    assert.strictEqual(page.reqs.length, 0, "nem deve pedir as contas ao banco");
    const r = await page.evaluate(async () => { try { await dbEscrever("POST", "rpc/salvar_conta", { p: { descricao: "X", vencimento: "2026-12-20", forma: "PIX", grupo: "igreja" } }, "return=representation"); return "gravou"; } catch (e) { return "recusou " + e.status; } });
    assert.strictEqual(r, "recusou 403"); assert.strictEqual(M.d.contas.length, 9, "nada pode ter mudado");
    assert.deepStrictEqual(erros, []); await ctx.close();
  });

  console.log("Contas — card da página inicial");
  await teste("admin: o card conta vencidas, vencem hoje e próximos 7 dias (sem pagas, sem apagadas, sem o dia 18)", async () => {
    const { page, erros, ctx } = await abrir(browser, montar());
    await espera(() => page.evaluate(() => document.getElementById("homeCtVencN") && document.getElementById("homeCtVencN").textContent !== "…"));
    assert.strictEqual(await txt(page, "#homeCtVencN"), "2"); assert.ok((await txt(page, "#homeCtVencV")).includes("2.991,33"), await txt(page, "#homeCtVencV"));
    assert.strictEqual(await txt(page, "#homeCtHojeN"), "1"); assert.strictEqual((await txt(page, "#homeCtHojeV")).trim(), "· sem valor");
    assert.strictEqual(await txt(page, "#homeCtProxN"), "2"); assert.ok((await txt(page, "#homeCtProxV")).includes("1.023,58"), await txt(page, "#homeCtProxV"));
    assert.ok((await txt(page, "#homeCtBadge")).includes("2 vencidas"));
    const lista = await txt(page, "#homeCtLista"); assert.ok(lista.includes("Parcela carro") && lista.includes("Light BV 06"), lista);
    assert.ok(!lista.includes("apagada") && !lista.includes("Fora da janela"));
    await page.click("#cardContasInicio"); await espera(() => page.$("#ctTabela")); assert.strictEqual(await page.evaluate(() => TELA), "contas");
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("sem nada a pagar, o card avisa e não mostra selo", async () => {
    const M = montar(); M.d.contas.forEach(c => { c.pago = true; c.pago_em = c.vencimento; });
    const { page, erros, ctx } = await abrir(browser, M);
    await espera(() => page.evaluate(() => /Nenhuma conta/.test(document.getElementById("homeCtLista").textContent)));
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.getElementById("homeCtBadge")).display), "none");
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("se o banco ainda não tem a tabela, o card orienta rodar a migração e a página não quebra", async () => {
    const M = montar(); const { page, erros, ctx } = await novaPagina(browser, M, { data: RELOGIO });
    await page.route("**/rest/v1/contas*", r => r.fulfill({ status: 404, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ message: "Could not find the table 'public.contas' in the schema cache" }) }));
    await entrar(page); await espera(() => page.evaluate(() => /migracao_contas/.test((document.getElementById("homeCtLista") || {}).textContent || "")));
    assert.deepStrictEqual(erros, []); await ctx.close();
  });

  console.log("Contas — tela do mês");
  await teste("lista o mês atual com situação, totais e alerta; contas apagadas não aparecem", async () => {
    const { page, erros, ctx } = await abrir(browser, montar()); await irContas(page);
    assert.strictEqual(await txt(page, "#ctMesNome"), "Dezembro de 2026");
    assert.deepStrictEqual(await linhas(page), ["a1", "a2", "a3", "a4", "a8", "a9", "a5"]);
    assert.ok((await linhaTxt(page, "a1")).includes("Paga em 01/12"));
    assert.ok((await linhaTxt(page, "a2")).includes("Vencida há 6 dias"));
    assert.ok((await linhaTxt(page, "a3")).includes("Vence hoje") && (await linhaTxt(page, "a3")).includes("a preencher"));
    assert.ok((await linhaTxt(page, "a4")).includes("Vence em 4 dias"));
    assert.ok((await linhaTxt(page, "a5")).includes("A vencer"));
    const resumo = await txt(page, "#ctResumo");   // total = 4000 + 2491,33 + 723,58 + 150 + 300 + 100 ; pago = 4000
    assert.ok(resumo.includes("7.764,91") && resumo.includes("3.764,91"), resumo);
    const alerta = await txt(page, "#ctAlerta");
    assert.ok(/2 contas vencidas/.test(alerta) && alerta.includes("2.991,33") && alerta.includes("1 conta vence hoje") && alerta.includes("1 conta sem valor"), alerta);
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("vencidas de meses anteriores aparecem numa tabela própria, e sumem quando o grupo filtrado não as tem", async () => {
    const { page, erros, ctx } = await abrir(browser, montar()); await irContas(page);
    assert.ok((await txt(page, "#ctTabAnt")).includes("Parcela carro"));
    await page.selectOption("#ctGrupo", "igreja"); assert.strictEqual(await page.locator("#ctTabAnt").count(), 0);
    assert.ok(!(await linhas(page)).includes("a2") && (await linhas(page)).includes("a4"));
    await page.selectOption("#ctGrupo", "outras"); assert.deepStrictEqual((await linhas(page)).sort(), ["a2", "a5"]);
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("'Mostrar pagas' esconde as pagas; mês sem contas mostra a mensagem; navegar entre meses e virar o ano", async () => {
    const { page, erros, ctx } = await abrir(browser, montar()); await irContas(page);
    await page.uncheck("#ctPagas"); assert.ok(!(await linhas(page)).includes("a1")); await page.check("#ctPagas"); assert.ok((await linhas(page)).includes("a1"));
    await page.click("#ctMesProx"); await espera(() => page.$("#ctVazio")); assert.strictEqual(await txt(page, "#ctMesNome"), "Janeiro de 2027"); assert.ok((await txt(page, "#ctVazio")).includes("Nenhuma conta em Janeiro de 2027"));
    await page.click("#ctMesAnt"); await espera(() => page.$("#ctTabela")); assert.strictEqual(await txt(page, "#ctMesNome"), "Dezembro de 2026");
    await page.click("#ctMesAnt"); await espera(async () => (await txt(page, "#ctMesNome")) === "Novembro de 2026" && (await linhas(page)).includes("a6"));
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("textos digitados com HTML aparecem como texto (nada executa) e o olho borra os valores", async () => {
    const M = montar(); M.d.contas.push(cc("x1", '<img src=x onerror="window.__xss=1">Teste', "2026-12-20", 10, { observacao: "<b>negrito</b>" }));
    const { page, erros, ctx } = await abrir(browser, M); await irContas(page);
    assert.ok((await linhaTxt(page, "x1")).includes("<img src=x")); assert.strictEqual(await page.evaluate(() => window.__xss), undefined);
    assert.strictEqual(await page.locator("tr.ct-linha[data-id=x1] b").count(), 0);
    const borrados = () => page.evaluate(() => [...document.querySelectorAll("#ctTabela .cmp-valor, #ctResumo .hero-value")].filter(e => /blur/.test(getComputedStyle(e).filter) || e.classList.contains("val-oculto") || (e.closest(".val-oculto"))).length);
    assert.ok(await borrados() >= 5, "valores deveriam começar ocultos: " + await borrados());
    await page.click("#eyeBtn"); await espera(async () => (await borrados()) === 0);
    assert.deepStrictEqual(erros, []); await ctx.close();
  });

  await teste("com animações ligadas (como no navegador de verdade) a tabela e os totais ficam visíveis, também ao trocar de mês", async () => {
    const { page, erros, ctx } = await abrir(browser, montar()); await page.emulateMedia({ reducedMotion: "no-preference" });
    const visiveis = () => page.evaluate(() => { const l = [...document.querySelectorAll("#ctCorpo .fade-in")]; return l.length >= 2 && l.every(e => e.classList.contains("show") && getComputedStyle(e).opacity !== "0"); });
    await irContas(page); await espera(visiveis, 4000);
    await page.click("#ctMesAnt"); await espera(async () => (await txt(page, "#ctMesNome")) === "Novembro de 2026"); await espera(visiveis, 4000);
    await page.selectOption("#ctGrupo", "outras"); await espera(visiveis, 4000);
    assert.deepStrictEqual(erros, []); await ctx.close();
  });

  console.log("Contas — cadastrar, editar, pagar, excluir");
  await teste("nova conta: valida os campos e grava (valor vazio permitido)", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irContas(page);
    await page.click("#btnContaNova"); await page.waitForSelector("#ctModal", { state: "visible" });
    await page.click("#ctmSalvar"); assert.ok((await txt(page, "#ctmMsg")).includes("nome da conta")); assert.strictEqual(chamadas(M, "salvar_conta").length, 0);
    await page.fill("#ctmDesc", "Gás  do   salão"); await page.fill("#ctmValor", "abc"); await page.click("#ctmSalvar"); assert.ok((await txt(page, "#ctmMsg")).includes("Valor inválido"));
    await page.fill("#ctmValor", "0"); await page.click("#ctmSalvar"); assert.ok((await txt(page, "#ctmMsg")).includes("Valor inválido"));
    await page.fill("#ctmValor", ""); await page.fill("#ctmVenc", ""); await page.click("#ctmSalvar"); assert.ok((await txt(page, "#ctmMsg")).includes("vencimento"));
    await page.fill("#ctmVenc", "2026-12-22"); await page.selectOption("#ctmGrupo", "outras"); await page.selectOption("#ctmForma", "PIX"); await page.fill("#ctmObs", "parcela 2 de 5");
    await page.click("#ctmSalvar"); await espera(async () => (await page.locator("#ctModal").evaluate(e => e.style.display)) === "none");
    const b = chamadas(M, "salvar_conta"); assert.strictEqual(b.length, 1);
    assert.deepStrictEqual(b[0].corpo.p, { descricao: "Gás do salão", valor: null, vencimento: "2026-12-22", forma: "PIX", grupo: "outras", observacao: "parcela 2 de 5" });
    await espera(async () => (await txt(page, "#ctTabela")).includes("Gás do salão")); await espera(async () => (await toast(page)).includes("cadastrada"));
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("valor com vírgula e milhar vira número; salvar com vencimento em outro mês leva a tela para esse mês", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irContas(page);
    await page.click("#btnContaNova"); await page.fill("#ctmDesc", "Seguro"); await page.fill("#ctmValor", "1.234,50"); await page.fill("#ctmVenc", "2027-01-05"); await page.click("#ctmSalvar");
    await espera(async () => (await txt(page, "#ctMesNome")) === "Janeiro de 2027"); assert.strictEqual(chamadas(M, "salvar_conta")[0].corpo.p.valor, 1234.5);
    await espera(async () => (await txt(page, "#ctTabela")).includes("1.234,50")); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("editar: abre preenchido, grava com o mesmo id; o servidor recusando mostra o motivo e não fecha", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irContas(page);
    await page.click("tr.ct-linha[data-id=a3] .ct-editar"); await page.waitForSelector("#ctModal", { state: "visible" });
    assert.strictEqual(await page.inputValue("#ctmDesc"), "Águas do Rio BV 06"); assert.strictEqual(await page.inputValue("#ctmValor"), ""); assert.strictEqual(await page.inputValue("#ctmVenc"), "2026-12-10");
    await page.fill("#ctmValor", "87,40"); await page.click("#ctmSalvar"); await espera(async () => (await linhaTxt(page, "a3")).includes("87,40")); await espera(async () => (await page.locator("#ctModal").evaluate(e => e.style.display)) === "none");
    assert.strictEqual(chamadas(M, "salvar_conta")[0].corpo.p.id, "a3"); assert.strictEqual(M.d.contas.find(c => c.id === "a3").valor, 87.4);
    await page.click("tr.ct-linha[data-id=a3] .ct-editar"); await page.evaluate(() => { dbEscrever = async () => { const e = new Error("Sem permissão para mexer nas contas"); e.status = 403; throw e; }; });
    await page.click("#ctmSalvar"); await espera(async () => (await txt(page, "#ctmMsg")).includes("administrador"));
    assert.strictEqual(await page.locator("#ctModal").evaluate(e => e.style.display), "flex"); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("pagar: pede data e valor; conta sem valor exige informar; paga muda situação e totais; desfazer volta", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irContas(page);
    await page.click("tr.ct-linha[data-id=a3] .ct-pagar"); await page.waitForSelector("#ctPagModal", { state: "visible" });
    assert.strictEqual(await page.inputValue("#ctpData"), "2026-12-10"); assert.ok((await txt(page, "#ctpInfo")).includes("ainda não tem valor"));
    await page.click("#ctpSalvar"); assert.ok((await txt(page, "#ctpMsg")).includes("valor pago")); assert.strictEqual(chamadas(M, "marcar_conta_paga").length, 0);
    await page.fill("#ctpValor", "95,10"); await page.click("#ctpSalvar"); await espera(async () => (await linhaTxt(page, "a3")).includes("Paga em 10/12"));
    assert.deepStrictEqual(chamadas(M, "marcar_conta_paga")[0].corpo, { p_id: "a3", p_pago: true, p_data: "2026-12-10", p_valor: 95.1 });
    assert.ok((await linhaTxt(page, "a3")).includes("95,10")); assert.ok(!(await txt(page, "#ctAlerta")).includes("vence hoje"));
    await page.click("tr.ct-linha[data-id=a4] .ct-pagar"); assert.strictEqual(await page.inputValue("#ctpValor"), "723,58"); await page.click("#ctpSalvar");
    await espera(async () => (await linhaTxt(page, "a4")).includes("Paga em"));
    await page.click("tr.ct-linha[data-id=a4] .ct-desfazer"); await espera(async () => (await linhaTxt(page, "a4")).includes("Vence em 4 dias"));
    assert.ok(page.dialogs.some(d => /Desfazer o pagamento/.test(d))); assert.strictEqual(M.d.contas.find(c => c.id === "a4").pago, false);
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("pagar uma vencida de mês anterior pela tabela de anteriores", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irContas(page);
    await page.click("#ctTabAnt tr.ct-linha[data-id=a6] .ct-pagar"); await page.fill("#ctpData", "2026-12-09"); await page.click("#ctpSalvar");
    await espera(async () => (await page.locator("#ctTabAnt").count()) === 0); assert.strictEqual(M.d.contas.find(c => c.id === "a6").pago_em, "2026-12-09"); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("excluir: pede confirmação, tira da lista e fica marcada como excluída no banco", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irContas(page);
    await page.click("tr.ct-linha[data-id=a5] .ct-excluir"); await espera(async () => !(await linhas(page)).includes("a5"));
    assert.ok(page.dialogs.some(d => /Excluir a conta Internet/.test(d))); assert.ok(M.d.contas.find(c => c.id === "a5").excluido_em); await espera(async () => (await toast(page)).includes("excluída"));
    assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("Atualizar na tela de contas recarrega as contas (e não os anos)", async () => {
    const M = montar(); const { page, erros, ctx } = await abrir(browser, M); await irContas(page);
    M.d.contas.push(cc("n1", "Conta nova de fora", "2026-12-21", 70)); await page.click("#refreshBtn");
    await espera(async () => (await linhas(page)).includes("n1")); assert.strictEqual(await page.evaluate(() => TELA), "contas"); assert.deepStrictEqual(erros, []); await ctx.close();
  });

  console.log("Contas — importar planilha");
  async function planilha(linhasXlsx, nomeAba = "CONTROLE(DEZ)") {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(nomeAba);
    ws.addRow(["IDENTIFICAÇÃO", "VALORES", "VENCIMENTO", "PAGO", "MÉTODO", "DIAS/STATUS", "Coluna 1", "DATA HOJE"]);
    linhasXlsx.forEach(l => ws.addRow(l)); wb.addWorksheet("AVISOS").addRow(["x"]);
    return Buffer.from(await wb.xlsx.writeBuffer());
  }
  const D = (a, m, d) => new Date(Date.UTC(a, m - 1, d));
  async function abrirImport(browser, M, linhasXlsx) {
    const r = await abrir(browser, M); await irContas(r.page); await r.page.click("#btnContasImportar"); await r.page.waitForSelector("#ctImpModal", { state: "visible" });
    await r.page.setInputFiles("#ctiArq", { name: "12 - DEZ CONTROLE DE CONTAS - 2026.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: await planilha(linhasXlsx) });
    await espera(() => r.page.$("#ctiLista tbody tr")); return r;
  }
  const L = [["Aluguel Est. do BV 06", 4000, D(2026, 12, 1), true, "PIX", -3, "N"], ["Águas do Rio BV 06", null, D(2026, 12, 1), true, "BOLETO"], ["DARF contador", 321.5, D(2026, 12, 20), false, "BOLETO"],
    ["Faculdade jessica", 620, D(2026, 12, 4), false, "PIX"], ["Sem data", 10, null, false, "BOLETO"], ["Light BV 06", 2491.33, D(2026, 12, 4), false, "BOLETO"], [null, null, null, null, null], ["Cartão", { formula: "A1", result: 1500.4 }, D(2026, 12, 15), false, "OUTRO"]];
  await teste("lê a aba de controle, sugere grupo, marca as já existentes e as sem data como não importáveis", async () => {
    const { page, erros, ctx } = await abrirImport(browser, montar(), L);
    const r = await txt(page, "#ctiResumo"); assert.ok(/7 linhas com conta/.test(r) && /4 novas/.test(r) && r.includes("2 já existem") && r.includes("1 sem vencimento"), r);   // Aluguel (01/12) e Light BV 06 (04/12) já estão no banco
    const info = await page.evaluate(() => [...document.querySelectorAll("#ctiLista tbody tr")].map(tr => ({ nome: tr.children[1].textContent.replace(/\s+/g, " ").trim(), marcado: tr.querySelector(".cti-sel").checked, bloq: tr.querySelector(".cti-sel").disabled, grupo: tr.querySelector(".cti-grupo").value, venc: tr.children[2].textContent, forma: tr.children[4].textContent, pago: tr.children[5].textContent })));
    const por = n => info.find(i => i.nome.startsWith(n));
    assert.strictEqual(por("DARF").grupo, "igreja"); assert.strictEqual(por("Faculdade").grupo, "outras"); assert.strictEqual(por("Light BV").bloq, true); assert.ok(por("Light BV").nome.includes("já existe"));
    assert.strictEqual(por("Sem data").bloq, true); assert.strictEqual(por("Aluguel").bloq, true); assert.strictEqual(por("Aluguel").pago, "Sim"); assert.strictEqual(por("Aluguel").venc, "01/12"); assert.strictEqual(por("Cartão").forma, "OUTRO");
    assert.strictEqual(await txt(page, "#ctiSalvar"), "Importar 4 contas"); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("importa só as marcadas, com o grupo escolhido; valor vazio e fórmula são lidos; o banco não repete as existentes", async () => {
    const M = montar(); const { page, erros, ctx } = await abrirImport(browser, M, L);
    await page.locator("#ctiLista tbody tr", { hasText: "Faculdade" }).locator(".cti-sel").uncheck(); assert.strictEqual(await txt(page, "#ctiSalvar"), "Importar 3 contas");
    await page.locator("#ctiLista tbody tr", { hasText: "Águas" }).locator(".cti-grupo").selectOption("outras");
    await page.click("#ctiSalvar"); await espera(async () => (await page.locator("#ctImpModal").evaluate(e => e.style.display)) === "none");
    const c = chamadas(M, "salvar_contas_lote"); assert.strictEqual(c.length, 1); assert.strictEqual(c[0].corpo.p.origem, "importacao");
    const env = c[0].corpo.p.contas.map(x => x.descricao + "|" + x.valor + "|" + x.vencimento + "|" + x.forma + "|" + x.grupo + "|" + x.pago);
    assert.deepStrictEqual(env.sort(), ["Cartão|1500.4|2026-12-15|OUTRO|outras|false", "DARF contador|321.5|2026-12-20|BOLETO|igreja|false", "Águas do Rio BV 06|null|2026-12-01|BOLETO|outras|true"].sort());
    await espera(async () => (await toast(page)).includes("3 contas importadas")); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("botões 'Todas como...' mudam os grupos; nada marcado desliga o botão", async () => {
    const { page, erros, ctx } = await abrirImport(browser, montar(), L);
    await page.click("text=Todas como Outras"); assert.strictEqual(await page.evaluate(() => [...document.querySelectorAll("#ctiLista .cti-grupo:not(:disabled)")].every(s => s.value === "outras")), true);
    await page.evaluate(() => document.querySelectorAll("#ctiLista .cti-sel:not(:disabled)").forEach(c => { c.checked = false; })); await page.locator("#ctiLista").dispatchEvent("change");
    assert.strictEqual(await page.locator("#ctiSalvar").isDisabled(), true); assert.deepStrictEqual(erros, []); await ctx.close();
  });
  await teste("arquivo errado (não é .xlsx, sem colunas, vazio) mostra o motivo e não deixa importar", async () => {
    const r = await abrir(browser, montar()); await irContas(r.page); await r.page.click("#btnContasImportar");
    await r.page.setInputFiles("#ctiArq", { name: "contas.csv", mimeType: "text/csv", buffer: Buffer.from("a,b") }); await espera(async () => (await txt(r.page, "#ctiMsg")).includes(".xlsx"));
    const wb = new ExcelJS.Workbook(); wb.addWorksheet("Outra").addRow(["Nome", "Telefone"]);
    await r.page.setInputFiles("#ctiArq", { name: "x.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from(await wb.xlsx.writeBuffer()) }); await espera(async () => (await txt(r.page, "#ctiMsg")).includes("Não achei as colunas"));
    await r.page.setInputFiles("#ctiArq", { name: "y.xlsx", mimeType: "application/octet-stream", buffer: await planilha([]) }); await espera(async () => (await txt(r.page, "#ctiMsg")).includes("nenhuma conta"));
    assert.strictEqual(await r.page.locator("#ctiSalvar").isDisabled(), true); assert.strictEqual(chamadas(r.page.M || { chamadas: [] }, "salvar_contas_lote").length, 0); assert.deepStrictEqual(r.erros, []); await r.ctx.close();
  });
  await teste("se o banco recusa uma linha, mostra 'Linha N' e nada é importado", async () => {
    const M = montar(); const { page, erros, ctx } = await abrirImport(browser, M, [["Boa", 10, D(2026, 12, 20), false, "PIX"], ["Ruim", 5000000000, D(2026, 12, 21), false, "PIX"]]);
    await page.click("#ctiSalvar"); await espera(async () => /Linha 2/.test(await txt(page, "#ctiMsg")));
    assert.strictEqual(M.d.contas.length, 9); assert.strictEqual(await page.locator("#ctImpModal").evaluate(e => e.style.display), "flex"); assert.deepStrictEqual(erros, []); await ctx.close();
  });

  await browser.close();
  console.log(`\n${ok} ok, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
