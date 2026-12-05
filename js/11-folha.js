// ─── PESSOAL / FOLHA DE PAGAMENTO ───
const FUNC_CORES = {
  "Alexandre":   {bg:"#3730a3", light:"#eef2ff", ft:"#3730a3"},
  "Carmen":      {bg:"#065f46", light:"#ecfdf5", ft:"#065f46"},
  "Luis":        {bg:"#0369a1", light:"#e0f2fe", ft:"#0369a1"},
  "Rodrigo":     {bg:"#c2410c", light:"#fff7ed", ft:"#c2410c"},
  "Vinicius":    {bg:"#166534", light:"#f0fdf4", ft:"#166534"},
  "Edilaine":    {bg:"#6b21a8", light:"#fdf4ff", ft:"#6b21a8"},
  "Adv.Douglas": {bg:"#92400e", light:"#fffbeb", ft:"#92400e"},
};

// Vínculo: define em qual bloco da aba Pessoal a pessoa aparece (vem do banco; se faltar, vale o padrão abaixo)
const VINCULOS = [
  { id:"clt",        titulo:"Funcionários — CNPJ da Igreja", rotulo:"CLT — CNPJ da Igreja", nota:"Salário líquido do contador + auxílio alimentação + transporte − vales" },
  { id:"cpf_pastor", titulo:"No CPF do Pastor",              rotulo:"CPF do Pastor",        nota:"Registrada no CPF do Pastor, com os mesmos benefícios" },
  { id:"honorario",  titulo:"Honorários",                    rotulo:"Honorário",            nota:"Valor único do mês, sem benefícios" },
];
const VINCULO_PADRAO = { "Edilaine":"cpf_pastor", "Adv.Douglas":"honorario" };
let FUNC_VINCULO = {};
const vinculoDe = nome => FUNC_VINCULO[nome] || VINCULO_PADRAO[nome] || "clt";
const rotuloVinculo = nome => (VINCULOS.find(v=>v.id===vinculoDe(nome))||VINCULOS[0]).rotulo;
const ordemVinculo = nome => Math.max(0, VINCULOS.findIndex(v=>v.id===vinculoDe(nome)));

let PESSOAL_VIEW = "visao"; // "visao" | "comparativo" | "evolucao"

function getMesFolha(){
  // Converter nome do mês de "Despesas(JUNHO)" → "JUNHO"
  return MES.replace("Despesas(","").replace(")","").replace("Despesas ","").trim().toUpperCase();
}

function renderFolha(el){
  const mesNome = getMesFolha();
  const mesDados = DF[mesNome] || null;

  const tabs = document.createElement("div");
  tabs.className = "pessoal-tabs fade-in";
  const tabDefs = [["visao","Visão Geral"],["comparativo","Comparativo"],["evolucao","Evolução Anual"]];
  tabDefs.forEach(function(pair){
    const v=pair[0]; const l=pair[1];
    const t=document.createElement("div");
    t.className="pessoal-tab"+(PESSOAL_VIEW===v?" ativo":"");
    t.textContent=l;
    t.onclick=function(){ PESSOAL_VIEW=v; renderFolhaAtual(); };
    tabs.appendChild(t);
  });
  el.appendChild(tabs);
  barraFolha(el);

  if(PESSOAL_VIEW==="visao") renderFolhaVisao(el,mesNome,mesDados);
  else if(PESSOAL_VIEW==="comparativo") renderFolhaComparativo(el,mesNome);
  else if(PESSOAL_VIEW==="evolucao") renderFolhaEvolucao(el);
}
function renderFolhaAtual(){
  Object.values(charts).forEach(c=>{ try{c.destroy();}catch(e){} }); charts={};
  const el=$("pageBody"); el.innerHTML="";
  renderFolha(el);
  setTimeout(()=>{
    revelar();
    aplicarOcultamento();
  },80);
}

// ═════════════════════════════════════════════════════════════════════════════
// FOLHA PELO PAINEL — lançar a folha do mês, valores por dia, dias trabalhados
// ═════════════════════════════════════════════════════════════════════════════
let FUNCS = [];            // [{id, nome, vinculo, al, tr, ativo}]  (al/tr = recebe alimentação / transporte)
let PARAM_FOLHA = {};      // ano -> {al, tr}   (valor POR DIA)
let FOLHA_DEZ_ANT = null;   // total da folha de dezembro do ano anterior (base do devido × pago de janeiro); null = não há lançamento
let DIAS_TRAB = {};        // "ano-mes" -> dias trabalhados naquele mês
let FOLHA_SQL = true;      // false = o SQL migracao_folha_painel.sql ainda não foi rodado
let FOLHA_EST = null;      // estado do formulário aberto
// Valores de partida quando o banco ainda não tem as colunas novas
const FLAGS_PADRAO = { "Alexandre":{al:true,tr:false}, "Edilaine":{al:false,tr:true}, "Adv.Douglas":{al:false,tr:false} };

function montarFuncs(lista){
  return (lista||[]).map(f=>{
    const nome = f.nome, vinculo = f.vinculo || VINCULO_PADRAO[nome] || "clt", p = FLAGS_PADRAO[nome] || {al:true, tr:true};
    const hon = vinculo==="honorario";
    return { id:f.id, nome, vinculo,
      al: hon ? false : (f.recebe_alimentacao===undefined ? p.al : !!f.recebe_alimentacao),
      tr: hon ? false : (f.recebe_transporte===undefined  ? p.tr : !!f.recebe_transporte),
      ativo: f.ativo!==false };
  });
}
async function buscarFuncionarios(){
  // tenta com todas as colunas; se alguma ainda não existe (SQL não rodado), cai para o que existir
  const tentativas = ["id,nome,vinculo,recebe_alimentacao,recebe_transporte,ativo","id,nome,vinculo,ativo","id,nome,vinculo","id,nome"];
  let ultimo;
  for(const c of tentativas){
    try{ return await dbGetTudo("funcionarios?select="+c+"&order=nome"); }
    catch(e){ ultimo = e; if(e.status && e.status!==400) throw e; }
  }
  throw ultimo;
}
async function buscarFolhaDezAnterior(){
  FOLHA_DEZ_ANT = null;
  try{
    const rows = await dbGetTudo("folha_mensal?select=total&ano=eq."+(ANO-1)+"&mes=eq.12");
    if(rows.length) FOLHA_DEZ_ANT = r2(rows.reduce((s,r)=>s+(Number(r.total)||0),0));
  }catch(e){ FOLHA_DEZ_ANT = null; }   // sem a base, janeiro continua aparecendo como "sem base"
}
async function buscarParamsDias(){
  const [pf, dt] = await Promise.all([
    dbGetTudo("parametros_folha?select=ano,valor_dia_alimentacao,valor_dia_transporte&order=ano").then(r=>{ FOLHA_SQL = true; return r; }, ()=>{ FOLHA_SQL = false; return []; }),
    dbGetTudo("dias_trabalhados?select=ano,mes,dias&order=ano,mes").catch(()=>[]),
  ]);
  PARAM_FOLHA = {}; pf.forEach(p=>{ PARAM_FOLHA[p.ano] = { al:Number(p.valor_dia_alimentacao)||0, tr:Number(p.valor_dia_transporte)||0 }; });
  DIAS_TRAB = {};   dt.forEach(d=>{ DIAS_TRAB[d.ano+"-"+d.mes] = Number(d.dias); });
}

// ── Dias úteis (segunda a sexta, menos feriados nacionais) ──
function pascoa(a){   // algoritmo de Meeus/Jones/Butcher
  const A=a%19, B=Math.floor(a/100), C=a%100, D=Math.floor(B/4), E=B%4, F=Math.floor((B+8)/25), G=Math.floor((B-F+1)/3);
  const H=(19*A+B-D-G+15)%30, I=Math.floor(C/4), K=C%4, L=(32+2*E+2*I-H-K)%7, M=Math.floor((A+11*H+22*L)/451);
  const mes=Math.floor((H+L-7*M+114)/31), dia=((H+L-7*M+114)%31)+1;
  return new Date(a, mes-1, dia);
}
function feriadosNacionais(a){   // "MM-DD" -> nome
  const f = {};
  [["01-01","Confraternização Universal"],["04-21","Tiradentes"],["05-01","Dia do Trabalho"],["09-07","Independência"],
   ["10-12","Nossa Senhora Aparecida"],["11-02","Finados"],["11-15","Proclamação da República"],
   ["11-20","Consciência Negra"],["12-25","Natal"]].forEach(([k,n])=>{ f[k]=n; });
  const sx = pascoa(a); sx.setDate(sx.getDate()-2);
  f[pad2(sx.getMonth()+1)+"-"+pad2(sx.getDate())] = "Sexta-feira Santa";
  return f;
}
function diasUteisMes(a, m){
  const fer = feriadosNacionais(a), n = new Date(a, m, 0).getDate();
  let semana = 0; const feriados = [];
  for(let d=1; d<=n; d++){
    const w = new Date(a, m-1, d).getDay();
    if(w===0 || w===6) continue;
    semana++;
    const k = pad2(m)+"-"+pad2(d);
    if(fer[k]) feriados.push({dia:d, nome:fer[k]});
  }
  return { dias: semana-feriados.length, semana, feriados };
}
// Os benefícios da folha de um mês são do mês SEGUINTE (folha de dezembro → janeiro do ano seguinte)
function mesDoBeneficio(ano, mes){ return mes===12 ? {ano:ano+1, mes:1} : {ano, mes:mes+1}; }
const numBR = v => (Number(v)||0).toFixed(2).replace(".",",");
const numBRouVazio = v => (Number(v)||0) ? numBR(v) : "";
function folhaMesAtual(){ return MESES_NOME.findIndex(n=>n.toUpperCase()===getMesFolha())+1; }

function folhaErroTexto(e){
  return (e.status===403 || /Sem permissão/i.test(e.message)) ? "Você não tem permissão para lançar a folha." :
         (e.status===404 || /Could not find the function|schema cache/i.test(e.message)) ? "O banco ainda não tem as funções da folha. Rode o arquivo migracao_folha_painel.sql no Supabase (SQL Editor)." :
         e.message==="sessao_expirada" ? "Sessão expirada. Entre de novo." :
         (e instanceof TypeError ? "Sem conexão. Tente de novo." : e.message);
}

