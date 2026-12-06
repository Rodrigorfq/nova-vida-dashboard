// ═══════════════════════════════════════
// ADAPTADORES: linhas do banco → mesmo formato que o painel já usava
// (assim todas as telas continuam funcionando sem mudar)
// ═══════════════════════════════════════
const MESES_NOME = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const ORDEM_FUNC = ["Alexandre","Carmen","Luis","Rodrigo","Vinicius","Edilaine","Adv.Douglas"];
const r2 = v => Math.round((Number(v)||0)*100)/100;
const dataBR = iso => { const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(iso||""); return m ? m[3]+"/"+m[2]+"/"+m[1] : "—"; };
const textoOuTraco = t => { const s = (t==null) ? "" : String(t).trim(); return s || "—"; };

// ── Padronização de textos: "Pr.Isaias", "pr.isaias" e "Pr. Isaías" são a MESMA coisa ──
// A chave ignora maiúsculas, acentos, espaços e pontuação (o banco usa a mesma regra: chave_texto_min).
function chaveTexto(s){
  const t = String(s==null ? "" : s);
  const k = t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
  return k || t.trim().toLowerCase();
}
const limpaEspacos = s => String(s==null ? "" : s).replace(/\s+/g," ").trim();
let CANON = { categoria:{}, descricao:{}, forma_pagamento:{}, responsavel:{} };   // chave -> escrita que vale
let CANON_LISTA = { categoria:[], descricao:[], forma_pagamento:[], responsavel:[] };   // sugestões (uma por coisa)
let GRUPO_POR_CHAVE = {};                                                         // chave da categoria -> grupo no painel
// Entre as escritas da mesma coisa vence: a oficial, a mais usada, a mais "bem escrita", a mais recente.
function montarCanon(saidas, categorias){
  const acum = { categoria:{}, descricao:{}, forma_pagamento:{}, responsavel:{} };
  const add = (campo, txt, nivel, n, ult)=>{
    const t = limpaEspacos(txt); if(!t) return;
    const k = chaveTexto(t), g = (acum[campo][k] = acum[campo][k] || {});
    const o = (g[t] = g[t] || {txt:t, nivel:0, n:0, ult:""});
    o.nivel = Math.max(o.nivel, nivel); o.n += n; if(ult && ult>o.ult) o.ult = ult;
  };
  (categorias||[]).forEach(c=>{ add("categoria", c.nome_bruto, 2, 0, ""); add("categoria", c.grupo, 1, 0, ""); });
  FORMAS_PADRAO.forEach(f=>add("forma_pagamento", f, 2, 0, ""));
  (saidas||[]).forEach(x=>{
    add("categoria", x.categoria, 0, 1, x.data); add("descricao", x.descricao, 0, 1, x.data);
    add("forma_pagamento", x.forma_pagamento, 0, 1, x.data); add("responsavel", x.responsavel, 0, 1, x.data);
  });
  const bonita = t => (/^[A-ZÀ-ÖØ-Ý0-9]/.test(t) && t!==t.toUpperCase()) ? 1 : 0;
  const acento = t => /[^ -~]/.test(t) ? 1 : 0;
  const melhor = (a,b)=> (b.nivel-a.nivel) || (b.n-a.n) || (bonita(b.txt)-bonita(a.txt)) || (acento(b.txt)-acento(a.txt))
                         || (a.ult<b.ult?1:a.ult>b.ult?-1:0) || (a.txt<b.txt?-1:a.txt>b.txt?1:0);
  const canon = {}, lista = {};
  Object.keys(acum).forEach(campo=>{
    canon[campo] = {}; lista[campo] = [];
    Object.entries(acum[campo]).forEach(([k,g])=>{
      const cand = Object.values(g).sort(melhor), v = cand[0];
      canon[campo][k] = v.txt;
      if(cand.some(o=>o.n>0 || o.nivel===2)) lista[campo].push(v.txt);   // grupos sem uso não entram nas sugestões
    });
  });
  CANON = canon; CANON_LISTA = lista;
  GRUPO_POR_CHAVE = {};
  (categorias||[]).forEach(c=>{ GRUPO_POR_CHAVE[chaveTexto(c.grupo)] = c.grupo; });
  (categorias||[]).forEach(c=>{ GRUPO_POR_CHAVE[chaveTexto(c.nome_bruto)] = c.grupo; });
  return canon;
}
function canonDe(campo, txt){
  const t = limpaEspacos(txt); if(!t) return "";
  return (CANON[campo]||{})[chaveTexto(t)] || t;
}

