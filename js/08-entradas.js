// ─── ENTRADAS ───
// ── Lançar / editar / remover uma SEMANA de entradas (só administrador; o banco confere de novo) ──
const CULTOS_PADRAO = ["Matinal Quarta","Matinal Sexta","Culto dos Homens","Culto Feminino","Culto Melhor Idade","1º Culto Domingo","2º Culto Domingo","3º Culto Domingo","Matinal Segunda"];
const TIPOS_CULTO = ["dizimo","oferta","campanha"];
function entradaSemanaDe(mes, n){
  const m = DE["Entradas "+MESES_NOME[mes-1]];
  return m && m.semanas ? (m.semanas["Semana "+n]||null) : null;
}
function entradaLinhaCulto(nome, vals, outro){
  const tr = document.createElement("tr"); tr.className = outro ? "ent-outro" : "ent-padrao"; if(!outro) tr.dataset.culto = nome;
  const rot = outro ? `<input class="ent-nome" maxlength="60" placeholder="Nome do culto (ex.: Congresso)" aria-label="Nome do outro culto" value="${escHtml(nome)}" oninput="entradaTotais()">` : escHtml(nome);
  tr.innerHTML = `<td>${rot}</td>`
    + TIPOS_CULTO.map(tp=>`<td><input class="ent-in" data-tipo="${tp}" inputmode="decimal" autocomplete="off" aria-label="${escHtml(nome||"Outro culto")} — ${tp}" value="${vals&&vals[tp]?String(Number(vals[tp]).toFixed(2)).replace(".",","):""}" oninput="entradaTotais()"></td>`).join("")
    + `<td class="ent-tot">R$ 0,00</td>`;
  return tr;
}
function entradaAddOutro(nome, vals){
  const tr = entradaLinhaCulto(nome||"", vals, true); $("entCultos").appendChild(tr);
  if(!nome) tr.querySelector(".ent-nome").focus();
  entradaTotais();
}
function abrirEntradaSemana(mes, semana){
  if(!PODE_LANCAR()) return;
  const hoje = new Date();
  if(!mes){
    const m = getMesNome(); const i = MESES_NOME.indexOf(m);
    mes = i>=0 ? i+1 : (hoje.getFullYear()===ANO ? hoje.getMonth()+1 : 1);
  }
  const sm = $("entMes"); sm.innerHTML = "";
  MESES_NOME.forEach((n,i)=>{ const o=document.createElement("option"); o.value=i+1; o.textContent=n+" de "+ANO; sm.appendChild(o); });
  sm.value = String(mes);
  if(!semana){
    const feitas = [1,2,3,4,5,6].filter(n=>entradaSemanaDe(mes,n));
    semana = feitas.length<6 ? ([1,2,3,4,5,6].find(n=>!feitas.includes(n))) : 6;
  }
  entradaListarSemanas(mes); $("entSemana").value = String(semana);
  entradaPreencher();
  $("entModal").style.display = "flex"; $("entModal").scrollTop = 0;
  setTimeout(()=>{ const a = document.querySelector("#entCultos .ent-in"); if(a) a.focus(); }, 30);
}
function entradaListarSemanas(mes){
  const ss = $("entSemana"); const atual = ss.value; ss.innerHTML = "";
  for(let n=1;n<=6;n++){ const o=document.createElement("option"); o.value=n; o.textContent="Semana "+n+(entradaSemanaDe(mes,n)?" ✓ já lançada":""); ss.appendChild(o); }
  if(atual) ss.value = atual;
}
function fecharEntradaSemana(){ $("entModal").style.display = "none"; }
function entradaMesMudou(){   // mês novo: sugere a primeira semana ainda não lançada daquele mês
  const mes = Number($("entMes").value);
  const feitas = [1,2,3,4,5,6].filter(n=>entradaSemanaDe(mes,n));
  entradaListarSemanas(mes);
  $("entSemana").value = String(feitas.length<6 ? [1,2,3,4,5,6].find(n=>!feitas.includes(n)) : 6);
  entradaPreencher();
}
function entradaSemanaMudou(){ entradaListarSemanas(Number($("entMes").value)); entradaPreencher(); }
function entradaPreencher(){
  const mes = Number($("entMes").value), n = Number($("entSemana").value);
  const sem = entradaSemanaDe(mes, n);
  $("entTitulo").textContent = sem ? "Alterar semana de entradas" : "Lançar semana de entradas";
  $("entRemover").style.display = (sem && SOU_ADMIN()) ? "" : "none";
  $("entPeriodo").value = sem ? (sem.periodo||"") : "";
  $("entPeriodo").placeholder = "Ex.: "+String((n-1)*7+1).padStart(2,"0")+"/"+String(mes).padStart(2,"0")+" a "+String(Math.min(n*7,new Date(ANO,mes,0).getDate())).padStart(2,"0")+"/"+String(mes).padStart(2,"0");
  const det = sem ? (sem.detalhes||{}) : {};
  const tb = $("entCultos"); tb.innerHTML = "";
  CULTOS_PADRAO.forEach(c=>tb.appendChild(entradaLinhaCulto(c, det[c], false)));
  const extras = Object.keys(det).filter(c=>!CULTOS_PADRAO.includes(c));
  extras.forEach(c=>tb.appendChild(entradaLinhaCulto(c, det[c], true)));
  if(!extras.length) tb.appendChild(entradaLinhaCulto("", null, true));
  const px = sem ? sem.pix : null;
  document.querySelectorAll("#entPixLinha .ent-in").forEach(i=>{
    const k = {pix_cora:"cora",pix_caixa1:"caixa1",pix_caixa2:"caixa2"}[i.dataset.pix]; const v = px?Number(px[k]):0;
    i.value = v ? v.toFixed(2).replace(".",",") : "";
  });
  $("entMsg").textContent = ""; $("entSalvar").disabled = false; $("entSalvar").textContent = "Salvar semana";
  if(mesBloqueadoPraMim(mes)){ $("entSalvar").disabled = true; $("entMsg").style.color = "var(--saida)"; $("entMsg").innerHTML = icoT("cadeado",14)+escHtml(AVISO_MES_FECHADO); }
  entradaTotais();
}
// Lê a grade: devolve {linhas, erro, totais}. Vazio = 0; número inválido ou negativo = erro naquele campo.
function entradaLer(marcar){
  const linhas = []; let erro = null; const t = {cultos:0, pix:0};
  const ler = (inp)=>{
    inp.classList.remove("erro"); const s = inp.value.trim(); if(!s) return 0;
    const v = parseValorBR(s);
    if(isNaN(v) || v<0 || v>=1e9){ if(marcar) inp.classList.add("erro"); erro = erro || "Confira os valores marcados em vermelho (use números, ex.: 1.234,50)."; return 0; }
    return v;
  };
  document.querySelectorAll("#entCultos tr").forEach(tr=>{
    const nomeEl = tr.querySelector(".ent-nome");
    const nome = nomeEl ? nomeEl.value.trim() : tr.dataset.culto; let soma = 0;
    tr.querySelectorAll(".ent-in").forEach(inp=>{
      const v = ler(inp); soma += v;
      if(v>0){ if(!nome){ erro = erro || "Dê um nome ao culto que tem valores."; if(marcar && nomeEl) nomeEl.classList.add("erro"); } else linhas.push({culto:nome, tipo:inp.dataset.tipo, valor:Math.round(v*100)/100}); }
    });
    if(nomeEl) nomeEl.classList.toggle("erro", !!(marcar && soma>0 && !nome));
    tr.querySelector(".ent-tot").textContent = fBRL(soma); t.cultos += soma;
  });
  let pix = 0;
  document.querySelectorAll("#entPixLinha .ent-in").forEach(inp=>{ const v = ler(inp); pix += v; if(v>0) linhas.push({culto:"PIX", tipo:inp.dataset.pix, valor:Math.round(v*100)/100}); });
  $("entPixTotal").textContent = fBRL(pix); t.pix = pix;
  return {linhas, erro, totais:t};
}
function entradaTotais(){
  const r = entradaLer(false); const g = r.totais.cultos + r.totais.pix;
  $("entResumo").innerHTML = `<span>Cultos <b>${fBRL(r.totais.cultos)}</b></span><span>PIX <b>${fBRL(r.totais.pix)}</b></span><span class="geral">Total da semana <b>${fBRL(g)}</b></span><span>Catedral 10% <b>${fBRL(Math.round(g*10)/100)}</b></span><span>Extra 5% <b>${fBRL(Math.round(g*5)/100)}</b></span>`;
}
async function recarregarEntradas(mesParaMostrar){
  const a = "ano=eq."+ANO;
  const [entradas, semanas, saldos] = await Promise.all([
    dbGetTudo("entradas?select=mes,semana,culto,tipo,valor&"+a+"&order=mes,semana,culto,tipo"),
    dbGetTudo("semanas?select=mes,semana,periodo,catedral_planilha,extra_planilha&"+a+"&order=mes,semana"),
    carregarSaldos(),
  ]);
  RES = saldos.res; CONF = saldos.conf; INICIO_CONTROLE = saldos.inicio;
  DE = montarDE(entradas, semanas);
  DD = completarMeses(DD);
  const sel = $("mesSelect"); sel.innerHTML = "";
  Object.keys(DD).forEach(m=>{ const o=document.createElement("option"); o.value=m; o.textContent=m.replace("Despesas ",""); sel.appendChild(o); });
  if(mesParaMostrar){ const k = "Despesas "+MESES_NOME[mesParaMostrar-1]; if(DD[k]) MES = k; }
  if(!DD[MES]) MES = Object.keys(DD).pop()||"";
  sel.value = MES;
  render();
}
function entradaErroTexto(e){
  if(/já foi fechado/i.test(e.message||"")) return e.message;
  return (e.status===401||e.status===403||/Sem permissão/i.test(e.message)) ? "Você não tem permissão para lançar entradas." :
         e.message==="sessao_expirada" ? "Sessão expirada. Entre de novo." :
         (e instanceof TypeError ? "Sem conexão. Tente de novo." : e.message);
}
async function salvarSemanaEntradas(){
  const msg = $("entMsg"); msg.style.color = "var(--saida)";
  const mes = Number($("entMes").value), n = Number($("entSemana").value);
  const r = entradaLer(true);
  if(r.erro){ msg.textContent = r.erro; return; }
  if(!r.linhas.length){ msg.textContent = "Informe pelo menos um valor. Para apagar a semana, use \"Remover semana\"."; return; }
  const btn = $("entSalvar"); btn.disabled = true; btn.textContent = "Salvando...";
  try{
    const res = await dbEscrever("POST", "rpc/salvar_semana_entradas",
      {p_ano:ANO, p_mes:mes, p_semana:n, p_periodo:$("entPeriodo").value.trim()||null, p_linhas:r.linhas}, "return=representation");
    if(!res || typeof res.total==="undefined") throw new Error("O banco não confirmou o lançamento.");
    fecharEntradaSemana();
    await recarregarEntradas(mes);
    mostrarToast("✅ Semana "+n+" de "+MESES_NOME[mes-1]+" salva — total "+fBRL(res.total)+".", false, 5000);
  }catch(e){
    btn.disabled = false; btn.textContent = "Salvar semana";
    msg.textContent = entradaErroTexto(e);
  }
}
async function removerSemanaEntradas(){
  const mes = Number($("entMes").value), n = Number($("entSemana").value), msg = $("entMsg"); msg.style.color = "var(--saida)";
  if(!entradaSemanaDe(mes,n)) return;
  if(!confirm("Remover TODA a semana "+n+" de "+MESES_NOME[mes-1]+" de "+ANO+"? Os valores dessa semana saem das entradas. (Fica registrado no histórico.)")) return;
  try{
    await dbEscrever("POST", "rpc/excluir_semana_entradas", {p_ano:ANO, p_mes:mes, p_semana:n}, "return=representation");
    fecharEntradaSemana();
    await recarregarEntradas(mes);
    mostrarToast("🗑️ Semana "+n+" de "+MESES_NOME[mes-1]+" removida.", false, 4000);
  }catch(e){ msg.textContent = entradaErroTexto(e); }
}
document.addEventListener("keydown", e=>{ if(e.key==="Escape" && $("entModal") && $("entModal").style.display==="flex") fecharEntradaSemana(); });