// ── EXCEL DA FOLHA: um do mês (cada funcionário bem separado) e um do ano (total + um por funcionário) ──
const FX_COLS = [["Salário líquido",14],["Alimentação",14],["Transporte",13],["Total",14],["Vales",13],["Salário a pagar",15],["Férias",13],["13º",13],["Ajuda",13],["Soma de tudo",15]];
const fxSomaDe = f => r2((f.saldo||0)+(f.ferias||0)+(f.parte13||0)+(f.ajuda||0));
function fxObjSoma(lista){
  const o = {salario:0, auxAlim:0, transporte:0, total:0, vales:0, saldo:0, ferias:0, parte13:0, ajuda:0};
  lista.forEach(f=>Object.keys(o).forEach(k=>{ o[k] += (f[k]||0); }));
  Object.keys(o).forEach(k=>{ o[k] = r2(o[k]); });
  return o;
}
function fxEstiloCab(row, ate){
  row.height = 30;
  for(let c=1;c<=ate;c++){ const x = row.getCell(c); x.font = { bold:true, color:{argb:"FFFFFFFF"} }; x.fill = { type:"pattern", pattern:"solid", fgColor:{argb:XL_COR_CAB} }; x.alignment = { vertical:"middle", horizontal:c<=2?"left":"center", wrapText:true }; }
}
function fxCabecalhoTabela(ws, rotuloA, comVinculo){
  const r = ws.addRow([rotuloA, comVinculo?"Vínculo":""].concat(FX_COLS.map(c=>c[0]))); fxEstiloCab(r, 2+FX_COLS.length); return r.number;
}
// uma linha da tabela (colunas C..L). Total, Salário a pagar e Soma são fórmulas do Excel.
function fxLinha(ws, rotulo, vinculo, f){
  const r = ws.addRow([rotulo, vinculo||"", f.salario||0, f.auxAlim||0, f.transporte||0, null, f.vales||0, null, f.ferias||0, f.parte13||0, f.ajuda||0, null]), n = r.number;
  r.getCell(6).value = { formula:`SUM(C${n}:E${n})`, result:r2((f.salario||0)+(f.auxAlim||0)+(f.transporte||0)) };
  r.getCell(8).value = { formula:`F${n}-G${n}`, result:r2(f.saldo||0) };
  r.getCell(12).value = { formula:`H${n}+I${n}+J${n}+K${n}`, result:fxSomaDe(f) };
  for(let c=3;c<=12;c++) r.getCell(c).numFmt = XL_MOEDA;
  r.getCell(12).font = { bold:true }; r.getCell(8).font = { bold:true };
  return n;
}
function fxLinhaTotal(ws, de, ate, rotulo){
  const r = ws.addRow([rotulo, ""]), n = r.number;
  for(let c=3;c<=12;c++){ const L = ws.getColumn(c).letter; r.getCell(c).value = { formula:`SUM(${L}${de}:${L}${ate})`, result:r2(Array.from({length:ate-de+1},(_,i)=>{ const v = ws.getCell(de+i,c).value; return (v&&typeof v==="object") ? (Number(v.result)||0) : (Number(v)||0); }).reduce((a,b)=>a+b,0)) }; r.getCell(c).numFmt = XL_MOEDA; }
  r.font = { bold:true }; r.eachCell({includeEmpty:true}, c=>{ c.border = { top:{style:"medium"} }; c.fill = { type:"pattern", pattern:"solid", fgColor:{argb:"FFF1F5F9"} }; });
  return n;
}
function fxTitulo(ws, texto, sub){
  const r = ws.addRow([texto]); r.font = { bold:true, size:15, color:{argb:XL_COR_CAB} }; r.height = 24;
  if(sub){ const s = ws.addRow([sub]); s.font = { italic:true, color:{argb:"FF666666"} }; }
}
function fxSecao(ws, texto){
  ws.addRow([]); const r = ws.addRow([texto]); r.font = { bold:true, size:12, color:{argb:XL_COR_CAB} }; r.height = 22;
  for(let c=1;c<=12;c++) r.getCell(c).border = { bottom:{style:"medium", color:{argb:XL_COR_CAB}} };
}
function fxPagina(ws, paisagem){
  ws.pageSetup = { orientation: paisagem?"landscape":"portrait", paperSize:9, fitToPage:true, fitToWidth:1, fitToHeight:0, margins:{left:.4,right:.4,top:.5,bottom:.5,header:.2,footer:.2} };
  ws.headerFooter = { oddFooter:"&L"+"Igreja Cristã Nova Vida — Rocha Miranda"+"&RPágina &P de &N" };
}
function fxNomeAba(nome, usados){
  let n = String(nome).replace(/[\[\]:*?\/\\]/g,"-").slice(0,31) || "Aba", i = 2;
  while(usados.has(n.toLowerCase())){ n = n.slice(0,28)+" "+(i++); }
  usados.add(n.toLowerCase()); return n;
}
function fxOrdenarNomes(nomes){
  const ord = n => { const i = ORDEM_FUNC.indexOf(n); return i<0 ? 999 : i; };
  return [...nomes].sort((a,b)=>ordemVinculo(a)-ordemVinculo(b) || ord(a)-ord(b) || a.localeCompare(b));
}

async function montarExcelFolhaMes(mesNum){
  await carregarExcelJS();
  const nomeMes = MESES_NOME[mesNum-1], md = DF[nomeMes.toUpperCase()];
  const wb = new ExcelJS.Workbook(); wb.creator = "Dashboard Financeiro — ICNV Rocha Miranda"; wb.created = new Date();
  const nomes = fxOrdenarNomes(Object.keys(md.funcionarios));
  const ben = mesDoBeneficio(ANO, mesNum), dias = DIAS_TRAB[ben.ano+"-"+ben.mes], pa = PARAM_FOLHA[ben.ano];

  // ── Aba 1: resumo do mês ──
  {
    const ws = wb.addWorksheet("Resumo do mês", { views:[{ showGridLines:false }] });
    ws.columns = [{width:22},{width:24}].concat(FX_COLS.map(c=>({width:c[1]})));
    fxTitulo(ws, "Folha de pagamento — "+nomeMes+" de "+ANO, "Igreja Cristã Nova Vida — Rocha Miranda"+(dias!==undefined && pa ? " · benefícios de "+MESES_NOME[ben.mes-1]+": "+dias+" dias × alimentação "+fBRL(pa.al)+" e transporte "+fBRL(pa.tr)+" por dia" : ""));
    const ini = [];
    VINCULOS.forEach(v=>{
      const lista = nomes.filter(n=>vinculoDe(n)===v.id); if(!lista.length) return;
      fxSecao(ws, v.titulo); fxCabecalhoTabela(ws, "Pessoa", true);
      const de = ws.rowCount+1;
      lista.forEach(n=>fxLinha(ws, n, v.rotulo, md.funcionarios[n]));
      ini.push([de, ws.rowCount]);
      if(lista.length>1) fxLinhaTotal(ws, de, ws.rowCount, "Subtotal — "+v.titulo);
    });
    fxSecao(ws, "Pagamentos do mês — cada um é pago separado"); fxCabecalhoTabela(ws, "Pessoa", false);
    const de2 = ws.rowCount+1;
    nomes.forEach(n=>fxLinha(ws, n, "", md.funcionarios[n]));
    fxLinhaTotal(ws, de2, ws.rowCount, "TOTAL DO MÊS");
    ws.addRow([]);
    ws.addRow(["Salário a pagar = (salário líquido + alimentação + transporte) − vales. Férias, 13º e Ajuda são pagos separadamente; a coluna “Soma de tudo” é só para conferência."]).font = { italic:true, color:{argb:"FF666666"} };
    fxPagina(ws, true);
  }

  // ── Aba 2: cada funcionário em seu bloco, uma página por pessoa ──
  {
    const ws = wb.addWorksheet("Por funcionário", { views:[{ showGridLines:false }] });
    ws.columns = [{width:42},{width:18},{width:30}];
    const caixa = (de, ate)=>{
      for(let r=de;r<=ate;r++){ for(let c=1;c<=3;c++){ const x = ws.getCell(r,c), b = Object.assign({}, x.border||{});
        if(r===de) b.top = {style:"medium"}; if(r===ate) b.bottom = {style:"medium"}; if(c===1) b.left = {style:"medium"}; if(c===3) b.right = {style:"medium"}; x.border = b; } }
    };
    const linha = (rot, valor, opc={})=>{
      const r = ws.addRow([rot, valor, opc.nota||""]); r.getCell(2).numFmt = XL_MOEDA; r.getCell(3).alignment = { indent:1 };
      if(opc.negrito) r.font = { bold:true };
      if(opc.fundo) for(let c=1;c<=3;c++) r.getCell(c).fill = { type:"pattern", pattern:"solid", fgColor:{argb:opc.fundo} };
      if(opc.recuo) r.getCell(1).alignment = { indent:2 };
      if(opc.cinza) r.getCell(3).font = { italic:true, color:{argb:"FF666666"} };
      return r.number;
    };
    nomes.forEach((nome, idx)=>{
      const f = md.funcionarios[nome], hon = vinculoDe(nome)==="honorario";
      if(idx>0) ws.addRow([]);
      const ini = ws.rowCount+1;
      const band = ws.addRow([nome, rotuloVinculo(nome)+" · "+nomeMes+"/"+ANO]); band.height = 26;
      ws.mergeCells(band.number,2,band.number,3);
      for(let c=1;c<=3;c++){ const x = band.getCell(c); x.font = { bold:true, size:c===1?14:11, color:{argb:"FFFFFFFF"} }; x.fill = { type:"pattern", pattern:"solid", fgColor:{argb:XL_COR_CAB} }; x.alignment = { vertical:"middle", horizontal:c===1?"left":"right" }; }
      let rTot;
      if(hon){
        rTot = linha("Honorário do mês", f.salario||f.total||0, {negrito:true, nota:"valor único, sem benefícios"});
      } else {
        const a = linha("Salário líquido (do contador)", f.salario||0), b2 = linha("Auxílio alimentação", f.auxAlim||0, {nota:dias!==undefined&&pa?dias+" dias × "+fBRL(pa.al):""}), c2 = linha("Transporte", f.transporte||0, {nota:dias!==undefined&&pa?dias+" dias × "+fBRL(pa.tr):""});
        rTot = linha("Total do mês", f.total||0, {negrito:true, fundo:"FFF1F5F9"});
        ws.getCell(rTot,2).value = { formula:`SUM(B${a}:B${c2})`, result:r2((f.salario||0)+(f.auxAlim||0)+(f.transporte||0)) };
      }
      const hist = f.valesHist||[], v0 = ws.rowCount+1;
      hist.forEach(v=>linha("Vale de "+(v.data||"(sem data)"), v.valor, {recuo:true, cinza:true}));
      const rVal = linha("Total de vales", hist.length ? 0 : (f.vales||0), {negrito:!!hist.length});
      if(hist.length) ws.getCell(rVal,2).value = { formula:`SUM(B${v0}:B${rVal-1})`, result:r2(hist.reduce((s,v)=>s+v.valor,0)) };
      const rPag = linha(hon?"A PAGAR (honorário)":"SALÁRIO A PAGAR", f.saldo||0, {negrito:true, fundo:"FFDCFCE7", nota:hon?"":"total do mês − vales"});
      ws.getCell(rPag,2).value = { formula:`B${rTot}-B${rVal}`, result:r2(f.saldo||0) };
      const sub = ws.addRow(["Pagos separadamente:"]); sub.font = { bold:true, color:{argb:"FF92400E"} };
      const rF = linha("Férias", f.ferias||0, {recuo:true}), r13 = linha("13º (parcela do mês)", f.parte13||0, {recuo:true}), rA = linha("Ajuda / extra", f.ajuda||0, {recuo:true});
      const rS = linha("SOMA DE TUDO (só para conferir)", fxSomaDe(f), {negrito:true, fundo:"FFFEF9C3"});
      ws.getCell(rS,2).value = { formula:`B${rPag}+B${rF}+B${r13}+B${rA}`, result:fxSomaDe(f) };
      caixa(ini, ws.rowCount);
      if(idx<nomes.length-1) ws.getRow(ws.rowCount).addPageBreak();
    });
    fxPagina(ws, false);
  }
  return { wb, arquivo:`Folha_${nomeMes}_${ANO}.xlsx` };
}

