const assert = require("assert");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 10).join("\n      ")); } }
const mkS = (cod, mes, dia, desc, cat, valor) => ({ codigo: cod, ano: 2026, mes, data: `2026-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`, descricao: desc, categoria: cat, forma_pagamento: "PIX", valor, responsavel: "Rodrigo", observacao: null, comprovante_url: null, origem_aba: "painel", origem_linha: null, excluido_em: null });
function montar(papel) {
  const M = criarMock(); M.papel = papel;
  [8, 9, 10].forEach(m => M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 2000, saidas: 800, saldo: 1200, saldo_acumulado: 1200 }));
  [9, 10].forEach(m => M.d.entradas.push({ ano: 2026, mes: m, semana: 1, culto: "Domingo", tipo: "dizimo", valor: 1500 }));
  M.d.entradas_semanas.push({ ano: 2026, mes: 10, semana: 1, periodo: "01/10 a 07/10" });
  M.d.saidas.push(mkS("S1", 10, 5, "Aluguel", "Aluguel", 500), mkS("S2", 9, 5, "Aluguel", "Aluguel", 500));
  M.d.conferencia_mensal.push({ ano: 2026, mes: 9, saldo_acumulado: 1000, saldo_real: 1000, diferenca: 0, variacao_no_mes: 0 });   // setembro fechado
  return M;
}
async function abrir(browser, papel) {
  const M = montar(papel); const { page, erros } = await novaPagina(browser, M);
  await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.click('.ano-card[data-ano="2026"]');
  await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state"));
  return { M, page, erros };
}
const ir = async (page, aba, mes = "Outubro") => { await page.evaluate(([x, m]) => { MES = "Despesas " + m; document.getElementById("mesSelect").value = MES; trocarAba(x); }, [aba, mes]); await page.waitForTimeout(600); };
const espera = async (fn, ms = 5000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await new Promise(r => setTimeout(r, 50)); } return false; };
const msgDesp = async page => { await page.waitForFunction(() => document.getElementById("despMsg").textContent.trim().length > 0, null, { timeout: 4000 }); return page.innerText("#despMsg"); };
const preencherDespesa = async (page, d) => {
  await page.evaluate(() => abrirDespesa()); await page.waitForSelector("#despModal", { state: "visible" }); await page.waitForTimeout(250);
  const campos = [["#despData", d.data], ["#despDescricao", d.descricao], ["#despCategoria", d.categoria], ["#despValor", d.valor], ["#despResp", d.resp], ["#despLink", d.link]].filter(c => c[1] !== undefined);
  for (let tent = 0; tent < 3; tent++) { for (const [sel, v] of campos) await page.fill(sel, v); if ((await Promise.all(campos.map(([sel]) => page.inputValue(sel)))).every((v, k) => v === campos[k][1])) break; await page.waitForTimeout(150); }
  await page.check("#despDataOk");
};
(async () => {
  const browser = await chromium.launch();

  console.log("Administrador — despesas");
  { const { M, page, erros } = await abrir(browser, "admin"); await ir(page, "saida");
    await teste("lançar despesa: o banco recebe os dados certos e a tela passa a mostrar o novo valor", async () => {
      await preencherDespesa(page, { data: "2026-10-12", descricao: "Conta de luz", categoria: "Utilidades", valor: "123,45", resp: "Rodrigo" });
      page.once("dialog", d => d.accept()); await page.click("#despSalvar"); await espera(() => M.chamadas.some(x => x.nome === "salvar_despesa")); await page.waitForTimeout(500);
      const c = M.chamadas.find(x => x.nome === "salvar_despesa"); assert.ok(c, "RPC não chamada");
      assert.strictEqual(c.corpo.p.valor, 123.45); assert.strictEqual(c.corpo.p.descricao, "Conta de luz"); assert.strictEqual(c.corpo.p.data, "2026-10-12"); assert.strictEqual(c.corpo.p.codigo, undefined);
      assert.ok(M.d.saidas.some(r => r.descricao === "Conta de luz" && r.valor === 123.45));
      assert.ok((await page.innerText("#pageBody")).includes("Utilidades"));
      assert.ok((await page.evaluate(() => document.getElementById("despModal").style.display)) !== "flex");
    });
    await teste("sem marcar 'Conferi a data' não salva (e avisa)", async () => {
      const n = M.chamadas.length; await page.evaluate(() => abrirDespesa()); await page.fill("#despData", "2026-10-13"); await page.fill("#despDescricao", "Teste"); await page.fill("#despCategoria", "Aluguel"); await page.fill("#despValor", "10");
      await page.click("#despSalvar"); await page.waitForTimeout(300);
      assert.strictEqual(M.chamadas.length, n); assert.ok((await msgDesp(page)).includes("Conferi a data"));
      await page.evaluate(() => fecharDespesa());
    });
    await teste("valor zero, texto ou data inválida: não salva e mostra o motivo", async () => {
      const n = M.chamadas.length;
      for (const [valor, texto] of [["0", "valor maior que zero"], ["abc", "valor maior que zero"]]) { await preencherDespesa(page, { data: "2026-10-14", descricao: "X", categoria: "Aluguel", valor }); await page.click("#despSalvar"); await page.waitForTimeout(250); const mm = await msgDesp(page); assert.ok(mm.includes(texto), valor + " :: " + mm); await page.evaluate(() => fecharDespesa()); }
      assert.strictEqual(M.chamadas.length, n);
    });
    await teste("link de comprovante que não é do Google Drive é recusado", async () => {
      const n = M.chamadas.length; await preencherDespesa(page, { data: "2026-10-14", descricao: "X", categoria: "Aluguel", valor: "5", link: "https://site-malicioso.com/x" }); await page.click("#despSalvar"); await page.waitForTimeout(250);
      const mt = await msgDesp(page); assert.ok(mt.includes("Google Drive"), "mensagem: " + mt); assert.strictEqual(M.chamadas.length, n); await page.evaluate(() => fecharDespesa());
    });
    await teste("despesa igual a outra já lançada: pergunta; cancelar não grava", async () => {
      const n = M.chamadas.length; await preencherDespesa(page, { data: "2026-10-05", descricao: "Aluguel", categoria: "Aluguel", valor: "500" });
      let msg = ""; page.once("dialog", d => { msg = d.message(); d.dismiss(); }); await page.click("#despSalvar"); await page.waitForTimeout(300);
      assert.ok(msg.includes("Já existe uma despesa igual")); assert.strictEqual(M.chamadas.length, n); await page.evaluate(() => fecharDespesa());
    });
    await teste("editar: envia o código da despesa e a lista mostra o novo valor", async () => {
      await page.evaluate(() => abrirDespesa("S1")); await page.waitForSelector("#despModal", { state: "visible" }); await page.fill("#despValor", "650,00");
      page.on("dialog", d => d.accept()); await page.click("#despSalvar"); await page.waitForTimeout(900); page.removeAllListeners("dialog");
      const c = M.chamadas.filter(x => x.nome === "salvar_despesa").pop(); assert.strictEqual(c.corpo.p.codigo, "S1"); assert.strictEqual(c.corpo.p.valor, 650);
      assert.strictEqual(M.d.saidas.find(r => r.codigo === "S1").valor, 650);
    });
    await teste("excluir: pede confirmação; cancelar não exclui; aceitar chama o banco", async () => {
      await page.evaluate(() => { DRILL = { level: 2, cat: "Aluguel", desc: "Aluguel" }; renderSaidasAtual(); }); await page.waitForTimeout(500);
      page.once("dialog", d => d.dismiss()); await page.click(".btn-excluir-desp"); await page.waitForTimeout(300); assert.ok(!M.chamadas.some(x => x.nome === "excluir_despesa"));
      page.once("dialog", d => d.accept()); await page.click(".btn-excluir-desp"); await page.waitForTimeout(900);
      assert.ok(M.chamadas.some(x => x.nome === "excluir_despesa" && x.corpo.p_codigo === "S1")); assert.ok(M.d.saidas.find(r => r.codigo === "S1").excluido_em);
    });
    await teste("texto malicioso na descrição aparece como texto e não executa", async () => {
      M.d.saidas.push(mkS("X1", 10, 9, '<img src=x onerror="window.__xss=1">', "Aluguel", 10)); await page.evaluate(() => recarregarDespesas(null, true)); await page.waitForTimeout(500);
      await page.evaluate(() => { DRILL = { level: 1, cat: "Aluguel", desc: null }; renderSaidasAtual(); }); await page.waitForTimeout(500);
      assert.ok((await page.innerText("#pageBody")).includes("<img src=x")); assert.strictEqual(await page.evaluate(() => window.__xss), undefined);
    });
    await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  }

  console.log("Lançador (cobre as férias)");
  { const { M, page, erros } = await abrir(browser, "lancador");
    await teste("vê os botões de lançar; não vê Equipe", async () => {
      await ir(page, "saida"); assert.ok(await page.$("#btnNovaDespesa")); assert.ok(!(await page.isVisible("#navEquipe")));
    });
    await teste("mês aberto: lança despesa normalmente", async () => {
      await preencherDespesa(page, { data: "2026-10-15", descricao: "Material de limpeza", categoria: "Aluguel", valor: "40" }); page.once("dialog", d => d.accept()); await page.click("#despSalvar"); await page.waitForTimeout(900);
      assert.ok(M.d.saidas.some(r => r.descricao === "Material de limpeza"));
    });
    await teste("mês fechado (setembro): o formulário recusa a data e nada é enviado", async () => {
      const n = M.chamadas.length; await preencherDespesa(page, { data: "2026-09-20", descricao: "Atrasada", categoria: "Aluguel", valor: "30" }); await page.click("#despSalvar"); await page.waitForTimeout(300);
      assert.ok((await msgDesp(page)).includes("já foi fechado")); assert.strictEqual(M.chamadas.length, n); await page.evaluate(() => fecharDespesa());
    });
    await teste("mês fechado: lançamentos mostram 'só o administrador altera' e não têm Editar/Excluir", async () => {
      await ir(page, "saida", "Setembro"); await page.evaluate(() => { DRILL = { level: 2, cat: "Aluguel", desc: "Aluguel" }; renderSaidasAtual(); }); await page.waitForTimeout(500);
      assert.ok((await page.innerText("#pageBody")).includes("Mês fechado: só o administrador altera")); assert.strictEqual(await page.$$eval(".btn-editar-desp, .btn-excluir-desp", e => e.length), 0);
    });
    await teste("mês aberto: tem Editar mas não tem Excluir (só o administrador exclui)", async () => {
      await ir(page, "saida", "Outubro"); await page.evaluate(() => { DRILL = { level: 2, cat: "Aluguel", desc: "Aluguel" }; renderSaidasAtual(); }); await page.waitForTimeout(500);
      assert.ok((await page.$$eval(".btn-editar-desp", e => e.length)) >= 1); assert.strictEqual(await page.$$eval(".btn-excluir-desp", e => e.length), 0);
    });
    await teste("se o banco recusar (mês fechado no servidor), a mensagem do banco aparece", async () => {
      await page.evaluate(() => { window.mesBloqueadoPraMim = () => false; }); await preencherDespesa(page, { data: "2026-09-21", descricao: "Burla", categoria: "Aluguel", valor: "9" }); page.once("dialog", d => d.accept()); await page.click("#despSalvar");
      assert.ok((await msgDesp(page)).includes("já foi fechado")); assert.ok(!M.d.saidas.some(r => r.descricao === "Burla"));
    });
    await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  }

  console.log("Leitura (só consulta)");
  { const { M, page, erros } = await abrir(browser, "leitura");
    await teste("nenhum botão de lançar, editar ou excluir; sem Equipe", async () => {
      await ir(page, "saida"); assert.ok(!(await page.$("#btnNovaDespesa"))); await page.evaluate(() => { DRILL = { level: 2, cat: "Aluguel", desc: "Aluguel" }; renderSaidasAtual(); }); await page.waitForTimeout(400);
      assert.strictEqual(await page.$$eval(".btn-editar-desp, .btn-excluir-desp", e => e.length), 0); assert.ok(!(await page.isVisible("#navEquipe")));
      await ir(page, "entrada"); assert.ok(!(await page.$("#btnLancarSemana")));
    });
    await teste("abrirDespesa() direto não faz nada (a tela não deixa) e o banco não é chamado", async () => {
      await page.evaluate(() => abrirDespesa()); assert.ok((await page.evaluate(() => document.getElementById("despModal").style.display)) !== "flex"); assert.strictEqual(M.chamadas.length, 0);
    });
    await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  }

  console.log("Administrador — entradas e equipe");
  { const { M, page, erros } = await abrir(browser, "admin"); await ir(page, "entrada");
    await teste("lançar semana de entradas: envia as linhas e o total da tela muda", async () => {
      await page.evaluate(() => abrirEntradaSemana(10, 2)); await page.waitForSelector("#entModal", { state: "visible" });
      const inp = await page.$$("#entCultos .ent-in"); assert.ok(inp.length > 0); await inp[0].fill("1.000,00");
      await page.click("#entSalvar"); await espera(() => M.chamadas.some(x => x.nome === "salvar_semana_entradas")); await page.waitForTimeout(500);
      const c = M.chamadas.find(x => x.nome === "salvar_semana_entradas"); assert.ok(c, "RPC não chamada"); assert.strictEqual(c.corpo.p_ano, 2026); assert.strictEqual(c.corpo.p_mes, 10); assert.strictEqual(c.corpo.p_semana, 2);
      assert.strictEqual(c.corpo.p_linhas.reduce((s, l) => s + l.valor, 0), 1000); assert.ok(M.d.entradas.some(r => r.mes === 10 && r.semana === 2 && r.valor === 1000));
    });
    await teste("semana sem nenhum valor não é enviada", async () => {
      const n = M.chamadas.length; await page.evaluate(() => abrirEntradaSemana(10, 3)); await page.waitForSelector("#entModal", { state: "visible" }); await page.click("#entSalvar"); await page.waitForTimeout(300);
      assert.strictEqual(M.chamadas.length, n); assert.ok((await page.innerText("#entMsg")).includes("Informe pelo menos um valor")); await page.evaluate(() => fecharEntradaSemana());
    });
    await teste("Equipe: cadastrar pessoa envia nome, e-mail e papel; e-mail inválido não envia", async () => {
      await page.evaluate(() => abrirEquipe()); await page.waitForSelector("#btnEquipeNova"); await page.click("#btnEquipeNova"); await page.waitForSelector("#equipeModal", { state: "visible" });
      await page.fill("#eqEmail", "sem-arroba"); await page.fill("#eqNome", "Maria"); await page.click("#eqSalvar"); await page.waitForTimeout(250);
      assert.ok((await page.innerText("#eqMsg")).includes("e-mail válido")); assert.ok(!M.chamadas.some(x => x.nome === "salvar_usuario"));
      await page.fill("#eqEmail", "Maria@Igreja.com"); await page.selectOption("#eqPapel", "lancador"); await page.click("#eqSalvar"); await espera(() => M.chamadas.some(x => x.nome === "salvar_usuario")); await page.waitForTimeout(400);
      const c = M.chamadas.find(x => x.nome === "salvar_usuario"); assert.deepStrictEqual({ e: c.corpo.p.email, n: c.corpo.p.nome, p: c.corpo.p.papel }, { e: "maria@igreja.com", n: "Maria", p: "lancador" });
      assert.ok((await page.innerText("#equipeLista")).includes("maria@igreja.com"));
    });
    await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  }
  console.log("Fechamento do mês");
  { const { M, page, erros } = await abrir(browser, "admin"); await ir(page, "conferencia");
    await page.evaluate(() => { window.__toasts = []; const o = mostrarToast; window.mostrarToast = (m, ...r) => { window.__toasts.push(String(m)); return o(m, ...r); }; });
    await teste("administrador lança o fechamento de outubro: o banco recebe o saldo real e o aviso aparece como texto limpo", async () => {
      await page.evaluate(() => abrirFechamento(10)); await page.waitForSelector("#fechModal", { state: "visible" }); await page.fill("#fechValor", "12.345,67"); await page.fill("#fechObs", "Conferido no extrato");
      await page.click("#fechSalvar"); await espera(() => M.chamadas.some(x => x.nome === "fechamentos")); await page.waitForTimeout(500);
      const c = M.chamadas.find(x => x.nome === "fechamentos"); assert.ok(c); assert.strictEqual(c.corpo.mes, 10); assert.strictEqual(c.corpo.saldo_real, 12345.67); assert.strictEqual(c.corpo.observacao, "Conferido no extrato");
      const t = await page.evaluate(() => window.__toasts); assert.ok(t.some(x => x.includes("Fechamento de Outubro salvo")), JSON.stringify(t)); assert.ok(!t.some(x => /<svg|<span/.test(x)), "aviso com código de ícone: " + JSON.stringify(t));
    });
    await teste("valor não numérico não é enviado", async () => {
      const n = M.chamadas.length; await page.evaluate(() => abrirFechamento(9)); await page.waitForSelector("#fechModal", { state: "visible" }); await page.fill("#fechValor", "abc"); await page.click("#fechSalvar"); await page.waitForTimeout(250);
      assert.strictEqual(M.chamadas.length, n); assert.ok((await page.innerText("#fechMsg")).includes("números")); await page.evaluate(() => fecharFechamento());
    });
    await teste("nenhum aviso (toast) do painel contém código de ícone", async () => { const t = await page.evaluate(() => window.__toasts); assert.ok(!t.some(x => /<svg|<span|&lt;/.test(x)), JSON.stringify(t)); });
    await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  }
  { const { M, page } = await abrir(browser, "lancador"); await ir(page, "conferencia");
    await teste("lançador não tem botão de lançar fechamento e abrirFechamento() não faz nada", async () => {
      assert.ok(!(await page.$("#btnLancarFech"))); await page.evaluate(() => abrirFechamento(10)); assert.ok((await page.evaluate(() => document.getElementById("fechModal").style.display)) !== "flex"); assert.ok(!M.chamadas.some(x => x.nome === "fechamentos"));
    });
  }
  await browser.close(); console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