function renderEntradas(el){
  const ek=getEntKey(MES); const ent=ek?DE[ek]:null; const nm=getMesNome();
  if(!ent){
    el.innerHTML=`<div class="error-state"><p class="error-title">Dados de entradas não disponíveis para ${nm}</p><p class="error-text">${PODE_LANCAR()?"Use o botão abaixo para lançar a primeira semana.":"Ainda não há entradas lançadas neste mês."}</p>${PODE_LANCAR()?'<button class="topbar-btn ativo" id="btnLancarSemana" onclick="abrirEntradaSemana()">'+icoT("mais",14)+'Lançar semana</button>':""}</div>`;
    return;
  }
  const t=ent.total;
  if(PODE_LANCAR()){
    const ac=div("geral-acoes"); ac.innerHTML='<button class="topbar-btn ativo" id="btnLancarSemana" onclick="abrirEntradaSemana()">'+icoT("mais",14)+'Lançar semana</button>';
    el.appendChild(ac);
  }

  // KPI cards entradas
  const kpis=div("kpi-grid fade-in");
  [
    {label:"Total Geral",    val:t.totalGeral||0, icon:"alta", cls:"kpi-entrada", sub:nm+" · "+ANO},
    {label:"Dízimo",         val:t.dizimo||0,     icon:"carteira", cls:"kpi-entrada", sub:`${t.totalGeral?((t.dizimo/t.totalGeral)*100).toFixed(1):0}% do total`},
    {label:"Oferta",         val:t.oferta||0,     icon:"presente", cls:"kpi-entrada", sub:`${t.totalGeral?((t.oferta/t.totalGeral)*100).toFixed(1):0}% do total`},
    {label:"Campanha",       val:t.campanha||0,   icon:"trofeu", cls:"kpi-entrada", sub:`${t.totalGeral?((t.campanha/t.totalGeral)*100).toFixed(1):0}% do total`},
    {label:"Total Cultos",   val:t.totalCultos||0,icon:"igreja", cls:"kpi-accent",  sub:"soma dos cultos"},
    {label:"Total PIX",      val:t.totalPix||0,   icon:"celular", cls:"kpi-accent",  sub:"Cora+Caixa 1+2"},
    {label:"Catedral 10%",   val:t.catedral||0,   icon:"sino", cls:"kpi-gold",    sub:"devido · o pago está em Saídas"},
    {label:"Extra 5%",       val:t.extra||0,      icon:"mais", cls:"kpi-purple",  sub:"calculado · só separa se abrir no mês"},
  ].forEach(k=>{
    const c=div("kpi-card "+k.cls);
    c.innerHTML=`<div class="kpi-header"><div><p class="kpi-label">${escHtml(k.label)}</p><p class="kpi-value">${fBRL(k.val)}</p></div><div class="kpi-icon" style="background:var(--bg)">${ico(k.icon,18)}</div></div><p class="kpi-footer">${escHtml(k.sub)}</p>`;
    kpis.appendChild(c);
  });
  el.appendChild(kpis);

  // Gráficos 2 colunas
  const g=div("chart-grid-2 fade-in");

  // Pizza tipos
  const cTipo=div("chart-card");
  cTipo.innerHTML=`<div class="chart-card-hdr"><p class="chart-card-title">Cultos por Tipo</p><p class="chart-card-sub">Dízimo · Oferta · Campanha (o PIX está ao lado)</p></div><div class="chart-wrap" style="height:220px"><canvas id="cTipoPizza"></canvas><div class="chart-center-label"><p class="ccl-val" id="ccTipo">${fK((t.dizimo||0)+(t.oferta||0)+(t.campanha||0))}</p><p class="ccl-sub">cultos</p></div></div><div class="legend" id="legTipo"></div>`;

  // Pizza PIX por conta
  const cPix=div("chart-card");
  cPix.innerHTML=`<div class="chart-card-hdr"><p class="chart-card-title">PIX por Conta</p><p class="chart-card-sub">Cora · Caixa 1 · Caixa 2</p></div><div class="chart-wrap" style="height:220px"><canvas id="cPixPizza"></canvas><div class="chart-center-label"><p class="ccl-val" id="ccPix">${fK(t.totalPix||0)}</p><p class="ccl-sub">PIX</p></div></div><div class="legend" id="legPix"></div>`;

  g.appendChild(cTipo); g.appendChild(cPix);
  el.appendChild(g);

  // Cards por semana
  const sec=div("fade-in");
  sec.innerHTML='<div class="section-hdr"><div><p class="section-title">Detalhamento Semanal</p></div></div>';
  const grid=div("semanas-grid");
  Object.entries(ent.semanas||{}).forEach(([nome,sem])=>{
    const tot=sem.totalGeral||(sem.cultos.total+sem.pix.total);
    const c=div("semana-card");
    c.innerHTML=`
      <div class="semana-card-hdr">
        <div><p class="semana-card-title">${nome}${(PODE_LANCAR() && !mesBloqueadoPraMim(MESES_NOME.indexOf(getMesNome())+1))?`<button class="topbar-btn semana-edit" data-semana="${parseInt(nome.replace(/\D/g,""),10)}" onclick="abrirEntradaSemana(${MESES_NOME.indexOf(getMesNome())+1},${parseInt(nome.replace(/\D/g,""),10)})" title="Alterar ${nome}">${icoT("editar",14)}Editar</button>`:""}</p><p class="semana-card-period">${sem.periodo||""}</p></div>
        <p class="semana-card-total">${fBRL(tot)}</p>
      </div>
      <div class="semana-card-body">
        <div class="semana-row"><span class="semana-row-label">Cultos</span><span class="semana-row-val semana-row-green">${fBRL(sem.cultos.total)}</span></div>
        <div class="semana-row"><span class="semana-row-label">Dízimo</span><span class="semana-row-val">${fBRL(sem.cultos.dizimo)}</span></div>
        <div class="semana-row"><span class="semana-row-label">Oferta</span><span class="semana-row-val">${fBRL(sem.cultos.oferta)}</span></div>
        <div class="semana-row"><span class="semana-row-label">Campanha</span><span class="semana-row-val">${fBRL(sem.cultos.campanha)}</span></div>
        <div class="semana-row"><span class="semana-row-label">PIX Total</span><span class="semana-row-val semana-row-green">${fBRL(sem.pix.total)}</span></div>
        <div class="semana-row"><span class="semana-row-label">PIX Cora</span><span class="semana-row-val">${fBRL(sem.pix.cora)}</span></div>
        <div class="semana-row"><span class="semana-row-label">PIX Caixa 1</span><span class="semana-row-val">${fBRL(sem.pix.caixa1)}</span></div>
        <div class="semana-row"><span class="semana-row-label">PIX Caixa 2</span><span class="semana-row-val">${fBRL(sem.pix.caixa2)}</span></div>
        <div class="semana-row"><span class="semana-row-label">Catedral 10% (devido)</span><span class="semana-row-val semana-row-red">${fBRL(sem.catedral10)}</span></div>
        <div class="semana-row"><span class="semana-row-label">Extra 5% (calculado)</span><span class="semana-row-val semana-row-purple">${fBRL(sem.extra5)}</span></div>
      </div>`;
    grid.appendChild(c);
  });
  sec.appendChild(grid);
  el.appendChild(sec);

  setTimeout(()=>{
    const itT=[{l:"Dízimo",v:t.dizimo||0,c:"#16803d"},{l:"Oferta",v:t.oferta||0,c:"#4f9d6a"},{l:"Campanha",v:t.campanha||0,c:"#8bbf9d"}].filter(i=>i.v>0);
    const totT=itT.reduce((s,i)=>s+i.v,0)||1;
    charts.tP=buildPizza("cTipoPizza",itT.map(i=>i.l),itT.map(i=>i.v),itT.map(i=>i.c),"ccTipo",totT);
    buildLegend("legTipo",itT,totT);
    const itPx=[{l:"Cora",v:t.pixCora||0,c:"#1d4ed8"},{l:"Caixa 1",v:t.pixCaixa1||0,c:"#5b82e0"},{l:"Caixa 2",v:t.pixCaixa2||0,c:"#a3bdf0"}].filter(i=>i.v>0);
    const totPx=itPx.reduce((s,i)=>s+i.v,0)||1;
    charts.pP=buildPizza("cPixPizza",itPx.map(i=>i.l),itPx.map(i=>i.v),itPx.map(i=>i.c),"ccPix",totPx);
    buildLegend("legPix",itPx,totPx);
  },100);
}