async function montarExcelFolhaAno(){
  await carregarExcelJS();
  const meses = Object.keys(DF).sort((a,b)=>MESES_NOME.findIndex(m=>m.toUpperCase()===a)-MESES_NOME.findIndex(m=>m.toUpperCase()===b));
  const nomeDe = k => MESES_NOME.find(m=>m.toUpperCase()===k) || k;
  const wb = new ExcelJS.Workbook(); wb.creator = "Dashboard Financeiro — ICNV Rocha Miranda"; wb.created = new Date();
  const todos = new Set(); meses.forEach(k=>Object.keys(DF[k].funcionarios).forEach(n=>todos.add(n)));
  const nomes = fxOrdenarNomes(todos), usados = new Set(["total do ano"]);

  // ── Aba 1: total do ano ──
  {
    const ws = wb.addWorksheet("Total do ano", { views:[{ showGridLines:false }] });
    ws.columns = [{width:22},{width:24}].concat(FX_COLS.map(c=>({width:c[1]})));
    fxTitulo(ws, "Folha de pagamento — "+ANO+" (total do ano)", "Igreja Cristã Nova Vida — Rocha Miranda · "+meses.length+" mês(es) com folha");
    fxSecao(ws, "Mês a mês (todos os funcionários)"); fxCabecalhoTabela(ws, "Mês", false);
    const de = ws.rowCount+1;
    meses.forEach(k=>fxLinha(ws, nomeDe(k), "", fxObjSoma(Object.values(DF[k].funcionarios))));
    fxLinhaTotal(ws, de, ws.rowCount, "TOTAL DO ANO");
    fxSecao(ws, "Cada funcionário no ano"); fxCabecalhoTabela(ws, "Pessoa", true);
    const de2 = ws.rowCount+1;
    nomes.forEach(n=>fxLinha(ws, n, rotuloVinculo(n), fxObjSoma(meses.map(k=>DF[k].funcionarios[n]).filter(Boolean))));
    fxLinhaTotal(ws, de2, ws.rowCount, "TOTAL DO ANO");
    fxSecao(ws, "Por vínculo"); fxCabecalhoTabela(ws, "Vínculo", false);
    VINCULOS.forEach(v=>{
      const lista = []; meses.forEach(k=>Object.entries(DF[k].funcionarios).forEach(([n,f])=>{ if(vinculoDe(n)===v.id) lista.push(f); }));
      if(lista.length) fxLinha(ws, v.titulo, "", fxObjSoma(lista));
    });
    ws.addRow([]);
    ws.addRow(["Salário a pagar = (salário líquido + alimentação + transporte) − vales. Férias, 13º e Ajuda são pagos separadamente; a coluna “Soma de tudo” é só para conferência."]).font = { italic:true, color:{argb:"FF666666"} };
    fxPagina(ws, true);
  }

  // ── Uma aba por funcionário ──
  nomes.forEach(nome=>{
    const ws = wb.addWorksheet(fxNomeAba(nome, usados), { views:[{ showGridLines:false }] });
    ws.columns = [{width:22},{width:24}].concat(FX_COLS.map(c=>({width:c[1]})));
    fxTitulo(ws, nome+" — "+ANO, rotuloVinculo(nome)+" · Igreja Cristã Nova Vida — Rocha Miranda");
    ws.addRow([]); fxCabecalhoTabela(ws, "Mês", false);
    const de = ws.rowCount+1, vales = [];
    meses.forEach(k=>{ const f = DF[k].funcionarios[nome]; if(!f) return; fxLinha(ws, nomeDe(k), "", f); (f.valesHist||[]).forEach(v=>vales.push([nomeDe(k), v.data, v.valor])); });
    fxLinhaTotal(ws, de, ws.rowCount, "TOTAL DO ANO");
    if(vales.length){
      fxSecao(ws, "Vales do ano"); const h = ws.addRow(["Mês","Data","Valor"]); fxEstiloCab(h, 3); h.height = 20;
      const v0 = ws.rowCount+1;
      vales.forEach(v=>{ const r = ws.addRow([v[0], xlData(v[1])||v[1], v[2]]); r.getCell(2).numFmt = "dd/mm/yyyy"; r.getCell(2).alignment = { horizontal:"left" }; r.getCell(3).numFmt = XL_MOEDA; });
      const t = ws.addRow(["Total de vales","", {formula:`SUM(C${v0}:C${ws.rowCount})`, result:r2(vales.reduce((s,v)=>s+v[2],0))}]); t.font = { bold:true }; t.getCell(3).numFmt = XL_MOEDA;
    }
    fxPagina(ws, true);
  });
  return { wb, arquivo:`Folha_${ANO}.xlsx` };
}

async function baixarXlsx(wb, arquivo){
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = arquivo;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}
async function exportarFolhaExcel(tipo, btn){
  if(btn && btn.disabled) return;
  const mes = folhaMesAtual();
  if(tipo==="mes" && (!mes || !DF[MESES_NOME[mes-1].toUpperCase()])){ mostrarToast("Este mês ainda não tem folha lançada.", true); return; }
  if(tipo==="ano" && !Object.keys(DF).length){ mostrarToast("Este ano ainda não tem folha lançada.", true); return; }
  const antes = btn ? btn.innerHTML : ""; if(btn){ btn.disabled = true; btn.innerHTML = ""+icoT("relogio",14)+"Gerando..."; }
  try{
    const r = tipo==="mes" ? await montarExcelFolhaMes(mes) : await montarExcelFolhaAno();
    await baixarXlsx(r.wb, r.arquivo);
    mostrarToast("✅ Excel baixado: "+r.arquivo);
  }catch(e){ mostrarToast("Não consegui gerar o Excel: "+(e.message||e), true); }
  finally{ if(btn){ btn.disabled = false; btn.innerHTML = antes; } }
}

// ── Barra de botões da aba Pessoal ──
function barraFolha(el){
  const mes = folhaMesAtual(); if(!mes) return;
  const tem = !!DF[getMesFolha()], adm = SOU_ADMIN();
  const bar = div("folha-barra fade-in");
  let html = "";
  if(adm && !FOLHA_SQL){
    html += '<p class="folha-aviso" style="width:100%">'+icoT("alerta",14)+'Para lançar a folha pelo painel, falta rodar o arquivo <b>migracao_folha_painel.sql</b> no Supabase (SQL Editor). Enquanto isso, a folha continua sendo lida da planilha.</p>';
  } else if(adm){
    html += '<button class="topbar-btn ativo" id="btnFolhaMes" onclick="abrirFolha()">'+icoT(tem?"editar":"mais",14)+(tem?"Editar folha de ":"Lançar folha de ")+MESES_NOME[mes-1]+'</button>'
      +'<button class="topbar-btn" id="btnFolhaParam" onclick="abrirParamFolha('+ANO+')">'+icoT("config",14)+'Valores por dia de '+ANO+'</button>';
  }
  html += '<button class="topbar-btn" id="btnExcelMes" onclick="exportarFolhaExcel(\'mes\', this)" title="Uma planilha com cada funcionário separado">'+icoT("baixar",14)+'Excel de '+MESES_NOME[mes-1]+'</button>'
    +'<button class="topbar-btn" id="btnExcelAno" onclick="exportarFolhaExcel(\'ano\', this)" title="Total do ano e uma aba para cada funcionário">'+icoT("baixar",14)+'Excel do ano '+ANO+'</button>';
  bar.innerHTML = html;
  el.appendChild(bar);
}

