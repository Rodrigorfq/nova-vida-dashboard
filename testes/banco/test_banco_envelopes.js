// Testes das regras do banco para os envelopes da campanha — rodam num PostgreSQL de verdade.
// Variáveis: PGHOST, PGPORT, PGUSER, PGDATABASE (banco de teste, criado com setup.sql + migracao_envelopes.sql).
const assert = require("assert");
const { Client } = require("pg");
let ok = 0, falhas = 0;
async function teste(nome, fn) { try { await fn(); ok++; console.log("  ✓ " + nome); } catch (e) { falhas++; console.log("  ✗ " + nome + "\n      " + String(e.message).split("\n").slice(0, 5).join("\n      ")); } }
const cfg = { host: process.env.PGHOST || "/tmp", port: +(process.env.PGPORT || 54329), user: process.env.PGUSER || "postgres", database: process.env.PGDATABASE || "t" };
async function como(email, fn) {
  const c = new Client(cfg); await c.connect();
  try {
    await c.query("begin"); await c.query("set local role " + (email === "anon" ? "anon" : "authenticated"));
    if (email !== "anon") await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ email })]);
    const q = async (sql, args) => (await c.query(sql, args)).rows;
    q.erro = async (sql, args) => { await c.query("savepoint s"); try { await c.query(sql, args); await c.query("release savepoint s"); return null; } catch (e) { await c.query("rollback to savepoint s"); return e; } };
    return await fn(q);
  } finally { try { await c.query("rollback"); } catch (e) { } await c.end(); }
}
const M = (o = {}) => JSON.stringify({ ano: 2026, mes: 12, itens: [{ valor: 10, escritos: 120, sobra: 15 }, { valor: 25, escritos: 80, sobra: 4 }, { valor: 50, escritos: 40, sobra: 0 }, { valor: 100, escritos: 20, sobra: 6 }], ...o });
const listar = q => q("select ano, mes, valor_envelope v, escritos e, sobra s from envelopes_mensal order by ano, mes, valor_envelope");

