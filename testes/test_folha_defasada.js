const assert = require("assert");
const { chromium, criarMock, novaPagina, entrar } = require("./mock");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 6).join("\n      ")); } }
const mkS = (cod, mes, dia, desc, cat, valor) => ({ codigo: cod, ano: 2026, mes, data: `2026-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`, descricao: desc, categoria: cat, forma_pagamento: "PIX", valor, responsavel: "Rodrigo", observacao: null, comprovante_url: null, origem_aba: "painel", origem_linha: null, excluido_em: null });
(async () => {
  const browser = await chromium.launch(); console.log("Folha paga no mês seguinte + nome da aba");
  const M = criarMock();
  [1, 2].forEach(m => M.d.resumo_mensal.push({ ano: 2026, mes: m, entradas: 1000, saidas: 500, saldo: 500, saldo_acumulado: 500 }));
  M.d.saidas.push(mkS("J1", 1, 6, "Salário Maria", "Funcionários", 2900), mkS("F1", 2, 6, "Salário Maria", "Funcionários", 3000));
  M.d.funcionarios.push({ id: "f1", nome: "Maria", vinculo: "clt", recebe_alimentacao: true, recebe_transporte: true, ativo: true });
  [1, 2].forEach(m => M.d.folha_mensal.push({ ano: 2026, funcionario_id: "f1", mes: m, salario: 2000, aux_alimentacao: 500, transporte: 300, total: 3000, vales: 0, saldo: 3000, parte_13: 0, ferias: 0, ajuda: 0 }));
  const { page, erros } = await novaPagina(browser, M);
  await entrar(page); await page.waitForSelector('.ano-card[data-ano="2026"]'); await page.click('.ano-card[data-ano="2026"]');
  await page.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state"));
  const ir = async (mes, aba = "geral") => { await page.evaluate(([n, a]) => { MES = "Despesas " + n; document.getElementById("mesSelect").value = MES; trocarAba(a); }, [mes, aba]); await page.waitForTimeout(500); };
  await teste("janeiro: salário de dezembro pago em janeiro aparece 'sem base', sem diferença inventada", async () => {
    await ir("Janeiro");
    const f = await page.$$eval("#repasseTab tbody tr", t => { const r = t.find(x => x.innerText.includes("Folha")); return [...r.querySelectorAll("td")].map(x => x.innerText.replace(/\s+/g, " ").trim()); });
    assert.ok(f[1] === "—" && f[2].includes("2.900,00") && f[3] === "—" && f[5].includes("sem base"), JSON.stringify(f));
    assert.ok(!f[5].includes("pago a mais"));
  });
  await teste("fevereiro: pago 3.000 contra a folha de janeiro 3.000 → 'em dia'", async () => {
    await ir("Fevereiro");
    const f = await page.$$eval("#repasseTab tbody tr", t => { const r = t.find(x => x.innerText.includes("Folha")); return [...r.querySelectorAll("td")].map(x => x.innerText.replace(/\s+/g, " ").trim()); });
    assert.ok(f[1].includes("3.000,00") && f[2].includes("3.000,00") && f[5].includes("em dia") && f[0].includes("folha de janeiro"), JSON.stringify(f));
  });
  await teste("menu e título da aba chamam 'Equipe e Folha' (e não mais 'Pessoal')", async () => {
    const nav = await page.$$eval(".nav-sub", e => e.map(x => x.innerText.trim()));
    assert.ok(nav.some(t => t.includes("Equipe e Folha")), JSON.stringify(nav)); assert.ok(!nav.some(t => /^\W*Pessoal/.test(t)));
    await ir("Fevereiro", "folha"); assert.ok((await page.innerText("#pageTitle, .topbar-title, h1").catch(() => "")).includes("Equipe e Folha") || (await page.innerText("body")).includes("Equipe e Folha"));
  });
  await teste("menu do administrador chama 'Acessos' (e a aba continua 'Equipe e Folha')", async () => {
    const nav = await page.$$eval(".nav-item, .nav-sub", e => e.map(x => x.innerText.replace(/\s+/g, " ").trim()));
    assert.ok(nav.some(t => t === "Acessos"), JSON.stringify(nav)); assert.ok(!nav.some(t => t === "Equipe"), JSON.stringify(nav));
    await page.evaluate(() => abrirEquipe()); await page.waitForSelector("#btnEquipeNova");
    assert.ok((await page.innerText("#pageBody")).includes("Acessos")); assert.ok((await page.innerText("#pageTitle, .topbar-title, h1").catch(() => "")).includes("Acessos") || (await page.innerText("body")).includes("Acessos"));
  });
  await teste("rótulo 'Comprovante' do lançamento cabe em uma linha", async () => {
    const alt = await page.evaluate(() => { const d = document.createElement("div"); d.style.cssText = "position:absolute;left:0;top:0;width:260px"; d.innerHTML = '<div class="lanc-row"><span class="lanc-row-label">' + icoT("clipe", 14) + 'Comprovante</span><span class="lanc-row-val">x</span></div>'; document.body.appendChild(d); const l = d.querySelector(".lanc-row-label"), h = l.getBoundingClientRect().height, lh = parseFloat(getComputedStyle(l).lineHeight) || 16; d.remove(); return { h, lh }; });
    assert.ok(alt.h < alt.lh * 1.6, JSON.stringify(alt));
  });
  await teste("sem erro de JavaScript", async () => { assert.deepStrictEqual(erros, []); });
  console.log("Janeiro com a folha de dezembro do ano anterior");
  const linhaFolha = async pg => pg.$$eval("#repasseTab tbody tr", t => { const r = t.find(x => x.innerText.includes("Folha")); return [...r.querySelectorAll("td")].map(x => x.innerText.replace(/\s+/g, " ").trim()); });
  const abrirJan = async M => {
    const { page: pg, erros: er } = await novaPagina(browser, M); await entrar(pg); await pg.waitForSelector('.ano-card[data-ano="2026"]'); await pg.click('.ano-card[data-ano="2026"]');
    await pg.waitForFunction(() => TELA === "ano" && ANO === 2026 && document.querySelector("#pageBody .hero-finance, #pageBody .error-state"));
    await pg.evaluate(() => { MES = "Despesas Janeiro"; document.getElementById("mesSelect").value = MES; trocarAba("geral"); }); await pg.waitForSelector("#repasseTab"); return { pg, er };
  };
  const base = () => { const M = criarMock(); M.d.resumo_mensal.push({ ano: 2026, mes: 1, entradas: 1000, saidas: 500, saldo: 500, saldo_acumulado: 500 }); M.d.saidas.push(mkS("J1", 1, 6, "Salário Maria", "Funcionários", 2900)); M.d.funcionarios.push({ id: "f1", nome: "Maria", vinculo: "clt", recebe_alimentacao: true, recebe_transporte: true, ativo: true }); return M; };
  await teste("com dezembro/2025 lançado: janeiro compara o pago (2.900) com a base (3.000) e mostra o que falta", async () => {
    const M = base(); M.d.folha_mensal.push({ ano: 2025, funcionario_id: "f1", mes: 12, salario: 2000, aux_alimentacao: 500, transporte: 300, total: 2800, vales: 0, saldo: 2800, parte_13: 0, ferias: 0, ajuda: 0 }, { ano: 2025, funcionario_id: "f2", mes: 12, salario: 200, aux_alimentacao: 0, transporte: 0, total: 200, vales: 0, saldo: 200, parte_13: 0, ferias: 0, ajuda: 0 });
    const { pg, er } = await abrirJan(M); const f = await linhaFolha(pg);
    assert.ok(f[1].includes("3.000,00") && f[2].includes("2.900,00") && f[3].includes("100,00") && f[5].includes("falta pagar R$ 100,00") && !f[5].includes("sem base"), JSON.stringify(f));
    assert.ok(f[0].includes("dezembro de 2025")); assert.deepStrictEqual(er, []); await pg.context().close();
  });
  await teste("sem dezembro/2025 lançado: continua 'sem base' (nada inventado)", async () => {
    const { pg, er } = await abrirJan(base()); const f = await linhaFolha(pg);
    assert.ok(f[1] === "—" && f[5].includes("sem base"), JSON.stringify(f)); assert.deepStrictEqual(er, []); await pg.context().close();
  });
  await browser.close(); console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