// ── Modal da folha do mês ──
function folhaPessoasDoMes(mes){
  const md = DF[MESES_NOME[mes-1].toUpperCase()], dados = md ? md.funcionarios : {};
  const lista = FUNCS.filter(f=>f.ativo || dados[f.nome]);
  const ordem = n => { const i = ORDEM_FUNC.indexOf(n); return i<0 ? 999 : i; };
  lista.sort((a,b)=>Math.max(0,VINCULOS.findIndex(v=>v.id===a.vinculo))-Math.max(0,VINCULOS.findIndex(v=>v.id===b.vinculo)) || ordem(a.nome)-ordem(b.nome) || a.nome.localeCompare(b.nome));
  return lista.map(f=>({ f, d: dados[f.nome]||null }));
}
function folhaCardHtml(f, d){
  const hon = f.vinculo==="honorario", n = escHtml(f.nome);
  const cor = FUNC_CORES[f.nome] || {bg:"#334155"};
  const vales = (d && d.valesHist || []).map(v=>folhaValeHtml(v.data ? (dataBRparaISO(v.data)||"") : "", v.valor)).join("");
  const campo = (cls, rotulo, valor, extra) => `<div><label class="ia-form-label">${rotulo}</label><input class="ent-sel desp-in ${cls}" inputmode="decimal" autocomplete="off" value="${valor}" ${extra||""}></div>`;
  return `<div class="fp-card" data-fid="${escHtml(f.id)}" data-nome="${n}" data-vinc="${escHtml(f.vinculo)}" data-al0="${f.al?1:0}" data-tr0="${f.tr?1:0}" data-at0="${f.ativo?1:0}">
    <div class="fp-card-hdr">
      <span class="func-avatar" style="background:${cor.bg};width:30px;height:30px;font-size:14px">${n.charAt(0).toUpperCase()}</span>
      <div><b>${n}</b><span class="fp-vinc">${rotuloVinculo(f.nome)}</span></div>
      <div class="fp-res-top"><i>A pagar (saldo)</i><b class="fp-saldo">R$ 0,00</b></div>
      <button type="button" class="topbar-btn fp-mini fp-tirar" title="Tira esta pessoa da folha deste mês (não apaga o cadastro dela)" onmousedown="event.preventDefault()" onclick="folhaTirar(this)">${icoT("fechar",14)}Tirar do mês</button>
    </div>
    <div class="fp-grid">
      ${campo("fp-sal", hon ? "Honorário do mês (R$)" : "Salário líquido do contador (R$)", d ? numBRouVazio(d.salario) : "", 'oninput="folhaRecalc()"')}
      ${hon ? "" : `
      <div><label class="ia-form-label">Alimentação (R$)</label><input class="ent-sel desp-in fp-aux" inputmode="decimal" autocomplete="off" value="${d ? numBR(d.auxAlim) : ""}" oninput="folhaManual(this)"><span class="fp-hint fp-aux-hint"></span></div>
      <div><label class="ia-form-label">Transporte (R$)</label><input class="ent-sel desp-in fp-tra" inputmode="decimal" autocomplete="off" value="${d ? numBR(d.transporte) : ""}" oninput="folhaManual(this)"><span class="fp-hint fp-tra-hint"></span></div>`}
      ${campo("fp-13", "Parte do 13º (R$)", d ? numBRouVazio(d.parte13) : "", 'oninput="folhaRecalc()"')}
      ${campo("fp-fer", "Férias (R$)", d ? numBRouVazio(d.ferias) : "", 'oninput="folhaRecalc()"')}
      ${campo("fp-aju", "Ajuda / extra (R$)", d ? numBRouVazio(d.ajuda) : "", 'oninput="folhaRecalc()"')}
    </div>
    ${hon ? "" : `<div class="fp-flags">
      <label><input type="checkbox" class="fp-chk-al" ${f.al?"":"checked"} onchange="folhaFlag(this,'aux')"> Almoço no local (sem alimentação)</label>
      <label><input type="checkbox" class="fp-chk-tr" ${f.tr?"":"checked"} onchange="folhaFlag(this,'tra')"> Cartão de transporte (sem transporte)</label>
    </div>`}
    <div class="fp-flags"><label><input type="checkbox" class="fp-chk-at" ${f.ativo?"":"checked"}> Saiu da folha (não aparece nos meses seguintes)</label></div>
    <div class="fp-vales"><div class="fp-vales-hdr"><span>Vales do mês</span><button type="button" class="topbar-btn fp-mini" onmousedown="event.preventDefault()" onclick="folhaAddVale(this)">${icoT("mais",14)}vale</button></div><div class="fp-vales-lista">${vales}</div></div>
    <div class="fp-sep">
      <p class="fp-sep-tit">${icoT("cartao",14)}Pagar separado</p>
      <div class="fp-sep-l"><span>Salário a pagar${hon?"":" (líquido + benefícios − vales)"}</span><b class="fp-r-saldo">R$ 0,00</b></div>
      <div class="fp-sep-l"><span>${icoT("sol",14)}Férias</span><b class="fp-r-fer">R$ 0,00</b></div>
      <div class="fp-sep-l"><span>${icoT("calendario",14)}13º</span><b class="fp-r-13">R$ 0,00</b></div>
      <div class="fp-sep-l"><span>${icoT("mais",14)}Ajuda</span><b class="fp-r-aju">R$ 0,00</b></div>
      <div class="fp-sep-l fp-soma"><span>Soma de tudo (só para conferir)</span><b class="fp-r-soma">R$ 0,00</b></div>
    </div>
  </div>`;
}
function folhaValeHtml(dataISO, valor){
  return `<div class="fp-vale"><input type="date" class="ent-sel fp-vd" min="2000-01-01" max="2100-12-31" value="${dataISO||""}" aria-label="Data do vale"><input class="ent-sel fp-vv" inputmode="decimal" autocomplete="off" placeholder="Valor" value="${valor?numBR(valor):""}" oninput="folhaRecalc()" aria-label="Valor do vale"><button type="button" class="topbar-btn fp-mini" title="Tirar este vale" onmousedown="event.preventDefault()" onclick="this.parentNode.remove();folhaRecalc()">${icoT("fechar",14)}</button></div>`;
}
function folhaTirar(btn){   // a pessoa não faz parte da folha deste mês: some da ficha e, ao salvar, os lançamentos dela neste mês são apagados
  const card = btn.closest(".fp-card"), nome = card.dataset.nome;
  if(!confirm("Tirar "+nome+" da folha de "+MESES_NOME[FOLHA_EST.mes-1]+"?\n\nAo salvar, os lançamentos dela neste mês são apagados. O cadastro dela continua (outros meses não mudam).")) return;
  card.dataset.fora = "1"; card.style.display = "none"; folhaRecalc();
  const msg = $("folhaMsg"); msg.style.color = "var(--muted)"; msg.textContent = nome+" foi tirada desta folha. Clique em “Salvar folha” para confirmar.";
}
function folhaAddVale(btn){
  const card = btn.closest(".fp-card"), lista = card.querySelector(".fp-vales-lista");
  lista.insertAdjacentHTML("beforeend", folhaValeHtml("", 0));
  const ult = lista.lastElementChild; if(ult) ult.querySelector(".fp-vv").focus();
}
function folhaDiasAtual(){
  const s = ($("folhaDias").value||"").trim();
  return /^\d{1,2}$/.test(s) && +s<=31 ? +s : null;
}
function folhaBeneficios(card, dias, pa){   // {aux, tra} ou null onde não dá para calcular
  const hon = card.dataset.vinc==="honorario"; if(hon) return {aux:0, tra:0};
  const noAl = card.querySelector(".fp-chk-al").checked, noTr = card.querySelector(".fp-chk-tr").checked;
  return {
    aux: noAl ? 0 : (pa && dias!==null ? r2(dias*pa.al) : null),
    tra: noTr ? 0 : (pa && dias!==null ? r2(dias*pa.tr) : null),
  };
}
// Preenche alimentação/transporte (menos os que você digitou à mão)
function folhaAutoCard(card, forcar){
  if(card.dataset.vinc==="honorario") return;
  const E = FOLHA_EST, dias = folhaDiasAtual(), pa = PARAM_FOLHA[E.bano], b = folhaBeneficios(card, dias, pa);
  [["aux","fp-aux","fp-aux-hint","fp-chk-al",pa&&pa.al,"almoço no local — sem auxílio alimentação"],
   ["tra","fp-tra","fp-tra-hint","fp-chk-tr",pa&&pa.tr,"cartão de transporte — sem vale transporte"]].forEach(([k,cin,chint,cchk,vd,txtSem])=>{
    const inp = card.querySelector("."+cin), hint = card.querySelector("."+chint), sem = card.querySelector("."+cchk).checked;
    if(forcar) inp.dataset.manual = "";
    if(inp.dataset.manual!=="1" && b[k]!==null) inp.value = numBR(b[k]);
    hint.innerHTML = sem ? txtSem :
      inp.dataset.manual==="1" ? 'valor digitado à mão <button type="button" class="desp-usar" onmousedown="event.preventDefault()" onclick="folhaRecalcular(this)">↺ calcular de novo</button>' :
      (b[k]!==null ? dias+" dias × "+fBRL(vd) : (!pa ? "defina o valor por dia do ano" : "informe os dias trabalhados"));
  });
}
function folhaManual(inp){ inp.dataset.manual = "1"; folhaAutoCard(inp.closest(".fp-card"), false); folhaRecalc(); }
function folhaRecalcular(btn){   // volta ao cálculo automático
  const card = btn.closest(".fp-card"), inp = btn.closest("div").querySelector("input");
  inp.dataset.manual = ""; folhaAutoCard(card, false); folhaRecalc();
}
function folhaFlag(chk, qual){   // marcou/desmarcou "almoço no local" / "cartão de transporte"
  const card = chk.closest(".fp-card"); card.querySelector(qual==="aux"?".fp-aux":".fp-tra").dataset.manual = "";
  folhaAutoCard(card, false); folhaRecalc();
}
function folhaAutoTudo(){
  document.querySelectorAll("#folhaCards .fp-card").forEach(c=>folhaAutoCard(c, false));
  folhaDiasHint(); folhaRecalc();
}
function folhaDiasHint(){
  const E = FOLHA_EST; if(!E) return;
  const sug = diasUteisMes(E.bano, E.bmes), pa = PARAM_FOLHA[E.bano], dias = folhaDiasAtual();
  const fer = sug.feriados.map(f=>pad2(f.dia)+"/"+pad2(E.bmes)+" "+f.nome).join(", ");
  $("folhaDiasSug").innerHTML = `Sugestão: <b>${sug.dias}</b> dias úteis (${sug.semana} dias de segunda a sexta${sug.feriados.length?" − "+sug.feriados.length+" feriado(s) nacional(is): "+escHtml(fer):", sem feriado nacional"}).`
    +(dias!==sug.dias ? ' <button type="button" class="desp-usar" onmousedown="event.preventDefault()" onclick="folhaUsarDias('+sug.dias+')">usar '+sug.dias+'</button>' : "")
    +'<br><span style="color:var(--muted)">Carnaval, Corpus Christi e feriados do Rio não são descontados — ajuste o número se precisar.</span>';
  $("folhaParamInfo").innerHTML = pa
    ? `Valor por dia em ${E.bano}: alimentação <b>${fBRL(pa.al)}</b> · transporte <b>${fBRL(pa.tr)}</b> <button type="button" class="desp-usar" onmousedown="event.preventDefault()" onclick="abrirParamFolha(${E.bano})">${icoT("config",14)}alterar</button>`
    : `<span style="color:var(--saida)">Ainda não há valor por dia para ${E.bano}.</span> <button type="button" class="desp-usar" onmousedown="event.preventDefault()" onclick="abrirParamFolha(${E.bano})">${icoT("config",14)}definir valores de ${E.bano}</button>`;
}
function folhaUsarDias(n){ $("folhaDias").value = n; folhaAutoTudo(); }

function folhaLerCard(card){
  const num = cls => { const el = card.querySelector("."+cls); if(!el) return 0; const s = (el.value||"").trim(); if(!s) return 0; const v = parseValorBR(s); return isNaN(v) ? NaN : v; };
  const vales = [...card.querySelectorAll(".fp-vale")].map(r=>{
    const s = r.querySelector(".fp-vv").value.trim(), d = r.querySelector(".fp-vd").value;
    return { el:r.querySelector(".fp-vv"), data:d, valor: s ? parseValorBR(s) : (d ? NaN : null) };
  }).filter(v=>v.valor!==null);
  return { sal:num("fp-sal"), aux:num("fp-aux"), tra:num("fp-tra"), p13:num("fp-13"), fer:num("fp-fer"), aju:num("fp-aju"), vales };
}
function folhaCalcCard(card){
  const x = folhaLerCard(card), z = v => isNaN(v) ? 0 : v;
  const total = r2(z(x.sal)+z(x.aux)+z(x.tra)), vales = r2(x.vales.reduce((s,v)=>s+z(v.valor),0)), saldo = r2(total-vales);
  const fer = r2(z(x.fer)), p13 = r2(z(x.p13)), aju = r2(z(x.aju));
  return { total, vales, saldo, fer, p13, aju, soma: r2(saldo+fer+p13+aju) };
}
function folhaRecalc(){
  const T = {saldo:0, fer:0, p13:0, aju:0, soma:0, vales:0, total:0};
  document.querySelectorAll("#folhaCards .fp-card:not([data-fora='1'])").forEach(card=>{
    const c = folhaCalcCard(card), set = (cls,v)=>{ card.querySelector("."+cls).textContent = fBRL(v); };
    set("fp-saldo",c.saldo); set("fp-r-saldo",c.saldo); set("fp-r-fer",c.fer); set("fp-r-13",c.p13); set("fp-r-aju",c.aju); set("fp-r-soma",c.soma);
    card.querySelector(".fp-saldo").style.color = c.saldo<0 ? "var(--saida)" : "";
    card.classList.toggle("fp-neg", c.saldo<0);
    Object.keys(T).forEach(k=>{ T[k] += c[k]||0; });
  });
  Object.keys(T).forEach(k=>{ T[k] = r2(T[k]); });
  $("folhaTotais").innerHTML = `<span>Salários a pagar: <b>${fBRL(T.saldo)}</b></span><span>${icoT("sol",14)}Férias: <b>${fBRL(T.fer)}</b></span><span>${icoT("calendario",14)}13º: <b>${fBRL(T.p13)}</b></span><span>${icoT("mais",14)}Ajuda: <b>${fBRL(T.aju)}</b></span><span class="geral">Soma de tudo: <b>${fBRL(T.soma)}</b></span>`;
}