(async () => {
  console.log("Envelopes — o administrador");
  await teste("grava o mês, regravar substitui o mês inteiro, histórico registra antes e depois", async () => {
    await como("admin@x.com", async q => {
      const r = (await q("select salvar_envelopes_mes($1::jsonb) r", [M()]))[0].r; assert.deepStrictEqual([r.ano, r.mes, r.itens, r.novo], [2026, 12, 4, true]);
      assert.deepStrictEqual((await listar(q)).map(x => [x.v, x.e, x.s]), [[10, 120, 15], [25, 80, 4], [50, 40, 0], [100, 20, 6]]);
      const r2 = (await q("select salvar_envelopes_mes($1::jsonb) r", [M({ itens: [{ valor: 10, escritos: 100, sobra: 30 }, { valor: 25, escritos: 0, sobra: 0 }] })]))[0].r;
      assert.deepStrictEqual([r2.itens, r2.novo], [2, false]);
      assert.deepStrictEqual((await listar(q)).map(x => [x.v, x.e, x.s]), [[10, 100, 30], [25, 0, 0]], "50 e 100 saíram porque o mês foi substituído");
      const h = await q("select acao, antes, depois from historico_envelopes order by id"); assert.strictEqual(h.length, 2);
      assert.deepStrictEqual(h[0].antes, []); assert.strictEqual(h[1].antes.length, 4); assert.strictEqual(h[1].depois.length, 2);
    });
  });
  await teste("meses diferentes convivem; quem gravou fica registrado; valor livre (ex.: 5) é aceito", async () => {
    await como("admin@x.com", async q => {
      await q("select salvar_envelopes_mes($1::jsonb)", [M({ mes: 11 })]); await q("select salvar_envelopes_mes($1::jsonb)", [M({ mes: 12, itens: [{ valor: 5, escritos: 1, sobra: 1 }] })]);
      assert.strictEqual((await q("select count(*)::int n from envelopes_mensal"))[0].n, 5);
      assert.deepStrictEqual((await q("select distinct atualizado_por from envelopes_mensal")).map(x => x.atualizado_por), ["admin@x.com"]);
    });
  });
  await teste("recusa dados inválidos com mensagem clara e não grava nada", async () => {
    await como("admin@x.com", async q => {
      const it = (o) => [{ valor: 10, escritos: 1, sobra: 1, ...o }];
      const casos = [[{ ano: 1999 }, "Ano"], [{ ano: "abc" }, "Ano"], [{ ano: null }, "Ano"], [{ mes: 13 }, "Mês"], [{ mes: 0 }, "Mês"], [{ mes: "x" }, "Mês"], [{ itens: [] }, "1 a 10"], [{ itens: "a" }, "1 a 10"], [{ itens: null }, "1 a 10"],
        [{ itens: Array(11).fill(0).map((_, i) => ({ valor: i + 1, escritos: 1, sobra: 1 })) }, "1 a 10"],
        [{ itens: it({ valor: 0 }) }, "Valor do envelope"], [{ itens: it({ valor: -10 }) }, "Valor do envelope"], [{ itens: it({ valor: 10.5 }) }, "Valor do envelope"], [{ itens: it({ valor: 100001 }) }, "Valor do envelope"],
        [{ itens: [...it(), ...it()] }, "repetido"], [{ itens: it({ escritos: -1 }) }, "Escritos"], [{ itens: it({ escritos: 1.5 }) }, "Escritos"], [{ itens: it({ escritos: null }) }, "Escritos"], [{ itens: it({ escritos: 1000001 }) }, "Escritos"],
        [{ itens: it({ sobra: -3 }) }, "Sobra"], [{ itens: it({ sobra: "dois" }) }, "Sobra"], [{ itens: ["x"] }, "inválidos"]];
      for (const [o, trecho] of casos) { const e = await q.erro("select salvar_envelopes_mes($1::jsonb)", [M(o)]); assert.ok(e && e.message.includes(trecho), JSON.stringify(o).slice(0, 80) + " → " + (e && e.message)); }
      assert.strictEqual((await q("select count(*)::int n from envelopes_mensal"))[0].n, 0);
      const e = await q.erro("select salvar_envelopes_mes('[1]'::jsonb)"); assert.ok(e && e.message.includes("inválidos"));
    });
  });
  await teste("a sobra pode ficar vazia (mês em andamento) e ser preenchida depois", async () => {
    await como("admin@x.com", async q => {
      await q("select salvar_envelopes_mes($1::jsonb)", [M({ itens: [{ valor: 10, escritos: 120, sobra: null }, { valor: 25, escritos: 80 }, { valor: 50, escritos: 40, sobra: "" }] })]);
      assert.deepStrictEqual((await listar(q)).map(x => [x.v, x.e, x.s]), [[10, 120, null], [25, 80, null], [50, 40, null]]);
      await q("select salvar_envelopes_mes($1::jsonb)", [M({ itens: [{ valor: 10, escritos: 120, sobra: 0 }] })]);
      assert.deepStrictEqual((await listar(q)).map(x => [x.v, x.e, x.s]), [[10, 120, 0]], "zero é diferente de vazio");
    });
  });
  await teste("um item ruim no meio não apaga o que já estava gravado no mês (tudo ou nada)", async () => {
    await como("admin@x.com", async q => {
      await q("select salvar_envelopes_mes($1::jsonb)", [M()]);
      const e = await q.erro("select salvar_envelopes_mes($1::jsonb)", [M({ itens: [{ valor: 10, escritos: 5, sobra: 5 }, { valor: 25, escritos: -1, sobra: 0 }] })]); assert.ok(e);
      assert.strictEqual((await listar(q)).length, 4); assert.strictEqual((await listar(q))[0].e, 120);
    });
  });
  await teste("excluir o mês apaga as linhas, registra no histórico e recusa mês sem anotação", async () => {
    await como("admin@x.com", async q => {
      await q("select salvar_envelopes_mes($1::jsonb)", [M()]); await q("select salvar_envelopes_mes($1::jsonb)", [M({ mes: 11 })]);
      await q("select excluir_envelopes_mes(2026, 12)"); assert.deepStrictEqual([...new Set((await listar(q)).map(x => x.mes))], [11]);
      const h = (await q("select acao, antes, depois from historico_envelopes order by id desc limit 1"))[0]; assert.strictEqual(h.acao, "excluir_mes"); assert.strictEqual(h.antes.length, 4); assert.strictEqual(h.depois, null);
      const e = await q.erro("select excluir_envelopes_mes(2026, 12)"); assert.ok(e && e.message.includes("Não há anotações"), e && e.message);
    });
  });

  console.log("Envelopes — quem não é administrador");
  for (const [email, nome] of [["lanc@x.com", "lançador"], ["leitor@x.com", "leitura"], ["inativo@x.com", "administrador desativado"], ["ninguem@x.com", "e-mail fora da lista"]]) {
    await teste(`${nome}: não vê nada e as funções são recusadas`, async () => {
      await como("admin@x.com", async q => { await q("select salvar_envelopes_mes($1::jsonb)", [M()]); });   // (desfeito no fim: só confirma que o admin consegue)
      await new Promise(r => setTimeout(r, 0));
      const c = new Client(cfg); await c.connect();
      try {
        await c.query("begin"); await c.query("insert into envelopes_mensal (igreja_id, ano, mes, valor_envelope, escritos, sobra, atualizado_por) select id, 2026, 12, 10, 1, 1, 'seed' from igrejas");
        await c.query("insert into historico_envelopes (igreja_id, quem, acao, ano, mes) select id, 'seed', 'salvar', 2026, 12 from igrejas");
        await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ email })]);
        assert.strictEqual((await c.query("select count(*)::int n from envelopes_mensal")).rows[0].n, 0, "não pode enxergar as linhas");
        assert.strictEqual((await c.query("select count(*)::int n from historico_envelopes")).rows[0].n, 0, "nem o histórico");
        for (const sql of [`select salvar_envelopes_mes('${M()}'::jsonb)`, "select excluir_envelopes_mes(2026, 12)"]) {
          await c.query("savepoint s"); let erro = null; try { await c.query(sql); } catch (e) { erro = e; } await c.query("rollback to savepoint s");
          assert.ok(erro && /Sem permissão/.test(erro.message), sql.slice(0, 30) + " → " + (erro && erro.message));
        }
      } finally { try { await c.query("rollback"); } catch (e) { } await c.end(); }
    });
  }
  await teste("sem login (anon): não consulta, não chama função", async () => {
    await como("anon", async q => {
      let e = await q.erro("select count(*) from envelopes_mensal"); assert.ok(e && /permission denied/i.test(e.message), e && e.message);
      e = await q.erro(`select salvar_envelopes_mes('${M()}'::jsonb)`); assert.ok(e && /permission denied/i.test(e.message), e && e.message);
    });
  });
  await teste("nem o administrador grava direto nas tabelas (só pelas funções)", async () => {
    await como("admin@x.com", async q => {
      for (const sql of ["insert into envelopes_mensal (igreja_id, ano, mes, valor_envelope, escritos, sobra, atualizado_por) select id, 2026, 1, 10, 1, 1, 'x' from igrejas", "update envelopes_mensal set escritos = 1", "delete from envelopes_mensal", "delete from historico_envelopes"]) {
        const e = await q.erro(sql); assert.ok(e && /permission denied/i.test(e.message), sql.slice(0, 40) + " → " + (e && e.message));
      }
    });
  });

  console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
})();