function montarDD(saidas, categorias){
  const C = montarCanon(saidas, categorias);
  const porMes = {};
  (saidas||[]).forEach(s=>{ (porMes[s.mes] = porMes[s.mes] || []).push(s); });
  const DDn = {};
  Object.keys(porMes).map(Number).sort((a,b)=>a-b).forEach(m=>{
    const est = {}; let total = 0;
    porMes[m].forEach(s=>{
      const catRaw = canonDe("categoria", s.categoria) || s.categoria;
      const cat = GRUPO_POR_CHAVE[chaveTexto(s.categoria)] || catRaw;
      const dRaw = canonDe("descricao", s.descricao), fRaw = canonDe("forma_pagamento", s.forma_pagamento), rRaw = canonDe("responsavel", s.responsavel);
      const desc = textoOuTraco(dRaw);
      (est[cat] = est[cat] || {});
      (est[cat][desc] = est[cat][desc] || []).push({
        obs: textoOuTraco(s.observacao), resp: textoOuTraco(rRaw), data: dataBR(s.data),
        forma: textoOuTraco(fRaw), valor: Number(s.valor)||0, comp: s.comprovante_url||"",
        codigo: s.codigo, linha: s.origem_linha, aba: s.origem_aba,
        raw: { data: s.data||"", categoria: catRaw||"", descricao: dRaw||"", forma: fRaw||"", resp: rRaw||"", obs: s.observacao||"" }
      });
      total += Number(s.valor)||0;
    });
    DDn["Despesas "+MESES_NOME[m-1]] = { categorias: est, total: r2(total) };
  });
  return DDn;
}

function montarDE(entradas, semanas){
  const por = {};            // mes -> semana -> {linhas:[], info}
  const pega = (m,n)=>{ por[m] = por[m]||{}; return (por[m][n] = por[m][n]||{linhas:[], info:null}); };
  (entradas||[]).forEach(e=>pega(e.mes,e.semana).linhas.push(e));
  (semanas||[]).forEach(s=>{ pega(s.mes,s.semana).info = s; });
  const DEn = {};
  Object.keys(por).map(Number).sort((a,b)=>a-b).forEach(m=>{
    const sems = {};
    const tot = {dizimo:0,oferta:0,campanha:0,totalCultos:0,pixCora:0,pixCaixa1:0,pixCaixa2:0,totalPix:0,totalGeral:0,catedral:0,extra:0};
    Object.keys(por[m]).map(Number).sort((a,b)=>a-b).forEach(n=>{
      const { linhas, info } = por[m][n];
      const sem = { periodo:(info&&info.periodo)||"", cultos:{dizimo:0,oferta:0,campanha:0,total:0},
                    pix:{cora:0,caixa1:0,caixa2:0,total:0}, totalGeral:0, catedral10:0, extra5:0, detalhes:{} };
      linhas.forEach(l=>{
        const v = Number(l.valor)||0;
        if(l.tipo==="pix_cora") sem.pix.cora += v;
        else if(l.tipo==="pix_caixa1") sem.pix.caixa1 += v;
        else if(l.tipo==="pix_caixa2") sem.pix.caixa2 += v;
        else {
          sem.cultos[l.tipo] += v;
          const d = (sem.detalhes[l.culto] = sem.detalhes[l.culto] || {dizimo:0,oferta:0,campanha:0,total:0});
          d[l.tipo] += v;
        }
      });
      Object.values(sem.detalhes).forEach(d=>{ d.dizimo=r2(d.dizimo); d.oferta=r2(d.oferta); d.campanha=r2(d.campanha); d.total=r2(d.dizimo+d.oferta+d.campanha); });
      sem.cultos.dizimo=r2(sem.cultos.dizimo); sem.cultos.oferta=r2(sem.cultos.oferta); sem.cultos.campanha=r2(sem.cultos.campanha);
      sem.cultos.total = r2(sem.cultos.dizimo+sem.cultos.oferta+sem.cultos.campanha);
      sem.pix.cora=r2(sem.pix.cora); sem.pix.caixa1=r2(sem.pix.caixa1); sem.pix.caixa2=r2(sem.pix.caixa2);
      sem.pix.total = r2(sem.pix.cora+sem.pix.caixa1+sem.pix.caixa2);
      sem.totalGeral = r2(sem.cultos.total+sem.pix.total);
      sem.catedral10 = (info&&Number(info.catedral_planilha)>0) ? Number(info.catedral_planilha) : r2(sem.totalGeral*0.10);
      sem.extra5     = (info&&Number(info.extra_planilha)>0)    ? Number(info.extra_planilha)    : r2(sem.totalGeral*0.05);
      sems["Semana "+n] = sem;
      tot.dizimo+=sem.cultos.dizimo; tot.oferta+=sem.cultos.oferta; tot.campanha+=sem.cultos.campanha; tot.totalCultos+=sem.cultos.total;
      tot.pixCora+=sem.pix.cora; tot.pixCaixa1+=sem.pix.caixa1; tot.pixCaixa2+=sem.pix.caixa2; tot.totalPix+=sem.pix.total;
      tot.totalGeral+=sem.totalGeral; tot.catedral+=sem.catedral10; tot.extra+=sem.extra5;
    });
    Object.keys(tot).forEach(k=>{ tot[k]=r2(tot[k]); });
    DEn["Entradas "+MESES_NOME[m-1]] = { semanas: sems, total: tot };
  });
  return DEn;
}