function abrirFolha(){
  if(!SOU_ADMIN()) return;
  const mes = folhaMesAtual(); if(!mes) return;
  const ben = mesDoBeneficio(ANO, mes), md = DF[MESES_NOME[mes-1].toUpperCase()];
  FOLHA_EST = { mes, ano:ANO, bano:ben.ano, bmes:ben.mes, existia:!!md };
  $("folhaTitulo").textContent = (md ? "Editar a folha de " : "Lançar a folha de ")+MESES_NOME[mes-1]+" / "+ANO;
  $("folhaBenefTit").innerHTML = `Dias trabalhados em <b>${MESES_NOME[ben.mes-1]}${ben.ano!==ANO?" de "+ben.ano:""}</b> <span style="color:var(--muted);font-weight:400">(base dos benefícios — a folha de ${MESES_NOME[mes-1]} paga o auxílio de ${MESES_NOME[ben.mes-1]})</span>`;
  const salvo = DIAS_TRAB[ben.ano+"-"+ben.mes];
  $("folhaDias").value = salvo!==undefined ? salvo : diasUteisMes(ben.ano, ben.mes).dias;
  $("folhaCards").innerHTML = folhaPessoasDoMes(mes).map(({f,d})=>folhaCardHtml(f,d)).join("");
  // valores que já estavam salvos e diferem do cálculo → ficam como "digitados à mão"
  const dias = folhaDiasAtual(), pa = PARAM_FOLHA[ben.ano];
  document.querySelectorAll("#folhaCards .fp-card:not([data-fora='1'])").forEach(card=>{
    if(card.dataset.vinc==="honorario") return;
    const b = folhaBeneficios(card, dias, pa), d = (md||{funcionarios:{}}).funcionarios[card.dataset.nome];
    if(d){
      const aux = card.querySelector(".fp-aux"), tra = card.querySelector(".fp-tra");
      aux.dataset.manual = (b.aux===null || Math.abs(b.aux-d.auxAlim)>0.005) ? "1" : "";
      tra.dataset.manual = (b.tra===null || Math.abs(b.tra-d.transporte)>0.005) ? "1" : "";
    }
    folhaAutoCard(card, false);
  });
  folhaDiasHint(); folhaRecalc();
  $("folhaExcluir").style.display = md ? "" : "none";
  const msg = $("folhaMsg"); msg.style.color = "var(--muted)"; msg.textContent = "";
  $("folhaNovoNome").value = ""; $("folhaNovoVinc").value = "clt";
  $("folhaSalvar").disabled = false; $("folhaSalvar").textContent = "Salvar folha";
  $("folhaModal").style.display = "flex"; $("folhaModal").scrollTop = 0;
}
function fecharFolha(){ $("folhaModal").style.display = "none"; FOLHA_EST = null; }

async function folhaNovaPessoa(btn){
  const msg = $("folhaMsg"); msg.style.color = "var(--saida)"; msg.textContent = "";
  const nome = limpaEspacos($("folhaNovoNome").value), vinculo = $("folhaNovoVinc").value;
  if(!nome){ msg.textContent = "Informe o nome da pessoa."; $("folhaNovoNome").focus(); return; }
  if(nome.length>40){ msg.textContent = "O nome pode ter até 40 letras."; return; }
  if(FUNCS.some(f=>chaveTexto(f.nome).toLowerCase()===chaveTexto(nome).toLowerCase())){ msg.textContent = "Já existe uma pessoa com esse nome."; return; }
  btn.disabled = true;
  try{
    const r = await dbEscrever("POST", "rpc/salvar_funcionario", {p:{nome, vinculo, recebe_alimentacao:vinculo!=="honorario", recebe_transporte:vinculo!=="honorario", ativo:true}}, "return=representation");
    if(!r || !r.id) throw new Error("O banco não confirmou o cadastro.");
    FUNCS.push({ id:r.id, nome:r.nome||nome, vinculo, al:vinculo!=="honorario", tr:vinculo!=="honorario", ativo:true });
    // guarda o que já foi digitado nos cartões e acrescenta o novo
    const f = FUNCS[FUNCS.length-1], lista = $("folhaCards");
    lista.insertAdjacentHTML("beforeend", folhaCardHtml(f, null));
    const card = lista.lastElementChild; folhaAutoCard(card, false); folhaRecalc();
    $("folhaNovoNome").value = "";
    msg.style.color = "var(--muted)"; msg.textContent = "✅ "+f.nome+" cadastrada. Preencha os valores dela abaixo.";
    card.scrollIntoView({block:"center"});
  }catch(e){ msg.textContent = folhaErroTexto(e); }
  finally{ btn.disabled = false; }
}

function folhaLerFormulario(){
  const marca = (el,m)=>{ el.classList.add("erro"); return {erro:m, el}; };
  document.querySelectorAll("#folhaModal .erro").forEach(e=>e.classList.remove("erro"));
  const diasTxt = ($("folhaDias").value||"").trim();
  if(diasTxt && folhaDiasAtual()===null) return marca($("folhaDias"), "Dias trabalhados: informe um número de 0 a 31.");
  const pessoas = [];
  for(const card of document.querySelectorAll("#folhaCards .fp-card:not([data-fora='1'])")){
    const nome = card.dataset.nome, x = folhaLerCard(card);
    const campos = [["fp-sal",x.sal,"valor do salário"],["fp-aux",x.aux,"alimentação"],["fp-tra",x.tra,"transporte"],["fp-13",x.p13,"13º"],["fp-fer",x.fer,"férias"],["fp-aju",x.aju,"ajuda"]];
    for(const [cls,v,rot] of campos){
      const el = card.querySelector("."+cls); if(!el) continue;
      if(isNaN(v) || v<0 || v>=1e9) return marca(el, nome+": "+rot+" inválido(a). Use números como 1.234,50.");
    }
    for(const v of x.vales) if(isNaN(v.valor) || v.valor<=0 || v.valor>=1e9) return marca(v.el, nome+": informe o valor de cada vale (maior que zero).");
    pessoas.push({ funcionario_id:card.dataset.fid, salario:x.sal, aux_alimentacao:x.aux, transporte:x.tra, parte_13:x.p13, ferias:x.fer, ajuda:x.aju,
                   vales:x.vales.map(v=>({data:v.data||"", valor:v.valor})) });
  }
  return { corpo:{ ano:FOLHA_EST.ano, mes:FOLHA_EST.mes, dias_beneficio: diasTxt==="" ? "" : folhaDiasAtual(), pessoas } };
}
async function salvarFolhaPainel(){
  const msg = $("folhaMsg"); msg.style.color = "var(--saida)"; msg.textContent = "";
  const r = folhaLerFormulario();
  if(r.erro){ msg.textContent = r.erro; r.el.focus(); return; }
  const mes = FOLHA_EST.mes;
  // saldo negativo: vales maiores que o total → confirma
  const neg = [...document.querySelectorAll("#folhaCards .fp-card:not([data-fora='1']).fp-neg")].map(c=>c.dataset.nome);
  if(neg.length && !confirm("Os vales de "+neg.join(", ")+" são maiores que o total do mês (saldo negativo).\n\nOK para salvar assim, Cancelar para corrigir.")) return;
  const btn = $("folhaSalvar"); btn.disabled = true; btn.textContent = "Salvando...";
  try{
    // 1) quem mudou "almoço no local" / "cartão de transporte" / "saiu da folha": grava o cadastro
    for(const card of document.querySelectorAll("#folhaCards .fp-card:not([data-fora='1'])")){
      const f = FUNCS.find(x=>x.id===card.dataset.fid), hon = card.dataset.vinc==="honorario";
      const al = hon ? f.al : !card.querySelector(".fp-chk-al").checked, tr = hon ? f.tr : !card.querySelector(".fp-chk-tr").checked, at = !card.querySelector(".fp-chk-at").checked;
      if((al?1:0)!==+card.dataset.al0 || (tr?1:0)!==+card.dataset.tr0 || (at?1:0)!==+card.dataset.at0){
        await dbEscrever("POST", "rpc/salvar_funcionario", {p:{id:f.id, nome:f.nome, vinculo:f.vinculo, recebe_alimentacao:al, recebe_transporte:tr, ativo:at}}, "return=representation");
        f.al = al; f.tr = tr; f.ativo = at; card.dataset.al0 = al?1:0; card.dataset.tr0 = tr?1:0; card.dataset.at0 = at?1:0;
      }
    }
    // 2) a folha do mês
    const res = await dbEscrever("POST", "rpc/salvar_folha_mes", {p:r.corpo}, "return=representation");
    if(!res || res.pessoas===undefined) throw new Error("O banco não confirmou a folha.");
    const antes = FOLHA_EST.existia;
    fecharFolha();
    await recarregarFolha(mes);
    mostrarToast("✅ Folha de "+MESES_NOME[mes-1]+(antes?" alterada":" lançada")+" — "+res.pessoas+" pessoa(s).", false, 5000);
  }catch(e){
    btn.disabled = false; btn.textContent = "Salvar folha";
    msg.style.color = "var(--saida)"; msg.textContent = folhaErroTexto(e);
  }
}
async function excluirFolhaPainel(btnEl){
  if(!FOLHA_EST) return;
  const mes = FOLHA_EST.mes;
  if(!confirm("Excluir a folha inteira de "+MESES_NOME[mes-1]+"/"+FOLHA_EST.ano+"? Ela sai dos totais do painel. (Fica registrada no histórico.)")) return;
  btnEl.disabled = true; btnEl.textContent = "Excluindo...";
  try{
    await dbEscrever("POST", "rpc/excluir_folha_mes", {p_ano:FOLHA_EST.ano, p_mes:mes}, "return=representation");
    fecharFolha();
    await recarregarFolha(mes);
    mostrarToast("🗑 Folha de "+MESES_NOME[mes-1]+" excluída.", false, 4000);
  }catch(e){
    btnEl.disabled = false; btnEl.textContent = "Excluir folha do mês";
    const msg = $("folhaMsg"); msg.style.color = "var(--saida)"; msg.textContent = folhaErroTexto(e);
  }
}
// Recarrega a folha do ano e mostra o mês pedido
async function recarregarFolha(mesParaMostrar){
  const a = "ano=eq."+ANO;
  const [folha, funcs, vales, resumo] = await Promise.all([
    dbGetTudo("folha_mensal?select=funcionario_id,mes,salario,aux_alimentacao,transporte,total,vales,saldo,parte_13,ferias,ajuda&"+a+"&order=mes,funcionario_id"),
    buscarFuncionarios(),
    dbGetTudo("vales?select=funcionario_id,mes,data,valor&"+a+"&order=mes,data,id"),
    dbGetTudo("folha_resumo?select=mes,total_geral_planilha&"+a+"&order=mes"),
    buscarParamsDias(),
  ]);
  FUNCS = montarFuncs(funcs);
  DF = montarDF(folha, funcs, vales, resumo);
  DD = completarMeses(DD);
  const sel = $("mesSelect"); sel.innerHTML = "";
  Object.keys(DD).forEach(m=>{ const o=document.createElement("option"); o.value=m; o.textContent=m.replace("Despesas ",""); sel.appendChild(o); });
  if(mesParaMostrar){ const k = "Despesas "+MESES_NOME[mesParaMostrar-1]; if(DD[k]) MES = k; }
  if(!DD[MES]) MES = Object.keys(DD).pop()||"";
  sel.value = MES;
  if(ABA==="folha") render();
}

