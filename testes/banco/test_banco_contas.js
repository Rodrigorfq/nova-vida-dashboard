// Testes das regras do banco para o controle de contas — rodam num PostgreSQL de verdade.
// Variáveis: PGHOST, PGPORT, PGUSER, PGDATABASE (banco de teste, criado com setup.sql + migracao_contas.sql).
const assert = require("assert");
const { Client } = require("pg");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 5).join("\n      ")); } }

const cfg = { host: process.env.PGHOST || "/tmp", port: +(process.env.PGPORT || 54329), user: process.env.PGUSER || "postgres", database: process.env.PGDATABASE || "t" };
// executa como um usuário do painel (papel "authenticated" + e-mail no token), numa transação que SEMPRE desfaz no fim
async function como(email, fn) {
  const c = new Client(cfg); await c.connect();
  try {
    await c.query("begin"); await c.query("set local role " + (email === "anon" ? "anon" : "authenticated"));
    if (email !== "anon") await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ email })]);
    const q = async (sql, args) => (await c.query(sql, args)).rows;
    // tenta uma instrução e devolve o erro (ou null) sem derrubar a transação
    q.erro = async (sql, args) => { await c.query("savepoint s"); try { await c.query(sql, args); await c.query("release savepoint s"); return null; } catch (e) { await c.query("rollback to savepoint s"); return e; } };
    return await fn(q);
  } finally { try { await c.query("rollback"); } catch (e) { } await c.end(); }
}
const hoje = () => new Date().toISOString().slice(0, 10);
const C = (o = {}) => JSON.stringify({ descricao: "Light BV 06", valor: 2491.33, vencimento: "2026-12-04", forma: "BOLETO", grupo: "igreja", ...o });