function montarDF(folha, funcionarios, vales, resumo){
  const nomePorId = {};
  FUNC_VINCULO = {};
  (funcionarios||[]).forEach(f=>{ nomePorId[f.id] = f.nome; if(f.vinculo) FUNC_VINCULO[f.nome] = f.vinculo; });
  const valesPor = {};       // mes|nome -> [{data,valor}]
  (vales||[]).forEach(v=>{
    const k = v.mes+"|"+nomePorId[v.funcionario_id];
    (valesPor[k] = valesPor[k]||[]).push({data:dataBR(v.data), valor:Number(v.valor)||0});
  });
  const resumoPor = {};
  (resumo||[]).forEach(r=>{ resumoPor[r.mes] = r.total_geral_planilha; });
  const porMes = {};
  (folha||[]).forEach(f=>{ (porMes[f.mes] = porMes[f.mes]||[]).push(f); });
  const ordem = n => { const i = ORDEM_FUNC.indexOf(n); return i<0 ? 999 : i; };
  const DFn = {};
  Object.keys(porMes).map(Number).sort((a,b)=>a-b).forEach(m=>{
    const md = { funcionarios:{}, totalGeral:0, totalVales:0, totalSaldo:0 };
    porMes[m].map(f=>({f, nome:nomePorId[f.funcionario_id]})).filter(x=>x.nome)
      .sort((a,b)=>ordemVinculo(a.nome)-ordemVinculo(b.nome) || ordem(a.nome)-ordem(b.nome) || a.nome.localeCompare(b.nome))
      .forEach(({f,nome})=>{
        md.funcionarios[nome] = { vinculo:vinculoDe(nome), salario:+f.salario, auxAlim:+f.aux_alimentacao, transporte:+f.transporte, total:+f.total,
          vales:+f.vales, saldo:+f.saldo, parte13:+f.parte_13, ferias:+f.ferias, ajuda:+f.ajuda,
          valesHist: valesPor[m+"|"+nome] || [] };
        md.totalGeral += +f.total; md.totalVales += +f.vales; md.totalSaldo += +f.saldo;
      });
    // (o total que vinha da planilha não é mais usado: o total é sempre a soma dos lançamentos)
    md.totalGeral=r2(md.totalGeral); md.totalVales=r2(md.totalVales); md.totalSaldo=r2(md.totalSaldo);
    DFn[MESES_NOME[m-1].toUpperCase()] = md;
  });
  return DFn;
}