// ── Valores por dia do ano ──
function abrirParamFolha(ano){
  if(!SOU_ADMIN()) return;
  const pa = PARAM_FOLHA[ano];
  $("fpmAno").value = ano;
  $("fpmTitulo").textContent = "Valores por dia de "+ano;
  $("fpmAl").value = pa ? numBR(pa.al) : ""; $("fpmTr").value = pa ? numBR(pa.tr) : "";
  ["fpmAl","fpmTr"].forEach(id=>$(id).classList.remove("erro"));
  const msg = $("fpmMsg"); msg.style.color = "var(--muted)"; msg.textContent = pa ? "" : "Ainda não há valores para "+ano+".";
  $("fpmSalvar").disabled = false; $("fpmSalvar").textContent = "Salvar valores";
  $("folhaParamModal").style.display = "flex";
  setTimeout(()=>$("fpmAl").focus(), 30);
}
function fecharParamFolha(){ $("folhaParamModal").style.display = "none"; }
async function salvarParamFolha(){
  const msg = $("fpmMsg"); msg.style.color = "var(--saida)"; msg.textContent = "";
  ["fpmAl","fpmTr"].forEach(id=>$(id).classList.remove("erro"));
  const ano = +$("fpmAno").value, al = parseValorBR($("fpmAl").value), tr = parseValorBR($("fpmTr").value);
  if(isNaN(al) || al<0 || al>=1e6){ $("fpmAl").classList.add("erro"); msg.textContent = "Informe o valor por dia da alimentação (ex.: 32,00)."; return; }
  if(isNaN(tr) || tr<0 || tr>=1e6){ $("fpmTr").classList.add("erro"); msg.textContent = "Informe o valor por dia do transporte (ex.: 14,70)."; return; }
  const btn = $("fpmSalvar"); btn.disabled = true; btn.textContent = "Salvando...";
  try{
    await dbEscrever("POST", "rpc/salvar_parametros_folha", {p:{ano, valor_dia_alimentacao:al, valor_dia_transporte:tr}}, "return=representation");
    PARAM_FOLHA[ano] = { al, tr };
    fecharParamFolha();
    if(FOLHA_EST){ folhaAutoTudo(); }   // folha aberta: recalcula os benefícios com o valor novo
    mostrarToast("✅ Valores de "+ano+" salvos: alimentação "+fBRL(al)+" e transporte "+fBRL(tr)+" por dia.", false, 5000);
  }catch(e){
    btn.disabled = false; btn.textContent = "Salvar valores";
    msg.textContent = folhaErroTexto(e);
  }
}
document.addEventListener("keydown", e=>{
  if(e.key!=="Escape") return;
  if($("equipeModal") && $("equipeModal").style.display==="flex") fecharEquipeModal();
  else if($("anoAbrirModal") && $("anoAbrirModal").style.display==="flex") fecharAnoNovo();
  else if($("folhaParamModal") && $("folhaParamModal").style.display==="flex") fecharParamFolha();
  else if($("folhaModal") && $("folhaModal").style.display==="flex") fecharFolha();
});

// Tabela "Pagamentos do mês": cada tipo de pagamento em sua coluna, sem misturar; a soma é só conferência
function tabelaPagamentos(funcs, mesNome){
  const nomes = Object.keys(funcs);
  const tot = k => r2(nomes.reduce((s,n)=>s+(funcs[n][k]||0),0));
  const cols = [["saldo","Salário a pagar",true],["ferias",icoT("sol",13)+"Férias",tot("ferias")>0],["parte13",icoT("calendario",13)+"13º",tot("parte13")>0],["ajuda",icoT("mais",13)+"Ajuda",tot("ajuda")>0]].filter(c=>c[2]);
  const soma = f => r2((f.saldo||0)+(f.ferias||0)+(f.parte13||0)+(f.ajuda||0));
  const sec = div("fade-in pag-sep");
  sec.innerHTML = `<div class="section-hdr"><div><p class="section-title">Pagamentos de ${mesNome} — cada um é pago separado</p>
    <p class="section-sub">Cada coluna é um pagamento diferente. A coluna <b>Soma</b> serve só para conferência.</p></div></div>
    <div class="table-card"><table><thead><tr><th>Pessoa</th>${cols.map(c=>`<th class="td-right">${c[1]}</th>`).join("")}<th class="td-right pag-soma">Soma</th></tr></thead>
    <tbody>${nomes.map(n=>{ const f=funcs[n]; return `<tr data-nome="${escHtml(n)}"><td>${escHtml(n)}<span class="pag-vinc">${rotuloVinculo(n)}</span></td>${cols.map(c=>`<td class="td-right">${(f[c[0]]||0)?fBRL(f[c[0]]):"—"}</td>`).join("")}<td class="td-right pag-soma"><b>${fBRL(soma(f))}</b></td></tr>`; }).join("")}</tbody>
    <tfoot><tr class="pag-tot"><td>Total de cada pagamento</td>${cols.map(c=>`<td class="td-right"><b>${fBRL(tot(c[0]))}</b></td>`).join("")}<td class="td-right pag-soma"><b>${fBRL(r2(nomes.reduce((s,n)=>s+soma(funcs[n]),0)))}</b></td></tr></tfoot></table></div>`;
  return sec;
}

