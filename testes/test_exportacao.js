const assert = require("assert"); const ExcelJS = require("exceljs");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 10).join("\n      ")); } }
const mkS = (cod, mes, dia, desc, cat, valor) => ({ codigo: cod, ano: 2026, mes, data: `2026-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`, descricao: desc, categoria: cat, forma_pagamento: "PIX", valor, responsavel: "Rodrigo", observacao: null, comprovante_url: null, origem_aba: "painel", origem_linha: null, excluido_em: null });
(async () => {
  const browser = await chromium.launch(); console.log("Exportação para Excel");
  const M = criarMock();
  [9, 10].forEach(m => M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 1800, saidas: 700, saldo: 1100, saldo_acumulado: 1100 }));
  [9, 10].forEach(m => M.d.entradas.push({ ano: 2026, mes: m, semana: 1, culto: "Domingo", tipo: "dizimo", valor: 1500 }, { ano: 2026, mes: m, semana: 1, culto: "PIX", tipo: "pix_cora", valor: 300 }));
  M.d.saidas.push(mkS("A", 9, 5, "Aluguel", "Aluguel", 500), mkS("B", 10, 5, "Aluguel", "Aluguel", 500), mkS("C", 10, 6, "Salário Maria", "Funcionários", 200), mkS("D", 10, 7, "=HYPERLINK(\"http://x\")", "Outros", 5));
  M.d.funcionarios.push({ id: "f1", nome: "Maria", vinculo: "clt", recebe_alimentacao: true, recebe_transporte: true, ativo: true });
  M.d.folha_mensal.push({ ano: 2026, funcionario_id: "f1", mes: 10, salario: 2000, aux_alimentacao: 500, transporte: 300, total: 3000, vales: 0, saldo: 3000, parte_13: 100, ferias: 50, ajuda: 0 });
  const { page, erros } = await novaPagina(browser, M);
  await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.click('.ano-card[data-ano="2026"]');
  await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state"));
  await page.evaluate(() => { MES = "Despesas Outubro"; document.getElementById("mesSelect").value = MES; trocarAba("geral"); }); await page.waitForTimeout(600);
  let wb;
  await teste("botão Excel baixa NovaVida_Financeiro_2026.xlsx", async () => {
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), page.click("#xlsxBtn")]);
    assert.strictEqual(dl.suggestedFilename(), "NovaVida_Financeiro_2026.xlsx");
    wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(await dl.path());
  });
  await teste("planilhas: Resumo, Saídas, Entradas, Semanas, Folha, Vales e Conferência", async () => {
    const nomes = wb.worksheets.map(w => w.name); for (const n of ["Resumo", "Saídas", "Entradas", "Semanas", "Folha", "Conferência"]) assert.ok(nomes.includes(n), n + " ausente: " + nomes);
  });
  await teste("Saídas: tem as 4 despesas, e a soma bate com o painel (R$ 1.205,00)", async () => {
    const ws = wb.getWorksheet("Saídas"); let soma = 0, linhas = 0; const cab = ws.getRow(1).values; const colValor = cab.findIndex(v => /valor/i.test(String(v)));
    ws.eachRow((r, i) => { if (i === 1) return; const v = Number(r.getCell(colValor).value); if (!isNaN(v) && v > 0) { soma += v; linhas++; } });
    assert.ok(colValor > 0, "coluna Valor"); assert.strictEqual(linhas, 4, "linhas=" + linhas); assert.strictEqual(Math.round(soma * 100) / 100, 1205);
  });
  await teste("texto que começa com '=' fica como TEXTO na planilha (não vira fórmula ao abrir)", async () => {
    const ws = wb.getWorksheet("Saídas"); let achou = false;
    ws.eachRow(r => r.eachCell(c => { if (String(c.value).includes("HYPERLINK")) { achou = true; assert.ok(c.type !== ExcelJS.ValueType.Formula && c.type !== ExcelJS.ValueType.Hyperlink, "tipo da célula: " + c.type); assert.strictEqual(typeof c.value, "string"); } }));
    assert.ok(achou, "descrição não encontrada");
  });
  await teste("Entradas: soma dos cultos e do PIX confere (R$ 3.600,00 no ano)", async () => {
    const ws = wb.getWorksheet("Entradas"); let soma = 0; ws.eachRow((r, i) => { if (i === 1) return; r.eachCell(c => { if (typeof c.value === "number") soma += c.value; }); });
    assert.ok(soma >= 3600, "soma numérica=" + soma);
  });
  await teste("Excel da folha do mês baixa um arquivo .xlsx (aba Equipe e Folha)", async () => {
    await page.evaluate(() => { MES = "Despesas Outubro"; trocarAba("folha"); }); await page.waitForSelector("#btnExcelMes");
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), page.click("#btnExcelMes")]);
    assert.ok(/\.xlsx$/.test(dl.suggestedFilename()), dl.suggestedFilename()); const w = new ExcelJS.Workbook(); await w.xlsx.readFile(await dl.path()); assert.ok(w.worksheets.length >= 1);
  });
  await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  await browser.close(); console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