// Saldos mensais e conferência vêm prontos do banco (views resumo_mensal e conferencia_mensal).
// Se falharem, o restante do painel continua funcionando.
async function carregarSaldos(){
  const a = "ano=eq."+ANO;
  const [res, conf, ig, resAnt] = await Promise.all([
    dbGetTudo("resumo_mensal?select=mes,entradas,saidas,saldo,saldo_acumulado&"+a+"&order=mes").catch(()=>[]),
    dbGetTudo("conferencia_mensal?select=mes,saldo_acumulado,saldo_real,diferenca,variacao_nao_explicada,variacao_no_mes,primeiro_fechamento,observacao&"+a+"&order=mes").catch(()=>[]),
    dbGet("igrejas?select=inicio_controle&limit=1").catch(()=>[]),
    dbGetTudo("resumo_mensal?select=mes,entradas,saidas,saldo&ano=eq."+(ANO-1)+"&order=mes").catch(()=>[]),   // ano anterior: só para os comparativos
  ]);
  RES_ANT = resAnt;
  MESES_COM_MOVIMENTO[ANO] = res.map(r=>r.mes); FECH_ANOS[ANO] = conf.filter(c=>c.saldo_real!=null).map(c=>c.mes);
  return { res, conf, inicio:(ig[0]&&ig[0].inicio_controle)||null };
}

// ── EXPORTAR PARA EXCEL ─────────────────────────────────────────────────────
// Gera um .xlsx do ano selecionado, direto do navegador, com os mesmos dados que o painel está mostrando.
// A biblioteca (ExcelJS) só é baixada quando você clica no botão.
let EXCELJS_PROMESSA = null;
function carregarExcelJS(){
  if(window.ExcelJS) return Promise.resolve();
  if(EXCELJS_PROMESSA) return EXCELJS_PROMESSA;
  const fontes = [
    "https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js",
    "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js"
  ];
  const tentar = i => new Promise((ok,erro)=>{
    if(i>=fontes.length) return erro(new Error("Não consegui baixar a biblioteca do Excel. Verifique a internet."));
    const s = document.createElement("script"); s.src = fontes[i];
    s.onload = ()=>ok(); s.onerror = ()=>{ s.remove(); tentar(i+1).then(ok,erro); };
    document.head.appendChild(s);
  });
  EXCELJS_PROMESSA = tentar(0).catch(e=>{ EXCELJS_PROMESSA = null; throw e; });
  return EXCELJS_PROMESSA;
}

const XL_MOEDA = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
const XL_COR_CAB = "FF1F3A5F";
function xlData(br){                       // "05/10/2026" -> data de verdade (o Excel ordena e filtra)
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br||""); return m ? new Date(Date.UTC(+m[3], +m[2]-1, +m[1])) : null;
}
function xlLimpo(t){ const s = (t==null) ? "" : String(t).trim(); return (s==="—"||s==="-") ? "" : s; }
function xlAba(wb, nome, colunas){
  const ws = wb.addWorksheet(nome, { views:[{ state:"frozen", ySplit:1 }] });
  ws.columns = colunas.map(c=>({ header:c.t, key:c.k, width:c.w, style: c.f ? { numFmt:c.f } : {} }));
  const cab = ws.getRow(1); cab.height = 22;
  cab.eachCell(c=>{
    c.font = { bold:true, color:{argb:"FFFFFFFF"} }; c.fill = { type:"pattern", pattern:"solid", fgColor:{argb:XL_COR_CAB} };
    c.alignment = { vertical:"middle", horizontal:"center", wrapText:true };
  });
  return ws;
}
function xlTotal(ws, ultimaLinha, colunasSoma, rotuloCol){
  if(ultimaLinha<2) return;
  const r = ws.addRow({}); r.font = { bold:true };
  ws.getCell(r.number, rotuloCol).value = "TOTAL";
  colunasSoma.forEach(col=>{
    const letra = ws.getColumn(col).letter;
    const c = ws.getCell(r.number, col);
    let soma = 0;
    for(let i=2;i<=ultimaLinha;i++){ const v = ws.getCell(i,col).value; soma += (v && typeof v==="object") ? (Number(v.result)||0) : (Number(v)||0); }
    c.value = { formula:`SUBTOTAL(109,${letra}2:${letra}${ultimaLinha})`, result:r2(soma) };   // acompanha o filtro da tabela
    c.numFmt = XL_MOEDA;
  });
  r.eachCell({includeEmpty:true}, c=>{ c.border = { top:{style:"medium"} }; });
}