// ── VISÃO GERAL DO MÊS ──
function renderFolhaVisao(el, mesNome, mesDados){
  if(!mesDados || !mesDados.funcionarios || Object.keys(mesDados.funcionarios).length===0){
    const errDiv = document.createElement("div");
    errDiv.className = "error-state";
    errDiv.innerHTML = "<p class=\"error-title\">Dados nao disponiveis para " + mesNome + "</p>";
    el.appendChild(errDiv);
    return;
  }
  const funcs = mesDados.funcionarios || {};
  const totalGeral = Object.values(funcs).reduce((s,f)=>s+(f.total||0),0);
  const totalVales = Object.values(funcs).reduce((s,f)=>s+(f.vales||0),0);
  const totalSaldo = Object.values(funcs).reduce((s,f)=>s+(f.saldo||0),0);
  const totalHonor = Object.values(funcs).filter(f=>f.vinculo==="honorario").reduce((s,f)=>s+(f.total||0),0);
  const totalSal   = Object.values(funcs).filter(f=>f.vinculo!=="honorario").reduce((s,f)=>s+(f.salario||0),0);
  const totalBenef = Object.values(funcs).reduce((s,f)=>s+(f.auxAlim||0)+(f.transporte||0),0);

  // KPIs
  const kpis=div("kpi-grid fade-in");
  const totalFerias  = Object.values(funcs).reduce((s,f)=>s+(f.ferias||0),0);
  const totalP13     = Object.values(funcs).reduce((s,f)=>s+(f.parte13||0),0);
  const totalExtra   = Object.values(funcs).reduce((s,f)=>s+(f.ajuda||0),0);
  const totalReal    = totalSaldo + totalFerias + totalP13 + totalExtra;

  // ── BANNER CUSTO TOTAL REAL ──
  const banner = document.createElement("div");
  banner.className = "fade-in";
  banner.style.cssText = "background:linear-gradient(135deg,#0f172a,#1e293b);border-radius:14px;padding:20px 24px;margin-bottom:20px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:20px;box-shadow:0 8px 24px rgba(0,0,0,.18);";
  banner.innerHTML = `
    <div>
      <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.12em;color:rgba(255,255,255,.5);margin-bottom:6px">${icoT("raio",12)}CUSTO TOTAL REAL — ${mesNome} / ${ANO}</p>
      <p style="font-size:13px;color:rgba(255,255,255,.65);margin-bottom:4px">Inclui todos os componentes pendentes de pagamento</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">
        <span style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:5px 12px;font-size:12px;color:rgba(255,255,255,.75)">${icoT("certo",13)}Saldo: <b style="color:#4ade80">${fBRL(totalSaldo)}</b></span>
        ${totalFerias>0?`<span style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:5px 12px;font-size:12px;color:rgba(255,255,255,.75)">${icoT("sol",13)}Férias: <b style="color:#fbbf24">${fBRL(totalFerias)}</b></span>`:""}
        ${totalP13>0?`<span style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:5px 12px;font-size:12px;color:rgba(255,255,255,.75)">${icoT("calendario",13)}13°: <b style="color:#fb923c">${fBRL(totalP13)}</b></span>`:""}
        ${totalExtra>0?`<span style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:5px 12px;font-size:12px;color:rgba(255,255,255,.75)">${icoT("mais",13)}Extra: <b style="color:#a78bfa">${fBRL(totalExtra)}</b></span>`:""}
        <span style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:5px 12px;font-size:12px;color:rgba(255,255,255,.75)">${icoT("lista",13)}Vales: <b style="color:#f87171">- ${fBRL(totalVales)}</b></span>
      </div>
    </div>
    <div style="text-align:right;flex-shrink:0">
      <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:rgba(255,255,255,.45);margin-bottom:4px">TOTAL A PAGAR</p>
      <p style="font-size:32px;font-weight:900;color:#ffffff;line-height:1;letter-spacing:-1px">${fBRL(totalReal)}</p>
      ${(totalFerias>0||totalP13>0||totalExtra>0)?`<p style="font-size:11px;color:rgba(255,255,255,.4);margin-top:4px">Saldo + Férias + 13° + Extra</p>`:`<p style="font-size:11px;color:rgba(255,255,255,.4);margin-top:4px">Apenas saldo deste mês</p>`}
    </div>`;
  el.appendChild(banner);
  el.appendChild(tabelaPagamentos(funcs, mesNome));   // cada pagamento em sua coluna (sem somar), com a soma só para conferir

  [
    {label:"Total Folha",       val:totalGeral,   icon:"equipe", cls:"kpi-saida",  sub:mesNome+" · "+ANO},
    {label:"Salários Líquidos", val:totalSal,     icon:"carteira", cls:"kpi-accent", sub:"valor do contador (sem honorários)"},
    {label:"Total Benefícios",  val:totalBenef,   icon:"presente", cls:"kpi-accent", sub:"Alim. + Transp."},
    ...(totalHonor>0 ? [{label:"Honorários", val:totalHonor, icon:"balanca", cls:"kpi-accent", sub:"valor único, sem benefícios"}] : []),
    {label:"Saldo a Pagar",     val:totalSaldo,   icon:"certo", cls:"kpi-entrada",sub:"após descontar vales"},
    {label:"Férias Pendentes",  val:totalFerias,  icon:"sol", cls:"kpi-gold",   sub:"a quitar"},
    {label:"Parte do 13°",      val:totalP13,     icon:"calendario", cls:"kpi-gold",   sub:"provisionado"},
    {label:"Extra / Ajuda",     val:totalExtra,   icon:"mais", cls:"kpi-accent", sub:"lançamentos extras"},
    {label:"Vales Descontados", val:totalVales,   icon:"lista", cls:"kpi-gold",   sub:"já descontados"},
  ].forEach(k=>{
    const c=div("kpi-card "+k.cls);
    c.innerHTML=`<div class="kpi-header"><div><p class="kpi-label">${escHtml(k.label)}</p><p class="kpi-value">${k.isMoney===false?escHtml(k.val):fBRL(k.val)}</p></div><div class="kpi-icon" style="background:var(--bg)">${ico(k.icon,18)}</div></div><p class="kpi-footer">${escHtml(k.sub)}</p>`;
    kpis.appendChild(c);
  });
  el.appendChild(kpis);

  // Gráficos: pizza distribuição + barras por funcionário
  const g=div("chart-grid-2 fade-in");

  const cPiz=div("chart-card");
  cPiz.innerHTML=`<div class="chart-card-hdr"><p class="chart-card-title">Distribuição por Funcionário</p><p class="chart-card-sub">${mesNome} · Total do Mês</p></div>
    <div class="chart-wrap" style="height:240px"><canvas id="cFuncPizza"></canvas>
    <div class="chart-center-label"><p class="ccl-val">${fK(totalGeral)}</p><p class="ccl-sub">total</p></div></div>
    <div class="legend" id="legFuncPizza"></div>`;

  const cBar=div("chart-card");
  cBar.innerHTML=`<div class="chart-card-hdr"><p class="chart-card-title">Salário × Vales × Saldo</p><p class="chart-card-sub">${mesNome} · por funcionário</p></div>
    <div style="height:280px"><canvas id="cFuncBar"></canvas></div>`;

  g.appendChild(cPiz); g.appendChild(cBar);
  el.appendChild(g);

  // Cards por pessoa, em blocos: funcionários da igreja, no CPF do Pastor e honorários
  const cardPessoa = (nome,f)=>{
    const cor = FUNC_CORES[nome] || {bg:"#334155",light:"#f8fafc",ft:"#334155"};
    const ini = nome.charAt(0).toUpperCase();
    const c=div("func-card");
    c.innerHTML=`
      <div class="func-card-hdr">
        <div class="func-avatar" style="background:${cor.bg}">${escHtml(ini)}</div>
        <div>
          <p class="func-nome">${escHtml(nome)}</p>
          <p class="func-tipo">${rotuloVinculo(nome)}</p>
        </div>
        <div class="func-total-hdr">
          <p class="func-total-val" style="color:${cor.ft}">${fBRL(f.total||0)}</p>
          <p class="func-total-label">total do mês</p>
        </div>
      </div>
      <div class="func-card-body">
        ${f.vinculo==="honorario" ? `<div class="func-row"><span class="func-row-label">Honorário</span><span class="func-row-val">${fBRL(f.total||f.salario||0)}</span></div>` : `
        <div class="func-row"><span class="func-row-label">Salário líquido</span><span class="func-row-val">${fBRL(f.salario||0)}</span></div>
        <div class="func-row"><span class="func-row-label">Aux. Alimentação</span><span class="func-row-val">${fBRL(f.auxAlim||0)}</span></div>
        <div class="func-row"><span class="func-row-label">Transporte</span><span class="func-row-val">${fBRL(f.transporte||0)}</span></div>`}
        ${f.parte13>0?`<div class="func-row"><span class="func-row-label">Parte 13°</span><span class="func-row-val">${fBRL(f.parte13)}</span></div>`:""}
        ${f.ferias>0?`<div class="func-row"><span class="func-row-label">Férias</span><span class="func-row-val">${fBRL(f.ferias)}</span></div>`:""}
        ${f.ajuda>0?`<div class="func-row"><span class="func-row-label">Ajuda</span><span class="func-row-val">${fBRL(f.ajuda)}</span></div>`:""}
        ${(f.vinculo!=="honorario" || (f.vales||0)>0) ? `<div class="func-row"><span class="func-row-label">Vales</span><span class="func-row-val func-row-vale">- ${fBRL(f.vales||0)}</span></div>` : ""}
        <div class="func-row"><span class="func-row-label" style="font-weight:700">${f.vinculo==="honorario"?"A pagar":"Saldo a Pagar"}</span><span class="func-row-val func-row-saldo" style="font-size:14px">${fBRL(f.saldo||0)}</span></div>
        ${((f.ferias||0)+(f.parte13||0)+(f.ajuda||0))>0?`
        <div class="card-sep" style="background:#fefce8;margin:8px -18px -14px;padding:10px 18px;border-top:1.5px dashed #fcd34d;border-radius:0 0 12px 12px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#92400e">${icoT("carteira",13)}Pagar separado</p>
          <div class="sep-l"><span>${f.vinculo==="honorario"?"Honorário":"Salário a pagar"}</span><b>${fBRL(f.saldo||0)}</b></div>
          ${f.ferias>0?`<div class="sep-l"><span>${icoT("sol",13)}Férias</span><b>${fBRL(f.ferias)}</b></div>`:""}
          ${f.parte13>0?`<div class="sep-l"><span>${icoT("calendario",13)}13°</span><b>${fBRL(f.parte13)}</b></div>`:""}
          ${f.ajuda>0?`<div class="sep-l"><span>${icoT("mais",14)}Ajuda</span><b>${fBRL(f.ajuda)}</b></div>`:""}
          <div class="sep-l sep-soma"><span>Soma de tudo (conferência)</span><b>${fBRL((f.saldo||0)+(f.ferias||0)+(f.parte13||0)+(f.ajuda||0))}</b></div>
        </div>`:""}
        ${(f.valesHist||[]).length>0?`<div class="func-vales-badge">${icoT("lista",13)}${(f.valesHist||[]).length} vale(s) no mês</div>`:""}
      </div>`;
    return c;
  };
  const blocos=div("fade-in");
  VINCULOS.forEach(v=>{
    const lista = Object.entries(funcs).filter(([n])=>vinculoDe(n)===v.id);
    if(!lista.length) return;
    const sub = lista.reduce((a,[,f])=>({total:a.total+(f.total||0), vales:a.vales+(f.vales||0), saldo:a.saldo+(f.saldo||0)}),{total:0,vales:0,saldo:0});
    const sec=div("pessoal-bloco");
    sec.dataset.vinculo=v.id;
    sec.innerHTML=`<div class="section-hdr pessoal-bloco-hdr"><div><p class="section-title">${v.titulo}</p><p class="section-sub">${v.nota}</p></div>
      <div class="pessoal-bloco-tot">
        <span><i>Total do mês</i><b>${fBRL(sub.total)}</b></span>
        ${v.id!=="honorario"?`<span><i>Vales</i><b>- ${fBRL(sub.vales)}</b></span>`:""}
        <span><i>A pagar</i><b class="pg">${fBRL(sub.saldo)}</b></span>
      </div></div>`;
    const grid=div("func-grid");
    lista.forEach(([nome,f])=>grid.appendChild(cardPessoa(nome,f)));
    sec.appendChild(grid);
    blocos.appendChild(sec);
  });
  el.appendChild(blocos);

  setTimeout(()=>{
    // Pizza
    const funcNames=Object.keys(funcs);
    const funcTotais=funcNames.map(n=>funcs[n].total||0);
    const funcCores=funcNames.map(n=>(FUNC_CORES[n]||{bg:"#334155"}).bg);
    charts.fPiz=buildPizza("cFuncPizza",funcNames,funcTotais,funcCores,"ccFuncPiz",totalGeral,null);
    buildLegend("legFuncPizza",funcNames.map((n,i)=>({l:n,v:funcTotais[i],c:funcCores[i]})),totalGeral);

    // Barras agrupadas
    const canvas=document.getElementById("cFuncBar"); if(!canvas) return;
    charts.fBar=novoChart(canvas,{
      type:"bar",
      data:{
        labels:funcNames,
        datasets:[
          {label:"Salário",   data:funcNames.map(n=>funcs[n].salario||0), backgroundColor:"rgba(67,56,202,.82)",  borderRadius:4},
          {label:"Vales",     data:funcNames.map(n=>funcs[n].vales||0),   backgroundColor:"rgba(163,98,10,.82)",  borderRadius:4},
          {label:"Saldo",     data:funcNames.map(n=>funcs[n].saldo||0),   backgroundColor:"rgba(22,128,61,.82)",  borderRadius:4},
        ]
      },
      options:{
        responsive:true, maintainAspectRatio:false,
        animation:{duration:800,easing:"easeOutQuart"},
        plugins:{legend:{position:"top",labels:{font:{size:11,weight:"600"},usePointStyle:true,pointStyleWidth:10,padding:16}},
          tooltip:{backgroundColor:"#1e293b",titleColor:"#f8fafc",bodyColor:"#cbd5e1",padding:10,
            callbacks:{label:ctx=>` ${ctx.dataset.label}: ${fBRL(ctx.raw)}`}}},
        scales:{
          x:{grid:{display:false},ticks:{font:{size:11},color:"#94a3b8"}},
          y:{grid:{color:"rgba(0,0,0,.04)"},ticks:{font:{size:11},color:"#94a3b8",callback:v=>fK(v)},beginAtZero:true}
        }
      }
    });
  },120);
}

// ── COMPARATIVO ENTRE FUNCIONÁRIOS ──
function renderFolhaComparativo(el, mesNome){
  const mesDados = DF[mesNome] || null;
  if(!mesDados || !mesDados.funcionarios){
    el.innerHTML+=`<div class="error-state"><p class="error-title">Sem dados para ${mesNome}</p></div>`; return;
  }
  const funcs=mesDados.funcionarios;
  const funcNames=Object.keys(funcs);

  const sec=div("fade-in");
  sec.innerHTML="<div class=\"section-hdr\"><div><p class=\"section-title\">Comparativo entre Funcionarios</p><p class=\"section-sub\">Composicao do custo total por pessoa</p></div></div>";

  // Gráfico de barras empilhadas
  const card=div("chart-card");
  card.innerHTML=`<div class="chart-card-hdr"><p class="chart-card-title">Composição por Funcionário</p><p class="chart-card-sub">Salário + Aux.Alim. + Transporte + Extras</p></div><div style="height:320px"><canvas id="cFuncStack"></canvas></div>`;
  sec.appendChild(card);

  // Tabela comparativa
  const tbl=div("table-card");
  tbl.innerHTML=`<table><thead><tr>
    <th>Funcionário</th><th>Vínculo</th><th class="td-right">Salário</th>
    <th class="td-right">Benefícios</th><th class="td-right">Extras</th>
    <th class="td-right">Total</th><th class="td-right">Vales</th><th class="td-right">Saldo</th>
  </tr></thead><tbody id="tblFuncComp"></tbody></table>`;
  sec.appendChild(tbl);
  el.appendChild(sec);

  const tb=tbl.querySelector("#tblFuncComp");
  let totSal=0,totBen=0,totExt=0,totTot=0,totVal=0,totSal2=0;
  const gruposUsados = VINCULOS.filter(v=>funcNames.some(n=>vinculoDe(n)===v.id));
  gruposUsados.forEach(v=>{
    let sSal=0,sBen=0,sExt=0,sTot=0,sVal=0,sSld=0;
    funcNames.filter(n=>vinculoDe(n)===v.id).forEach(nome=>{
    const f=funcs[nome]; const cor=(FUNC_CORES[nome]||{ft:"#334155"}).ft;
    const benef=(f.auxAlim||0)+(f.transporte||0);
    const extras=(f.parte13||0)+(f.ferias||0)+(f.ajuda||0);
    sSal+=f.salario||0; totSal+=f.salario||0; sBen+=benef; totBen+=benef; sExt+=extras; totExt+=extras;
    sTot+=f.total||0; sVal+=f.vales||0; sSld+=f.saldo||0; totTot+=f.total||0; totVal+=f.vales||0; totSal2+=f.saldo||0;
    const tr=document.createElement("tr");
    tr.innerHTML=`<td><div style="display:flex;align-items:center;gap:8px">
      <div style="width:10px;height:10px;border-radius:50%;background:${(FUNC_CORES[nome]||{bg:"#334155"}).bg};flex-shrink:0"></div>
      <span class="td-bold">${escHtml(nome)}</span></div></td>
      <td style="font-size:11px;color:var(--muted)">${rotuloVinculo(nome)}</td>
      <td class="td-right">${fBRL(f.salario||0)}</td>
      <td class="td-right">${fBRL(benef)}</td>
      <td class="td-right">${fBRL(extras)}</td>
      <td class="td-right td-bold" style="color:${cor}">${fBRL(f.total||0)}</td>
      <td class="td-right" style="color:#92400e;font-weight:700">${fBRL(f.vales||0)}</td>
      <td class="td-right td-green">${fBRL(f.saldo||0)}</td>`;
    tb.appendChild(tr);
    });
    if(gruposUsados.length>1){
      const trS=document.createElement("tr");
      trS.className="comp-subtotal"; trS.dataset.vinculo=v.id; trS.style.background="var(--bg)";
      trS.innerHTML=`<td class="td-bold" colspan="2" style="font-size:12px">Subtotal — ${v.titulo}</td>
        <td class="td-right">${fBRL(sSal)}</td><td class="td-right">${fBRL(sBen)}</td><td class="td-right">${fBRL(sExt)}</td>
        <td class="td-right td-bold">${fBRL(sTot)}</td><td class="td-right" style="color:#92400e">${fBRL(sVal)}</td><td class="td-right td-green">${fBRL(sSld)}</td>`;
      tb.appendChild(trS);
    }
  });
  const trTot=document.createElement("tr");
  trTot.style.background="var(--bg)";
  trTot.innerHTML=`<td class="td-bold" colspan="2">TOTAL</td>
    <td class="td-right td-bold">${fBRL(totSal)}</td>
    <td class="td-right td-bold">${fBRL(totBen)}</td>
    <td class="td-right td-bold">${fBRL(totExt)}</td>
    <td class="td-right td-bold" style="color:var(--saida)">${fBRL(totTot)}</td>
    <td class="td-right" style="color:#92400e;font-weight:700">${fBRL(totVal)}</td>
    <td class="td-right td-green">${fBRL(totSal2)}</td>`;
  tb.appendChild(trTot);

  setTimeout(()=>{
    const canvas=document.getElementById("cFuncStack"); if(!canvas) return;
    const cores=funcNames.map(n=>(FUNC_CORES[n]||{bg:"#334155"}).bg);
    charts.fStack=novoChart(canvas,{
      type:"bar",
      data:{
        labels:funcNames,
        datasets:[
          {label:"Salário",    data:funcNames.map(n=>funcs[n].salario||0),  backgroundColor:"rgba(67,56,202,.85)",  borderRadius:0},
          {label:"Aux. Alim.", data:funcNames.map(n=>funcs[n].auxAlim||0),  backgroundColor:"rgba(22,128,61,.85)",  borderRadius:0},
          {label:"Transporte", data:funcNames.map(n=>funcs[n].transporte||0),backgroundColor:"rgba(14,116,144,.85)", borderRadius:0},
          {label:"Extras",     data:funcNames.map(n=>(funcs[n].parte13||0)+(funcs[n].ferias||0)+(funcs[n].ajuda||0)),backgroundColor:"rgba(163,98,10,.85)",borderRadius:4},
        ]
      },
      options:{
        responsive:true,maintainAspectRatio:false,
        plugins:{
          legend:{position:"top",labels:{font:{size:11,weight:"600"},usePointStyle:true,pointStyleWidth:10,padding:16}},
          tooltip:{backgroundColor:"#1e293b",titleColor:"#f8fafc",bodyColor:"#cbd5e1",padding:10,
            callbacks:{label:ctx=>` ${ctx.dataset.label}: ${fBRL(ctx.raw)}`}}
        },
        scales:{
          x:{stacked:true,grid:{display:false},ticks:{font:{size:11},color:"#94a3b8"}},
          y:{stacked:true,grid:{color:"rgba(0,0,0,.04)"},ticks:{font:{size:11},color:"#94a3b8",callback:v=>fK(v)},beginAtZero:true}
        },
        animation:{duration:800,easing:"easeOutQuart"}
      }
    });
  },120);
}

// ── EVOLUÇÃO ANUAL ──
function renderFolhaEvolucao(el){
  const MESES_ORDER=["JANEIRO","FEVEREIRO","MARÇO","ABRIL","MAIO","JUNHO","JULHO","AGOSTO","SETEMBRO","OUTUBRO","NOVEMBRO","DEZEMBRO"];
  const mesesComDados=MESES_ORDER.filter(m=>DF[m] && Object.keys(DF[m].funcionarios||{}).length>0);

  if(mesesComDados.length===0){
    el.innerHTML+=`<div class="error-state"><p class="error-title">Sem dados anuais disponíveis</p></div>`; return;
  }

  const funcTodos=new Set();
  mesesComDados.forEach(m=>Object.keys(DF[m].funcionarios||{}).forEach(f=>funcTodos.add(f)));
  const funcList=[...funcTodos];

  const sec=div("fade-in");
  sec.innerHTML="<div class=\"section-hdr\"><div><p class=\"section-title\">Evolução Anual da Folha</p><p class=\"section-sub\">Custo total por mês ao longo de "+ANO+"</p></div></div>";

  // Gráfico de linhas evolução total
  const card1=div("chart-card");
  card1.innerHTML=`<div class="chart-card-hdr"><p class="chart-card-title">Total da Folha por Mês</p><p class="chart-card-sub">Evolução mensal · ${ANO}</p></div><div style="height:280px"><canvas id="cFolhaLinha"></canvas></div>`;
  sec.appendChild(card1);

  // Gráfico de linhas por funcionário
  const card2=div("chart-card");
  card2.style.marginTop="16px";
  card2.innerHTML=`<div class="chart-card-hdr"><p class="chart-card-title">Evolução por Funcionário</p><p class="chart-card-sub">Total mensal de cada pessoa</p></div><div style="height:300px"><canvas id="cFuncLinha"></canvas></div>`;
  sec.appendChild(card2);

  // Tabela resumo anual
  const sec2=div("fade-in");
  sec2.innerHTML="<div class=\"section-hdr\"><div><p class=\"section-title\">Resumo Anual por Funcionario</p></div></div>";
  const tbl=div("table-card");
  let thMeses=mesesComDados.map(m=>`<th class="td-right">${m.slice(0,3)}</th>`).join("");
  tbl.innerHTML=`<table><thead><tr><th>Funcionário</th>${thMeses}<th class="td-right">TOTAL ANUAL</th></tr></thead><tbody id="tblFuncAnual"></tbody></table>`;
  sec2.appendChild(tbl);

  el.appendChild(sec);
  el.appendChild(sec2);

  const tb=tbl.querySelector("#tblFuncAnual");
  funcList.forEach(nome=>{
    const cor=(FUNC_CORES[nome]||{bg:"#334155",ft:"#334155"});
    let totalAnual=0;
    const tr=document.createElement("tr");
    let tds=mesesComDados.map(m=>{
      const v=(DF[m]?.funcionarios?.[nome]?.total)||0;
      totalAnual+=v;
      return `<td class="td-right" style="font-size:12px">${v>0?fBRL(v):"—"}</td>`;
    }).join("");
    tr.innerHTML=`<td><div style="display:flex;align-items:center;gap:8px">
      <div style="width:10px;height:10px;border-radius:50%;background:${cor.bg};flex-shrink:0"></div>
      <span class="td-bold">${escHtml(nome)}</span></div></td>${tds}
      <td class="td-right td-bold" style="color:${cor.ft}">${fBRL(totalAnual)}</td>`;
    tb.appendChild(tr);
  });
  // Linha total
  const trTot=document.createElement("tr"); trTot.style.background="var(--bg)";
  let totAnualGeral=0;
  let tdsTot=mesesComDados.map(m=>{
    const v=Object.values(DF[m]?.funcionarios||{}).reduce((s,f)=>s+(f.total||0),0);
    totAnualGeral+=v;
    return `<td class="td-right td-bold" style="color:var(--saida)">${fBRL(v)}</td>`;
  }).join("");
  trTot.innerHTML=`<td class="td-bold">TOTAL</td>${tdsTot}<td class="td-right td-bold" style="color:var(--saida)">${fBRL(totAnualGeral)}</td>`;
  tb.appendChild(trTot);

  setTimeout(()=>{
    // Linha total geral
    const c1=document.getElementById("cFolhaLinha"); if(!c1) return;
    charts.fLinha=novoChart(c1,{
      type:"line",
      data:{
        labels:mesesComDados.map(m=>m.slice(0,3)),
        datasets:[{
          label:"Total Folha",
          data:mesesComDados.map(m=>Object.values(DF[m]?.funcionarios||{}).reduce((s,f)=>s+(f.total||0),0)),
          borderColor:"#4338ca", backgroundColor:"rgba(67,56,202,.07)",
          borderWidth:2.25, pointBackgroundColor:"#4338ca",
          pointRadius:4, pointHoverRadius:6, tension:.35, fill:true,
        },{
          label:"Saldo a Pagar",
          data:mesesComDados.map(m=>Object.values(DF[m]?.funcionarios||{}).reduce((s,f)=>s+(f.saldo||0),0)),
          borderColor:"#16803d", backgroundColor:"rgba(22,128,61,.05)",
          borderWidth:1.75, pointBackgroundColor:"#16803d",
          pointRadius:3.5, pointHoverRadius:5.5, tension:.35, fill:false, borderDash:[5,4],
        }]
      },
      options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:"index",intersect:false},
        plugins:{legend:{position:"top",labels:{font:{size:11,weight:"600"},usePointStyle:true,pointStyleWidth:10,padding:16}},
          tooltip:{backgroundColor:"#1e293b",titleColor:"#f8fafc",bodyColor:"#cbd5e1",padding:10,
            callbacks:{label:ctx=>` ${ctx.dataset.label}: ${fBRL(ctx.raw)}`}}},
        scales:{
          x:{grid:{display:false},ticks:{font:{size:11},color:"#94a3b8"}},
          y:{grid:{color:"rgba(0,0,0,.04)"},ticks:{font:{size:11},color:"#94a3b8",callback:v=>fK(v)},beginAtZero:true}
        },
        animation:{duration:900,easing:"easeOutQuart"}
      }
    });

    // Linhas por funcionário
    const c2=document.getElementById("cFuncLinha"); if(!c2) return;
    charts.fLinha2=novoChart(c2,{
      type:"line",
      data:{
        labels:mesesComDados.map(m=>m.slice(0,3)),
        datasets:funcList.map(nome=>({
          label:nome,
          data:mesesComDados.map(m=>(DF[m]?.funcionarios?.[nome]?.total)||0),
          borderColor:(FUNC_CORES[nome]||{bg:"#334155"}).bg,
          backgroundColor:"transparent",
          borderWidth:2, pointRadius:4, pointHoverRadius:6,
          tension:.3,
        }))
      },
      options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:"index",intersect:false},
        plugins:{legend:{position:"top",labels:{font:{size:10,weight:"600"},usePointStyle:true,pointStyleWidth:8,padding:12}},
          tooltip:{backgroundColor:"#1e293b",titleColor:"#f8fafc",bodyColor:"#cbd5e1",padding:10,
            callbacks:{label:ctx=>` ${ctx.dataset.label}: ${fBRL(ctx.raw)}`}}},
        scales:{
          x:{grid:{display:false},ticks:{font:{size:11},color:"#94a3b8"}},
          y:{grid:{color:"rgba(0,0,0,.04)"},ticks:{font:{size:11},color:"#94a3b8",callback:v=>fK(v)},beginAtZero:true}
        },
        animation:{duration:900,easing:"easeOutQuart"}
      }
    });
  },120);
}

