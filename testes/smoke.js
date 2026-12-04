const { chromium, criarMock, novaPagina, entrar } = require("./mock");
const mkS = (cod, mes, dia, desc, cat, valor) => ({ codigo: cod, ano: 2026, mes, data: `2026-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`, descricao: desc, categoria: cat, forma_pagamento: "PIX", valor, responsavel: "Rodrigo", observacao: null, comprovante_url: null, origem_aba: "painel", origem_linha: null, excluido_em: null });
(async () => {
  const b = await chromium.launch(); const M = criarMock();
  [8, 9, 10].forEach(m => M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 3000, saidas: 4000, saldo: -1000, saldo_acumulado: 0 }));
  [8, 9, 10].forEach(m => M.d.entradas.push({ ano: 2026, mes: m, semana: 1, culto: "Domingo", tipo: "dizimo", valor: 2000 }));
  M.d.saidas.push(mkS("S1", 9, 5, "Repasse", "Dízimo Aliança", 100), mkS("O1", 10, 5, "Repasse", "Dízimo Aliança", 350), mkS("O2", 10, 6, "Salário Maria", "Funcionários", 2800), mkS("O3", 10, 8, "Aluguel", "Aluguel", 500));
  M.d.funcionarios.push({ id: "f1", nome: "Maria", vinculo: "clt", ativo: true });
  M.d.folha_mensal.push({ ano: 2026, funcionario_id: "f1", mes: 10, salario: 2000, aux_alimentacao: 500, transporte: 300, total: 3000, vales: 0, saldo: 3000, parte_13: 0, ferias: 0, ajuda: 0 });
  const { page, erros } = await novaPagina(b, M);
  await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.click('.ano-card[data-ano="2026"]');
  await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state"));
  await page.evaluate(() => { MES = "Despesas Outubro"; document.getElementById("mesSelect").value = MES; if (!visivel) toggleValores(); });
  for (const aba of ["ano", "geral", "saida", "entrada", "folha", "conferencia", "relatorio"]) {
    await page.evaluate(a => trocarAba(a), aba); await page.waitForTimeout(500);
    const t = (await page.innerText("#pageBody")).length; console.log(aba.padEnd(12), "texto:", t, t < 50 ? "⚠ vazio" : "ok");
  }
  await page.evaluate(() => trocarAba("geral")); await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById("repasseFolha").scrollIntoView()); await page.waitForTimeout(300);
  await page.screenshot({ path: require("os").tmpdir()+"/repasse_desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById("repasseFolha").scrollIntoView()); await page.waitForTimeout(300);
  await page.screenshot({ path: require("os").tmpdir()+"/repasse_mobile.png" });
  console.log("erros JS:", erros); await b.close();
})();