async function montarExcel(){
  await carregarExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = "Painel Financeiro ICNV Rocha Miranda"; wb.created = new Date();
  const ano = ANO;
  const mesDe = k => MESES_NOME.indexOf(k.replace(/^(Despesas|Entradas) /,""));      // 0..11
  const nomeMes = i => MESES_NOME[i];

  // 1) RESUMO ───────────────────────────────────────────────
  {
    const ws = xlAba(wb, "Resumo", [
      {t:"Mês",k:"mes",w:14},{t:"Entradas",k:"ent",w:16,f:XL_MOEDA},{t:"Saídas",k:"sai",w:16,f:XL_MOEDA},
      {t:"Saldo do mês",k:"saldo",w:16,f:XL_MOEDA},{t:"Saldo acumulado",k:"acum",w:18,f:XL_MOEDA}]);
    try{
      const idLogo = wb.addImage({ base64: LOGOS["simbolo-escuro"].split(",")[1], extension:"png" });
      ws.addImage(idLogo, { tl:{ col:6.3, row:0.3 }, ext:{ width:150, height:102 } });
    }catch(e){}
    RES.forEach(r=>{
      const n = ws.rowCount + 1;
      ws.addRow({ mes:nomeMes(r.mes-1), ent:r2(r.entradas), sai:r2(r.saidas),
        saldo:{ formula:`B${n}-C${n}`, result:r2(r.entradas-r.saidas) }, acum:r2(r.saldo_acumulado) });
    });
    if(RES.length){
      const ult = ws.rowCount, t = ws.addRow({ mes:"TOTAL",
        ent:{formula:`SUM(B2:B${ult})`,result:r2(RES.reduce((s,r)=>s+Number(r.entradas),0))},
        sai:{formula:`SUM(C2:C${ult})`,result:r2(RES.reduce((s,r)=>s+Number(r.saidas),0))},
        saldo:{formula:`SUM(D2:D${ult})`,result:r2(RES.reduce((s,r)=>s+Number(r.entradas)-Number(r.saidas),0))} });
      t.font = { bold:true }; t.eachCell({includeEmpty:true},c=>{ c.border = { top:{style:"medium"} }; });
    }
    ws.addRow({});
    const nota = ws.addRow({ mes:`Igreja Cristã Nova Vida – Rocha Miranda · ano ${ano} · gerado em ${new Date().toLocaleString("pt-BR")}` });
    nota.font = { italic:true, color:{argb:"FF666666"} };
    if(INICIO_CONTROLE){
      const n2 = ws.addRow({ mes:`O saldo acumulado conta a partir de ${MESES_NOME[parseInt(INICIO_CONTROLE.slice(5,7))-1]}/${INICIO_CONTROLE.slice(0,4)}, início do controle.` });
      n2.font = { italic:true, color:{argb:"FF666666"} };
    }
  }

  // 2) SAÍDAS ───────────────────────────────────────────────
  {
    const ws = xlAba(wb, "Saídas", [
      {t:"Mês",k:"mes",w:12},{t:"Data",k:"data",w:12,f:"dd/mm/yyyy"},{t:"Categoria",k:"cat",w:22},{t:"Descrição",k:"desc",w:34},
      {t:"Responsável",k:"resp",w:16},{t:"Forma",k:"forma",w:14},{t:"Observação",k:"obs",w:34},{t:"Valor",k:"valor",w:15,f:XL_MOEDA},
      {t:"Comprovante",k:"comp",w:13},{t:"ID",k:"id",w:12}]);
    const lin = [];
    Object.entries(DD).forEach(([k,mes])=>{
      Object.entries(mes.categorias).forEach(([cat,descs])=>{
        Object.entries(descs).forEach(([desc,ls])=>ls.forEach(l=>lin.push({ m:mesDe(k), cat, desc, l })));
      });
    });
    lin.sort((a,b)=>a.m-b.m || ((xlData(a.l.data)||0)-(xlData(b.l.data)||0)) || a.cat.localeCompare(b.cat));
    lin.forEach(({m,cat,desc,l})=>{
      const r = ws.addRow({ mes:nomeMes(m), data:xlData(l.data), cat, desc:xlLimpo(desc), resp:xlLimpo(l.resp), forma:xlLimpo(l.forma),
        obs:xlLimpo(l.obs), valor:r2(l.valor), comp:"", id:l.codigo||"" });
      if(/^https?:\/\//i.test(l.comp||"")) r.getCell("comp").value = { text:"Abrir", hyperlink:l.comp };
    });
    xlTotal(ws, ws.rowCount, [8], 7);
    ws.autoFilter = { from:"A1", to:"J1" };
  }

  // 3) ENTRADAS (por culto e PIX) e SEMANAS (repasses) ───────
  {
    const ws = xlAba(wb, "Entradas", [
      {t:"Mês",k:"mes",w:12},{t:"Semana",k:"sem",w:10},{t:"Período",k:"per",w:22},{t:"Origem",k:"orig",w:26},
      {t:"Dízimo",k:"diz",w:14,f:XL_MOEDA},{t:"Oferta",k:"ofe",w:14,f:XL_MOEDA},{t:"Campanha",k:"cam",w:14,f:XL_MOEDA},
      {t:"PIX",k:"pix",w:14,f:XL_MOEDA},{t:"Total",k:"tot",w:15,f:XL_MOEDA}]);
    const wsS = xlAba(wb, "Semanas", [
      {t:"Mês",k:"mes",w:12},{t:"Semana",k:"sem",w:10},{t:"Período",k:"per",w:22},{t:"Cultos",k:"cul",w:15,f:XL_MOEDA},
      {t:"PIX",k:"pix",w:15,f:XL_MOEDA},{t:"Total da semana",k:"tot",w:16,f:XL_MOEDA},{t:"Catedral 10% (devido)",k:"cat",w:20,f:XL_MOEDA},{t:"Extra 5% (calculado)",k:"ext",w:20,f:XL_MOEDA}]);
    Object.entries(DE).sort((a,b)=>mesDe(a[0])-mesDe(b[0])).forEach(([k,mes])=>{
      Object.entries(mes.semanas).forEach(([sn,s])=>{
        const base = { mes:nomeMes(mesDe(k)), sem:sn.replace("Semana ",""), per:xlLimpo(s.periodo) };
        Object.entries(s.detalhes).forEach(([culto,d])=>{
          const n = ws.rowCount+1;
          ws.addRow(Object.assign({}, base, { orig:culto, diz:d.dizimo, ofe:d.oferta, cam:d.campanha, pix:0, tot:{formula:`SUM(E${n}:H${n})`,result:r2(d.dizimo+d.oferta+d.campanha)} }));
        });
        [["PIX Cora",s.pix.cora],["PIX Caixa 1",s.pix.caixa1],["PIX Caixa 2",s.pix.caixa2]].forEach(([nome,v])=>{
          if(!v) return; const n = ws.rowCount+1;
          ws.addRow(Object.assign({}, base, { orig:nome, diz:0, ofe:0, cam:0, pix:v, tot:{formula:`SUM(E${n}:H${n})`,result:v} }));
        });
        wsS.addRow(Object.assign({}, base, { cul:s.cultos.total, pix:s.pix.total, tot:s.totalGeral, cat:s.catedral10, ext:s.extra5 }));
      });
    });
    xlTotal(ws, ws.rowCount, [5,6,7,8,9], 4);
    ws.autoFilter = { from:"A1", to:"I1" };
    xlTotal(wsS, wsS.rowCount, [4,5,6,7,8], 3);
    wsS.autoFilter = { from:"A1", to:"H1" };
  }

  // 4) FOLHA e VALES ────────────────────────────────────────
  {
    const ws = xlAba(wb, "Folha", [
      {t:"Mês",k:"mes",w:12},{t:"Funcionário",k:"fun",w:16},{t:"Salário",k:"sal",w:14,f:XL_MOEDA},{t:"Aux. alimentação",k:"alim",w:15,f:XL_MOEDA},
      {t:"Transporte",k:"tra",w:14,f:XL_MOEDA},{t:"Total",k:"tot",w:14,f:XL_MOEDA},{t:"Vales",k:"val",w:14,f:XL_MOEDA},{t:"Saldo a pagar",k:"sld",w:15,f:XL_MOEDA},
      {t:"13º",k:"p13",w:13,f:XL_MOEDA},{t:"Férias",k:"fer",w:13,f:XL_MOEDA},{t:"Ajuda",k:"aju",w:13,f:XL_MOEDA},{t:"Vínculo",k:"vin",w:22}]);
    const wsV = xlAba(wb, "Vales", [{t:"Mês",k:"mes",w:12},{t:"Funcionário",k:"fun",w:16},{t:"Data",k:"data",w:12,f:"dd/mm/yyyy"},{t:"Valor",k:"valor",w:14,f:XL_MOEDA}]);
    Object.entries(DF).sort((a,b)=>MESES_NOME.findIndex(m=>m.toUpperCase()===a[0])-MESES_NOME.findIndex(m=>m.toUpperCase()===b[0])).forEach(([k,mes])=>{
      const nm = MESES_NOME.find(m=>m.toUpperCase()===k) || k;
      Object.entries(mes.funcionarios).forEach(([nome,f])=>{
        ws.addRow({ mes:nm, fun:nome, sal:f.salario, alim:f.auxAlim, tra:f.transporte, tot:f.total, val:f.vales, sld:f.saldo, p13:f.parte13, fer:f.ferias, aju:f.ajuda, vin:rotuloVinculo(nome) });
        (f.valesHist||[]).forEach(v=>wsV.addRow({ mes:nm, fun:nome, data:xlData(v.data), valor:v.valor }));
      });
    });
    xlTotal(ws, ws.rowCount, [3,4,5,6,7,8,9,10,11], 2);
    ws.autoFilter = { from:"A1", to:"L1" };
    xlTotal(wsV, wsV.rowCount, [4], 3);
    wsV.autoFilter = { from:"A1", to:"D1" };
  }

  // 5) CONFERÊNCIA ──────────────────────────────────────────
  {
    const ws = xlAba(wb, "Conferência", [
      {t:"Mês",k:"mes",w:12},{t:"Esperado",k:"esp",w:16,f:XL_MOEDA},{t:"Saldo real informado",k:"real",w:20,f:XL_MOEDA},
      {t:"Diferença",k:"dif",w:15,f:XL_MOEDA},{t:"Situação",k:"sit",w:22},{t:"Observação",k:"obs",w:46}]);
    const confPor = {}; CONF.forEach(c=>{ confPor[c.mes]=c; });
    RES.forEach(r=>{
      const c = confPor[r.mes];
      if(!c){ ws.addRow({ mes:nomeMes(r.mes-1), sit:"sem fechamento" }); return; }
      if(c.primeiro_fechamento){ ws.addRow({ mes:nomeMes(r.mes-1), real:r2(c.saldo_real), sit:"ponto de partida", obs:xlLimpo(c.observacao) }); return; }
      const n = ws.rowCount+1, esp = r2(c.saldo_real - c.variacao_no_mes), dif = r2(c.variacao_no_mes);
      const s = situacaoConf(dif).txt;
      ws.addRow({ mes:nomeMes(r.mes-1), esp, real:r2(c.saldo_real), dif:{formula:`C${n}-B${n}`,result:dif},
        sit: s==="bate" ? "Bate" : s==="falta" ? "Faltou dinheiro" : "Sobrou dinheiro", obs:xlLimpo(c.observacao) });
    });
    ws.addRow({});
    ws.addRow({ mes:"Esperado = total do fechamento anterior + resultado dos meses desde então. Diferença = Real − Esperado (tolerância de R$ 1,00)." }).font = { italic:true, color:{argb:"FF666666"} };
  }
  return wb;
}

async function exportarExcel(){
  const b = $("xlsxBtn"); if(!b || b.disabled) return;
  const antes = b.innerHTML; b.disabled = true; b.innerHTML = '<span>'+icoT("relogio",14)+'</span><span class="btxt"> Gerando...</span>';
  try{
    const wb = await montarExcel();
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `NovaVida_Financeiro_${ANO}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
    mostrarToast("✅ Excel de "+ANO+" baixado");
  }catch(e){
    mostrarToast("Não consegui gerar o Excel: "+(e.message||e), true);
  }finally{
    b.disabled = false; b.innerHTML = antes;
  }
}

// Todo mês que tem entradas ou folha também aparece no seletor, mesmo sem despesas ainda.
function completarMeses(dd){
  Object.keys(DE).forEach(k=>{ const n="Despesas "+k.replace("Entradas ",""); if(!dd[n]) dd[n]={categorias:{},total:0}; });
  Object.keys(DF).forEach(k=>{ const n="Despesas "+k.charAt(0)+k.slice(1).toLowerCase(); if(!dd[n]) dd[n]={categorias:{},total:0}; });
  return Object.fromEntries(Object.entries(dd).sort((x,y)=>MESES_NOME.indexOf(x[0].replace("Despesas ",""))-MESES_NOME.indexOf(y[0].replace("Despesas ",""))));
}

const SAIDAS_CAMPOS = "codigo,mes,data,descricao,categoria,forma_pagamento,valor,responsavel,observacao,comprovante_url,origem_aba,origem_linha";
const SAIDAS_ORDEM = "order=mes,origem_linha,data,codigo";

// Botão "Atualizar": o painel é a fonte dos dados, então só recarrega do banco.
async function atualizarAgora(){
  const b=$("refreshBtn"); b.disabled=true; b.innerHTML='<span>'+icoT("relogio",14)+'</span><span class="btxt"> Atualizando...</span>';
  try{
    if(TELA==="home") await carregarInicio(); else if(TELA==="contas") await carregarContas(); else if(TELA==="envelopes") await carregarEnvelopes(); else await carregarTudo();
  }finally{
    b.disabled=false; b.innerHTML='<span>'+ico("atualizar",15)+'</span><span class="btxt"> Atualizar</span>';
  }
}

// ─── CARREGAR DADOS (agora direto do banco) ───
async function carregarAnos(){
  try{
    const a = await dbGet("anos_disponiveis?select=ano&order=ano.desc");
    return await somarAnosAbertos([...new Set(a.map(x=>x.ano))]);
  }catch(e){
    // visão ainda não criada: descobre pelos próprios lançamentos
    const anos = new Set();
    for(const t of ["saidas","entradas","folha_mensal"]){
      try{ (await dbGet(t+"?select=ano&order=ano.desc&limit=1")).forEach(x=>anos.add(x.ano)); }catch(e2){}
    }
    return await somarAnosAbertos([...anos].sort((a,b)=>b-a));
  }
}
// Um ano "aberto" pelo painel (valores por dia da folha guardados) aparece na lista mesmo antes do primeiro lançamento.
async function somarAnosAbertos(lista){
  try{
    const pf = await dbGet("parametros_folha?select=ano&order=ano.desc");
    const set = new Set(lista); pf.forEach(x=>{ if(x && x.ano) set.add(x.ano); });
    return [...set].sort((a,b)=>b-a);
  }catch(e){
    if(e && e.message==="sessao_expirada") throw e;
    return lista;
  }
}

// ─── NAVEGAÇÃO: Início → Ano → Mês ───
const TITULOS = {
  equipe:      ["Acessos","Quem acessa o painel e o que cada pessoa pode fazer"],
  contas:      ["Contas","Boletos e despesas do mês · só o administrador vê"],
  envelopes:   ["Envelopes","Campanha: escritos e sobra por mês · só o administrador vê"],
  inicio:      ["Início","Bem-vindo ao financeiro da Igreja"],
  ano:         ["Visão do Ano","Entradas e saídas, mês a mês"],
  geral:       ["Visão Geral","Resumo financeiro do mês"],
  entrada:     ["Entradas","Arrecadação e receitas"],
  saida:       ["Saídas","Despesas e custos"],
  folha:       ["Equipe e Folha","Folha de pagamento e funcionários"],
  conferencia: ["Conferência","Esperado pelo sistema × saldo real em contas e espécie"],
  comprov:     ["Comprovantes","Vincular arquivos do Drive às despesas"],
  relatorio:   ["Relatório do Mês","Resumo para apresentar à liderança"],
};
const SUB_ABAS = [
  ["ano","barras",""," Visão do Ano"], ["geral","painel",""," Visão Geral"],
  ["entrada","entrada","var(--entrada)"," Entradas"], ["saida","saida","var(--saida)"," Saídas"],
  ["folha","equipe","var(--gold)"," Equipe e Folha"], ["conferencia","balanca","var(--gold,#b7791f)"," Conferência"],
];
const ABAS_COM_MES = ["geral","entrada","saida","folha","relatorio"];