async function limpar() { const c = new Client(cfg); await c.connect(); await c.query("delete from historico_contas"); await c.query("delete from contas"); await c.end(); }
(async () => {
  await limpar();   // uma rodada anterior deixa uma conta de apoio gravada; começamos sempre do zero
  console.log("Contas — o administrador");
  await teste("cria, edita e lista uma conta; o mês vem do vencimento; histórico registra", async () => {
    await como("admin@x.com", async q => {
      const r = (await q("select salvar_conta($1::jsonb) r", [C()]))[0].r; assert.strictEqual(r.novo, true); assert.deepStrictEqual([r.ano, r.mes], [2026, 12]);
      const e = (await q("select salvar_conta($1::jsonb) r", [JSON.stringify({ ...JSON.parse(C()), id: r.id, valor: 2500, vencimento: "2027-01-05", grupo: "outras" })]))[0].r;
      assert.strictEqual(e.novo, false); assert.deepStrictEqual([e.ano, e.mes], [2027, 1]);
      const l = await q("select descricao, valor::float, grupo, ano, mes from contas"); assert.deepStrictEqual(l, [{ descricao: "Light BV 06", valor: 2500, grupo: "outras", ano: 2027, mes: 1 }]);
      const h = await q("select acao from historico_contas order by id"); assert.deepStrictEqual(h.map(x => x.acao), ["criar", "editar"]);
    });
  });
  await teste("normaliza espaços e aceita conta sem valor (luz, água, cartão)", async () => {
    await como("admin@x.com", async q => {
      await q("select salvar_conta($1::jsonb)", [C({ descricao: "  Águas   do  Rio  ", valor: null })]);
      const l = await q("select descricao, valor from contas"); assert.deepStrictEqual(l, [{ descricao: "Águas do Rio", valor: null }]);
    });
  });
  await teste("recusa dados inválidos com mensagem clara", async () => {
    await como("admin@x.com", async q => {
      const casos = [[{ descricao: "" }, "Descrição"], [{ descricao: "x".repeat(121) }, "Descrição"], [{ valor: 0 }, "Valor"], [{ valor: -5 }, "Valor"], [{ valor: "12,50" }, "Valor"], [{ valor: 1.234 }, "Valor"],
        [{ vencimento: "" }, "vencimento"], [{ vencimento: "31/12/2026" }, "vencimento"], [{ vencimento: "2026-02-30" }, "inválida"], [{ vencimento: "1999-01-01" }, "intervalo"],
        [{ forma: "CHEQUE" }, "Forma"], [{ grupo: "pessoal" }, "Grupo"], [{ observacao: "x".repeat(301) }, "Observação"]];
      for (const [o, trecho] of casos) { const e = await q.erro("select salvar_conta($1::jsonb)", [C(o)]); assert.ok(e && e.message.includes(trecho), JSON.stringify(o) + " → " + (e && e.message)); }
      assert.strictEqual((await q("select count(*)::int n from contas"))[0].n, 0);
    });
  });
  await teste("marcar como paga: pede o valor se faltar, grava a data, e dá para desfazer", async () => {
    await como("admin@x.com", async q => {
      const id = (await q("select salvar_conta($1::jsonb) r", [C({ valor: null })]))[0].r.id;
      let e = await q.erro("select marcar_conta_paga($1, true)", [id]); assert.ok(e && e.message.includes("valor pago"), e && e.message);
      const r = (await q("select marcar_conta_paga($1, true, null, 1234.5) r", [id]))[0].r; assert.strictEqual(r.pago, true); assert.strictEqual(+r.valor, 1234.5); assert.ok(r.pago_em);
      const d = (await q("select marcar_conta_paga($1, true, '2026-12-03', null) r", [id]))[0].r; assert.strictEqual(d.pago_em, "2026-12-03");
      const u = (await q("select marcar_conta_paga($1, false) r", [id]))[0].r; assert.deepStrictEqual([u.pago, u.pago_em], [false, null]);
      e = await q.erro("select marcar_conta_paga($1, true, null, -1)", [id]); assert.ok(e && e.message.includes("Valor"));
      assert.deepStrictEqual((await q("select acao from historico_contas order by id")).map(x => x.acao), ["criar", "pagar", "pagar", "desfazer_pagamento"]);
    });
  });
  await teste("a data do pagamento padrão é o dia de hoje no horário de Brasília", async () => {
    await como("admin@x.com", async q => {
      const id = (await q("select salvar_conta($1::jsonb) r", [C()]))[0].r.id; await q("select marcar_conta_paga($1, true)", [id]);
      const r = (await q("select pago_em::text d, (now() at time zone 'America/Sao_Paulo')::date::text hoje from contas"))[0]; assert.strictEqual(r.d, r.hoje);
    });
  });
  await teste("excluir some da lista, fica no histórico e não pode ser alterada nem paga", async () => {
    await como("admin@x.com", async q => {
      const id = (await q("select salvar_conta($1::jsonb) r", [C()]))[0].r.id; await q("select excluir_conta($1)", [id]);
      assert.strictEqual((await q("select count(*)::int n from contas where excluido_em is null"))[0].n, 0);
      assert.strictEqual((await q("select count(*)::int n from contas"))[0].n, 1, "a linha continua no banco, só marcada");
      for (const sql of ["select salvar_conta(('{\"id\":\"" + id + "\",\"descricao\":\"x\",\"vencimento\":\"2026-12-04\"}')::jsonb)", "select marcar_conta_paga('" + id + "', true, null, 10)", "select excluir_conta('" + id + "')"]) {
        const e = await q.erro(sql); assert.ok(e && e.message.includes("não encontrada"), sql + " → " + (e && e.message));
      }
      assert.deepStrictEqual((await q("select acao from historico_contas order by id")).map(x => x.acao), ["criar", "excluir"]);
    });
  });
  await teste("lote: cria várias, ignora repetidas (mesma descrição e vencimento) e guarda a origem", async () => {
    await como("admin@x.com", async q => {
      const lote = { origem: "importacao", contas: [JSON.parse(C()), JSON.parse(C({ descricao: "Contador", valor: 2778.34, vencimento: "2026-12-10" })), JSON.parse(C({ descricao: "Aguas do Rio", valor: null, pago: true, vencimento: "2026-12-01" }))] };
      let r = (await q("select salvar_contas_lote($1::jsonb) r", [JSON.stringify(lote)]))[0].r; assert.deepStrictEqual(r, { criadas: 3, ignoradas: 0 });
      lote.contas.push(JSON.parse(C({ descricao: "NOVA", vencimento: "2026-12-12" }))); lote.contas[0].descricao = "light bv 06";   // maiúsculas não escapam da regra
      r = (await q("select salvar_contas_lote($1::jsonb) r", [JSON.stringify(lote)]))[0].r; assert.deepStrictEqual(r, { criadas: 1, ignoradas: 3 });
      const l = await q("select descricao, pago, origem from contas order by descricao"); assert.strictEqual(l.length, 4); assert.ok(l.every(x => x.origem === "importacao"));
      assert.strictEqual(l.find(x => x.descricao === "Aguas do Rio").pago, true);
    });
  });
  await teste("lote é tudo ou nada: uma linha inválida desfaz as anteriores e diz qual é", async () => {
    await como("admin@x.com", async q => {
      const lote = { origem: "copia", contas: [JSON.parse(C()), JSON.parse(C({ descricao: "B", vencimento: "2026-12-10" })), JSON.parse(C({ descricao: "C", valor: -3, vencimento: "2026-12-11" }))] };
      const e = await q.erro("select salvar_contas_lote($1::jsonb)", [JSON.stringify(lote)]); assert.ok(e && /Linha 3/.test(e.message), e && e.message);
    });
    await como("admin@x.com", async q => {   // transação nova: nada ficou
      assert.strictEqual((await q("select count(*)::int n from contas"))[0].n, 0);
      for (const [corpo, trecho] of [[{ origem: "x", contas: [JSON.parse(C())] }, "Origem"], [{ contas: [] }, "Nenhuma"], [{ contas: "a" }, "inválidos"], [{ contas: Array(301).fill(JSON.parse(C())) }, "máximo"]]) {
        const e2 = await q.erro("select salvar_contas_lote($1::jsonb)", [JSON.stringify(corpo)]); assert.ok(e2 && e2.message.toLowerCase().includes(trecho.toLowerCase()), JSON.stringify(corpo).slice(0, 40) + " → " + (e2 && e2.message));
      }
    });
  });

  console.log("Contas — quem NÃO é administrador");
  // prepara uma conta como administrador numa transação comprometida (as demais transações desfazem)
  const c0 = new Client(cfg); await c0.connect(); await c0.query("delete from historico_contas"); await c0.query("delete from contas");
  await c0.query("insert into contas (igreja_id, ano, mes, descricao, valor, vencimento, criado_por) select id, 2026, 12, 'DARF Igreja', 6678.06, '2026-12-19', 'x' from igrejas");
  const idConta = (await c0.query("select id from contas")).rows[0].id; await c0.end();
  for (const [email, nome] of [["lanc@x.com", "lançador"], ["leitor@x.com", "leitura"], ["inativo@x.com", "administrador desativado"], ["ninguem@x.com", "e-mail fora da lista"]]) {
    await teste(nome + ": não vê nenhuma conta nem o histórico, e todas as funções recusam", async () => {
      await como(email, async q => {
        assert.strictEqual((await q("select count(*)::int n from contas"))[0].n, 0, "a consulta direta não pode devolver linhas");
        assert.strictEqual((await q("select count(*)::int n from historico_contas"))[0].n, 0);
        for (const sql of [`select salvar_conta('${C()}'::jsonb)`, `select marcar_conta_paga('${idConta}', true, null, 10)`, `select excluir_conta('${idConta}')`, `select salvar_contas_lote('{"contas":[${C()}]}'::jsonb)`]) {
          const e = await q.erro(sql); assert.ok(e && (e.code === "42501" || /permiss/i.test(e.message)), sql.slice(0, 40) + " → " + (e && e.message));
        }
      });
    });
  }
  await teste("sem login (anon): não consulta, não chama função", async () => {
    await como("anon", async q => {
      let e = await q.erro("select count(*) from contas"); assert.ok(e && /permission denied/i.test(e.message), e && e.message);
      e = await q.erro(`select salvar_conta('${C()}'::jsonb)`); assert.ok(e && /permission denied/i.test(e.message), e && e.message);
    });
  });
  await teste("nem o administrador grava direto nas tabelas (só pelas funções)", async () => {
    await como("admin@x.com", async q => {
      for (const sql of [`insert into contas (igreja_id, ano, mes, descricao, vencimento, criado_por) select id, 2026, 1, 'x', '2026-01-01', 'x' from igrejas`, "update contas set valor = 1", "delete from contas", "insert into historico_contas (igreja_id, quem, acao, conta_id) select id, 'x', 'criar', gen_random_uuid() from igrejas", "delete from historico_contas"]) {
        const e = await q.erro(sql); assert.ok(e && /permission denied/i.test(e.message), sql.slice(0, 40) + " → " + (e && e.message));
      }
    });
  });
  await teste("a função interna de conferência não pode ser chamada de fora", async () => {
    await como("admin@x.com", async q => { const e = await q.erro(`select _conta_limpar('{}'::jsonb)`); assert.ok(e && /permission denied/i.test(e.message), e && e.message); });
  });

  await limpar();
  console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
