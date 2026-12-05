const assert = require("assert");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 12).join("\n      ")); } }
const mkS = (cod, mes, dia, desc, cat, valor) => ({ codigo: cod, ano: 2026, mes, data: `2026-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`, descricao: desc, categoria: cat, forma_pagamento: "PIX", valor, responsavel: "Rodrigo", observacao: null, comprovante_url: "https://drive.google.com/x", origem_aba: "painel", origem_linha: null, excluido_em: null });
// emojis "de enfeite" que devem ter virado ícone (✅ ⚠ ✓ ↑ ↓ ficam: são sinais de estado em frases e avisos)
const ENFEITE = /[📊🔄🔒✉⏳＋➕✎⏰📌🧮💡🔁📅👤💳📎📄⬇🗑✕🏖🎄⚙🤖📤📥🔗📂💬🔍🖼📁🖨🏆💰🎁⛪📱🔔💸👥⚖]/u;
(async () => {
  const browser = await chromium.launch(); console.log("Ícones: sem emoji de enfeite e sem HTML escapado na tela");
  const M = criarMock();
  [8, 9, 10].forEach(m => M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 2000, saidas: 800, saldo: 1200, saldo_acumulado: 1200 }));
  [9, 10].forEach(m => M.d.entradas.push({ ano: 2026, mes: m, semana: 1, culto: "Domingo", tipo: "dizimo", valor: 1500 }, { ano: 2026, mes: m, semana: 1, culto: "PIX", tipo: "pix_cora", valor: 300 }));
  [9, 10].forEach(m => M.d.saidas.push(mkS("U" + m, m, 5, "Conta de luz", "Utilidades", 350), mkS("F" + m, m, 6, "Salário Maria", "Funcionários", 450)));
  M.d.funcionarios.push({ id: "f1", nome: "Maria", vinculo: "clt", recebe_alimentacao: true, recebe_transporte: true, ativo: true });
  [9, 10].forEach(m => M.d.folha_mensal.push({ ano: 2026, funcionario_id: "f1", mes: m, salario: 2000, aux_alimentacao: 500, transporte: 300, total: 3000, vales: 0, saldo: 3000, parte_13: 100, ferias: 50, ajuda: 0 }));
  const { page, erros } = await novaPagina(browser, M);
  const varre = async (rotulo) => { const r = await page.evaluate(() => document.body.innerText); const html = await page.evaluate(() => document.body.innerHTML); assert.ok(!/&lt;svg|<svg|&lt;span/.test(r), rotulo + ": HTML aparecendo como texto"); const m = r.match(ENFEITE); assert.ok(!m, rotulo + ": emoji de enfeite na tela: " + (m && m[0])); };
  await teste("login", async () => { await varre("login"); });
  await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]');
  await teste("início", async () => { await varre("início"); });
  await page.click('.ano-card[data-ano="2026"]'); await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state"));
  for (const a of ["ano", "geral", "entrada", "saida", "folha", "conferencia", "relatorio"]) await teste("aba " + a, async () => { await page.evaluate(x => { MES = "Despesas Outubro"; document.getElementById("mesSelect").value = MES; trocarAba(x); }, a); await page.waitForTimeout(700); await varre(a); });
  await teste("Saídas: detalhe da categoria e dos lançamentos (nível 1 e 2)", async () => {
    await page.evaluate(() => { MES = "Despesas Outubro"; trocarAba("saida"); }); await page.waitForTimeout(500);
    await page.evaluate(() => { DRILL = { level: 1, cat: "Utilidades", desc: null }; renderSaidasAtual(); }); await page.waitForTimeout(500); await varre("nível 1");
    await page.evaluate(() => { DRILL = { level: 2, cat: "Utilidades", desc: "Conta de luz" }; renderSaidasAtual(); }); await page.waitForTimeout(500); await varre("nível 2");
    await page.screenshot({ path: "i2_nivel2.png" });
    assert.ok(await page.$$eval(".lanc-row-label svg, .comp-btn-icon svg", e => e.length >= 3), "ícones nos lançamentos");
  });
  await teste("Comprovantes e busca de recorrentes", async () => { await page.evaluate(() => abrirComprov()); await page.waitForTimeout(700); await varre("comprovantes"); });
  await teste("Equipe (administrador)", async () => { await page.evaluate(() => abrirEquipe()); await page.waitForTimeout(700); await varre("equipe"); });
  await teste("janelas (lançar entrada, despesa, folha, fechamento) abrem sem emoji de enfeite", async () => {
    for (const f of ["abrirEntradaSemana()", "abrirDespesa()", "abrirFolha()", "abrirFechamento()"]) { await page.evaluate(x => { try { MES = "Despesas Outubro"; trocarAba("geral"); eval(x); } catch (e) {} }, f); await page.waitForTimeout(500); await varre(f); await page.keyboard.press("Escape"); await page.evaluate(() => document.querySelectorAll(".modal-overlay,[id$=Modal]").forEach(m => { if (m.style) m.style.display = "none"; })); }
  });
  await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  await browser.close(); console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
