// ─── RENDERIZAÇÃO ───
function render(){
  // Destruir todos os charts antes de limpar o DOM
  Object.values(charts).forEach(c=>{ 
    try{ c.options.onHover=null; c.options.onClick=null; c.destroy(); }catch(e){} 
  }); 
  charts={};
  ajustarTela();
  const el=$("pageBody"); el.innerHTML="";
  if(TELA==="home") renderInicio(el);
  else if(TELA==="comprov") renderComprovantes(el);
  else if(TELA==="equipe") renderEquipe(el);
  else if(TELA==="contas") renderContas(el);
  else if(TELA==="envelopes") renderEnvelopes(el);
  else if(ABA==="ano") renderVisaoAno(el);
  else if(ABA==="geral") renderGeral(el);
  else if(ABA==="entrada") renderEntradas(el);
  else if(ABA==="saida") renderSaidas(el);
  else if(ABA==="folha") renderFolha(el);
  else if(ABA==="conferencia") renderConferencia(el);
  else if(ABA==="relatorio") renderRelatorio(el);
  setTimeout(()=>{
    revelar();
    document.querySelectorAll("[data-bar]").forEach(b=>b.style.width=b.dataset.bar+"%");
    aplicarOcultamento();
  },80);
}

// Helpers dados
function getMesNome(){ return MES.replace("Despesas(","").replace(")","").replace("Despesas ",""); }
function getEntKey(m){ const nm=m.replace("Despesas(","").replace(")","").replace("Despesas ",""); return Object.keys(DE).find(k=>k.toLowerCase().includes(nm.toLowerCase()))||null; }
// Celular: dá a cada célula o nome da sua coluna (usado pelo CSS .tab-cards) e liga o layout em fichas
function rotularTabela(tbl){
  if(!tbl) return;
  const ths=[...tbl.querySelectorAll("thead th")].map(t=>t.textContent.trim());
  tbl.querySelectorAll("tbody tr").forEach(tr=>{
    let i=0;
    [...tr.children].forEach(td=>{
      if(td.tagName!=="TD") return;
      td.setAttribute("data-label", (td.colSpan>1 || !ths[i]) ? "" : ths[i]);
      if(!td.querySelector(":scope > .tc-valor")){     // o valor vai num <span> próprio: no modo "ocultar" só ele borra, o nome da coluna continua legível
        const w=document.createElement("span"); w.className="tc-valor";
        while(td.firstChild) w.appendChild(td.firstChild);
        td.appendChild(w);
      }
      i += td.colSpan||1;
    });
  });
  tbl.classList.add("tab-cards");
}
function notaSaldo(txt){ const n=document.createElement("p"); n.className="nota-saldo"; n.textContent=txt; return n; }
// ÚNICA fonte dos totais de um mês (entradas, saídas, saldo): a view resumo_mensal do banco (RES),
// a mesma que alimenta a Visão do Ano e a Conferência. O cálculo feito com os lançamentos na tela só é
// usado para meses que não estão na view (antes do início do controle ou sem movimento) e como CONFERÊNCIA:
// se os lançamentos detalhados não baterem com o total do banco, a tela avisa em vez de escolher em silêncio.
function numeroDoMes(mesKeyDD){ return MESES_NOME.indexOf(String(mesKeyDD).replace("Despesas(","").replace(")","").replace("Despesas ","").trim())+1; }
function totaisDoMes(mesKeyDD){
  const desp=DD[mesKeyDD]||{}; const ek=getEntKey(mesKeyDD); const ent=ek?DE[ek]:null;
  const tD=r2(desp.total||0), tE=r2(ent?(ent.total.totalGeral||0):0);
  const r=RES.find(x=>x.mes===numeroDoMes(mesKeyDD));
  if(!r) return {entradas:tE, saidas:tD, saldo:r2(tE-tD), fonte:"tela", diverge:false};
  const e=r2(Number(r.entradas)), sd=r2(Number(r.saidas));
  return {entradas:e, saidas:sd, saldo:r2(e-sd), fonte:"banco", diverge:Math.abs(e-tE)>0.01||Math.abs(sd-tD)>0.01, tela:{entradas:tE, saidas:tD}};
}
// ─── ALERTA DE FECHAMENTO PENDENTE ───
// Mês com lançamentos, que já terminou (ou está nos últimos 5 dias) e ainda não tem o saldo real informado.
// Só se cobra depois do primeiro fechamento já feito (antes dele o saldo inicial ainda nem existia).
function pendenciasFechamento(hoje){
  hoje = hoje || new Date();
  const feitos=[]; Object.keys(FECH_ANOS).forEach(a=>(FECH_ANOS[a]||[]).forEach(m=>feitos.push(Number(a)*12+m)));
  if(!feitos.length) return [];
  const primeiro=Math.min(...feitos), hojeIdx=hoje.getFullYear()*12+hoje.getMonth()+1, out=[];
  Object.keys(MESES_COM_MOVIMENTO).map(Number).forEach(a=>{
    (MESES_COM_MOVIMENTO[a]||[]).forEach(m=>{
      const idx=a*12+m;
      if(idx<=primeiro || (FECH_ANOS[a]||[]).includes(m)) return;
      if(idx<hojeIdx) out.push({ano:a, mes:m, tipo:"atrasado"});
      else if(idx===hojeIdx && hoje.getDate()>=new Date(a,m,0).getDate()-4) out.push({ano:a, mes:m, tipo:"fim"});
    });
  });
  return out.sort((x,y)=>(x.ano*12+x.mes)-(y.ano*12+y.mes));
}
function avisoFechamento(filtro){
  const lista=pendenciasFechamento().filter(filtro||(()=>true)); if(!lista.length) return null;
  const atr=lista.filter(x=>x.tipo==="atrasado"), fim=lista.filter(x=>x.tipo==="fim");
  const nome=x=>MESES_NOME[x.mes-1]+"/"+x.ano, junta=l=>l.map(nome).join(", ").replace(/, ([^,]*)$/," e $1");
  const adm=SOU_ADMIN(), d=document.createElement("div"); d.className="rel-banner"; d.id="avisoFechamento"; d.style.cssText="border-color:#d97706;background:#fffbeb;margin-bottom:14px;flex-direction:column;align-items:flex-start;gap:8px";
  let h="";
  if(atr.length) h+='<span>'+icoT("relogio",14)+'<b>Fechamento pendente:</b> '+escHtml(junta(atr))+(atr.length===1?" já terminou e ainda não tem":" já terminaram e ainda não têm")+' o saldo real informado. '+(adm?'Informe em <b>Conferência → '+icoT("mais",14)+'Lançar fechamento</b>.':'O administrador precisa informar o saldo real.')+'</span>';
  if(fim.length) h+='<span>'+icoT("pino",14)+'<b>'+escHtml(junta(fim))+'</b> está nos últimos dias: no último dia do mês, '+(adm?'informe em <b>Conferência → '+icoT("mais",14)+'Lançar fechamento</b> o total em contas + espécie.':'o administrador fará o fechamento (total em contas + espécie).')+'</span>';
  if(adm){ const alvo=lista[0]; h+='<button class="topbar-btn ativo" id="btnIrFechamento" onclick="irParaAnoAba('+Number(alvo.ano)+',\'conferencia\')">Ir para a Conferência de '+Number(alvo.ano)+'</button>'; }
  d.innerHTML=h; return d;
}

function avisoDivergencia(tot){
  if(!tot || !tot.diverge) return null;
  const d=document.createElement("div"); d.className="rel-banner"; d.id="avisoDivergencia"; d.style.cssText="border-color:#c0272d;background:#fff5f5;margin-bottom:14px";
  d.innerHTML='<span>'+icoT("alerta",14)+'<b>Atenção:</b> os lançamentos detalhados deste mês somam '+fBRL(tot.tela.entradas)+' de entradas e '+fBRL(tot.tela.saidas)+' de saídas, mas o total do banco é '+fBRL(tot.entradas)+' e '+fBRL(tot.saidas)+'. Os totais acima são os do banco. Clique em <b>Atualizar</b>; se continuar assim, avise o administrador.</span>';
  return d;
}
// ─── DEVIDO × PAGO: repasse à Catedral (10%) e folha de pagamento ───
// Devido = o que o painel calcula (Catedral: 10% de cultos + PIX; Folha: aba Equipe e Folha).
// Pago = o que foi lançado em Saídas na categoria "Dízimo Aliança" (repasse) e "Funcionários" (salários).
// Catedral: o PIX sai toda segunda e, quando o mês termina antes da segunda, o da última semana sai dentro do próprio mês →
// a situação compara o MÊS com ele mesmo. Folha: o salário é pago no MÊS SEGUINTE → o pago de um mês é comparado com a folha do mês
// anterior (defasagem 1). Em janeiro a base é a folha de dezembro do ano anterior (FOLHA_DEZ_ANT); sem esse lançamento fica "sem base", sem inventar número.
const ITENS_DEVIDO = [
  { id:"catedral", rotulo:"Catedral (10% de cultos + PIX)", cat:"Dízimo Aliança", base:"mes", devido:m=>{ const k=getEntKey("Despesas "+MESES_NOME[m-1]); const e=k?DE[k]:null; return r2(Number(e&&e.total&&e.total.catedral)||0); } },
  { id:"folha",    rotulo:"Folha de pagamento (mês anterior)", cat:"Funcionários", base:"mes", defasagem:1, devido:m=>{ if(m-1<1) return FOLHA_DEZ_ANT; return r2(Number((DF[MESES_NOME[m-2].toUpperCase()]||{}).totalGeral)||0); } },
];
function pagoNaCategoria(mes, nomeCat){
  const d=DD["Despesas "+MESES_NOME[mes-1]]; if(!d) return 0;
  const alvo=chaveTexto(nomeCat); let t=0;
  Object.entries(d.categorias||{}).forEach(([c,ds])=>{ if(chaveTexto(c)===alvo) Object.values(ds).forEach(ls=>ls.forEach(l=>{ t+=Number(l.valor)||0; })); });
  return r2(t);
}
function serieDevidoPago(item, ate){
  const out=[]; let acum=0;
  for(let m=1;m<=ate;m++){
    const devido=item.devido(m), pago=pagoNaCategoria(m,item.cat);
    if(devido===null){ if(pago) out.push({mes:m, devido:null, pago, dif:null, acum, semBase:true}); continue; }   // sem folha anterior carregada
    if(!devido && !pago) continue;
    const dif=r2(pago-devido); acum=r2(acum+dif);
    out.push({mes:m, devido, pago, dif, acum});
  }
  return out;
}
function situacaoRepasse(acum, parcial){
  if(Math.abs(acum)<=1) return {txt:"em dia", cls:"bom"};
  if(acum<0) return parcial ? {txt:"a pagar "+fBRL(-acum), cls:"neutro"} : {txt:"falta pagar "+fBRL(-acum), cls:"ruim"};
  return {txt:"pago a mais "+fBRL(acum), cls:"neutro"};
}
function renderRepasseFolha(el){
  const mes=numeroDoMes(MES), nm=getMesNome(), parcial=comparativosDoMes(mes).emAndamento;
  const series=ITENS_DEVIDO.map(it=>({it, s:serieDevidoPago(it,mes)}));
  const sec=div("fade-in"); sec.id="repasseFolha";
  sec.innerHTML='<div class="section-hdr"><div><p class="section-title">Devido × pago</p><p class="section-sub">Repasse à Catedral e folha: o que o sistema calcula contra o que foi lançado em Saídas</p></div></div>';
  if(series.every(x=>!x.s.length)){ sec.appendChild(notaSaldo("Ainda não há repasse nem folha calculados ou pagos em "+ANO+" até "+nm+".")); el.appendChild(sec); return; }
  const linhas=series.map(({it,s})=>{
    const doMes=s.find(x=>x.mes===mes)||{devido:0,pago:0,dif:0}, acum=s.length?s[s.length-1].acum:0, semBase=!!doMes.semBase, cDif=semBase?0:r2(doMes.dif), sit=situacaoRepasse(it.base==="mes"?cDif:acum, parcial);
    const refer=it.defasagem ? ' · devido = folha de '+(mes-it.defasagem>=1?MESES_NOME[mes-it.defasagem-1].toLowerCase():'dezembro de '+(ANO-1))+' (paga no mês seguinte)' : '';
    return '<td><span class="td-bold">'+escHtml(it.rotulo)+'</span><div style="font-size:11px;color:var(--muted)">pago = Saídas › '+escHtml(it.cat)+refer+' · situação '+(it.base==="mes"?"do mês":"do acumulado")+'</div></td>'
      +'<td class="td-right td-gold">'+(semBase?'<span class="cmp-vazio">—</span>':fBRL(doMes.devido))+'</td><td class="td-right td-red">'+fBRL(doMes.pago)+'</td>'
      +'<td class="td-right"><span class="cmp-valor">'+((cDif===0||semBase)?"—":fDif(cDif))+'</span></td>'
      +'<td class="td-right"><span class="cmp-valor">'+(acum===0?"—":fDif(acum))+'</span></td>'
      +'<td class="td-right"><small class="cmp-var '+(semBase?"neutro":sit.cls)+'" style="margin:0">'+escHtml(semBase?"sem base (folha de dezembro de "+(ANO-1)+")":sit.txt)+'</small></td>';
  });
  const t=tabelaAnalise(["Item","Devido em "+nm,"Pago em "+nm,"Diferença do mês","Acumulado no ano","Situação"], linhas, "repasseTab");
  t.classList.add("fade-in"); sec.appendChild(t); rotularTabela(t.querySelector("table"));
  const det=document.createElement("details"); det.id="repasseDetalhe"; det.style.margin="10px 0";
  det.innerHTML='<summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:var(--accent)">Ver mês a mês em '+ANO+'</summary>';
  series.forEach(({it,s})=>{
    const lb=document.createElement("p"); lb.className="rel-section-label"; lb.textContent=it.rotulo; det.appendChild(lb);
    if(!s.length){ det.appendChild(notaSaldo("Nada calculado ou pago até "+nm+".")); return; }
    const tb=tabelaAnalise(["Mês","Devido","Pago","Diferença do mês","Acumulado"], s.map(x=>'<td><span class="td-bold">'+escHtml(MESES_NOME[x.mes-1])+'</span></td><td class="td-right td-gold">'+(x.semBase?"—":fBRL(x.devido))+'</td><td class="td-right td-red">'+fBRL(x.pago)+'</td><td class="td-right"><span class="cmp-valor">'+((x.dif===0||x.semBase)?"—":fDif(x.dif))+'</span></td><td class="td-right"><span class="cmp-valor">'+(x.acum===0?"—":fDif(x.acum))+'</span></td>'), "repasseMes_"+it.id);
    det.appendChild(tb); rotularTabela(tb.querySelector("table"));
  });
  sec.appendChild(det);
  sec.appendChild(notaSaldo("Diferença = pago − devido (negativo = falta pagar). Catedral: o PIX sai toda segunda e, quando o mês termina antes da segunda, o da última semana sai dentro do próprio mês; por isso a situação compara o mês com ele mesmo. Folha: o salário é pago no mês seguinte, então o pago de um mês é comparado com a folha do mês anterior (a folha de "+nm+" será paga no mês seguinte e ainda não conta como falta). Em janeiro a base é a folha de dezembro do ano anterior; se ela não estiver lançada, aparece “sem base”. O Extra 5% não entra aqui: só é separado quando há abertura no mês."+(parcial?" "+nm+" ainda está em andamento: o que entrou desde a última segunda ainda será enviado, então o devido do mês ainda pode crescer.":"")));
  el.appendChild(sec);
}
// ─── COMPARATIVOS: este mês × mês anterior × mesmo mês do ano passado × média dos 3 meses anteriores ───
// Usa só a view resumo_mensal (RES do ano aberto + RES_ANT do ano anterior). Meses antes do início do controle não existem
// na view; nesses casos o quadro mostra "—" em vez de inventar um número.
function resumoDeMes(ano, mes){
  const lista = ano===ANO ? RES : (ano===ANO-1 ? RES_ANT : []);
  const r = lista.find(x=>x.mes===mes);
  return r ? {entradas:r2(Number(r.entradas)), saidas:r2(Number(r.saidas)), saldo:r2(Number(r.entradas)-Number(r.saidas))} : null;
}
function comparativosDoMes(mes, atual){
  const mesAnt = (()=>{ let m=mes-1, a=ANO; if(m<1){ m=12; a--; } return resumoDeMes(a,m); })();
  const anoAnt = resumoDeMes(ANO-1, mes);
  const tres=[]; for(let k=1;k<=3;k++){ let m=mes-k, a=ANO; if(m<1){ m+=12; a--; } const r=resumoDeMes(a,m); if(r) tres.push(r); }
  const media = tres.length>=2 ? {n:tres.length, entradas:r2(tres.reduce((s,x)=>s+x.entradas,0)/tres.length), saidas:r2(tres.reduce((s,x)=>s+x.saidas,0)/tres.length), saldo:r2(tres.reduce((s,x)=>s+x.saldo,0)/tres.length)} : null;
  const hoje=new Date(), fechado=(CONF.find(c=>c.mes===mes)||{}).saldo_real!=null;
  const emAndamento = !fechado && hoje.getFullYear()===ANO && hoje.getMonth()+1===mes;
  return {mesAnt, anoAnt, media, emAndamento};
}
// variação em %, em relação à base; sem base (zero ou ausente) não há percentual
function variacaoPct(atual, base){ return (base===null||base===undefined||!isFinite(base)||Math.abs(base)<0.005) ? null : (atual-base)/Math.abs(base); }
function celulaComparativo(atual, base, maisEhBom){
  if(!base) return '<span class="cmp-vazio">—</span>';
  const v=variacaoPct(atual, base[0]);
  const valor='<span class="cmp-valor">'+fBRL(base[0])+'</span>';
  if(v===null) return valor+'<small class="cmp-var neutro">sem base para %</small>';
  const igual=Math.abs(v)<0.0005, sobe=v>0;
  const cls=igual?"neutro":((sobe===maisEhBom)?"bom":"ruim");
  const txt=igual?"= igual":((sobe?"▲ ":"▼ ")+(Math.abs(v)*100).toFixed(1).replace(".",",")+"%");
  return valor+'<small class="cmp-var '+cls+'">'+txt+'</small>';
}
function renderComparativos(el, tot){
  const mes=numeroDoMes(MES), nm=getMesNome();
  const c=comparativosDoMes(mes, tot);
  const sec=div("fade-in"); sec.id="comparativos";
  sec.innerHTML='<div class="section-hdr"><div><p class="section-title">Como '+escHtml(nm)+' se compara</p><p class="section-sub">Mesmos totais do banco, lado a lado com outros períodos</p></div></div>';
  if(!c.mesAnt && !c.anoAnt && !c.media){
    sec.appendChild(notaSaldo("Ainda não há meses anteriores no controle para comparar com "+nm+"."));
    el.appendChild(sec); return;
  }
  const linhas=[["Entradas",tot.entradas,"entradas",true,"td-green"],["Saídas",tot.saidas,"saidas",false,"td-red"],["Saldo do mês",tot.saldo,"saldo",true,tot.saldo>=0?"td-green":"td-red"]];
  const tbl=div("table-card cmp-card");
  tbl.innerHTML='<table class="tab-sem-barra"><thead><tr><th></th><th class="td-right">'+escHtml(nm)+'</th><th class="td-right">Mês anterior</th><th class="td-right">'+escHtml(nm)+' de '+(ANO-1)+'</th><th class="td-right">'+(c.media?'Média dos '+c.media.n+' meses anteriores':'Média dos 3 meses anteriores')+'</th></tr></thead><tbody></tbody></table>';
  const tb=tbl.querySelector("tbody");
  linhas.forEach(([rot,val,k,bom,cls])=>{
    const tr=document.createElement("tr");
    const pega=o=>o?[o[k]]:null;
    tr.innerHTML='<td><span class="td-bold">'+rot+'</span></td>'
      +'<td class="td-right '+cls+'">'+fBRL(val)+'</td>'
      +'<td class="td-right">'+celulaComparativo(val,pega(c.mesAnt),bom)+'</td>'
      +'<td class="td-right">'+celulaComparativo(val,pega(c.anoAnt),bom)+'</td>'
      +'<td class="td-right">'+celulaComparativo(val,pega(c.media),bom)+'</td>';
    tb.appendChild(tr);
  });
  sec.appendChild(tbl);
  let nota="Verde = melhor que o período comparado (mais entradas, menos saídas, saldo maior); vermelho = pior. “—” = esse período não existe no controle (antes de "+(INICIO_CONTROLE?MESES_NOME[parseInt(INICIO_CONTROLE.slice(5,7))-1]+"/"+INICIO_CONTROLE.slice(0,4):"o início do controle")+").";
  if(c.emAndamento) nota="⚠ "+nm+" ainda está em andamento (sem fechamento): os números do mês estão parciais, então as comparações tendem a parecer piores do que o mês final será. "+nota;
  const n=notaSaldo(nota); n.id="notaComparativos"; sec.appendChild(n);
  el.appendChild(sec);
  rotularTabela(tbl.querySelector("table"));
}
function getDados(){
  const desp=DD[MES]||{}; const ek=getEntKey(MES); const ent=ek?DE[ek]:null;
  const tot=totaisDoMes(MES);
  return {desp,ent,tD:tot.saidas,tE:tot.entradas,saldo:tot.saldo,tot};
}

// ─── VISÃO GERAL ───
// ─── COMPOSIÇÃO DAS ENTRADAS: canal (cultos × PIX) e, dentro de cada um, o detalhe ───
// Dízimo/oferta/campanha só existem nos cultos. O PIX não informa a natureza (se foi dízimo, oferta ou campanha),
// por isso aparece à parte, por conta — e não misturado como se fosse mais uma natureza.
const COR_CULTOS=["#16803d","#4f9d6a","#8bbf9d"], COR_PIX=["#1d4ed8","#4f7be0","#93aef0"];
function composicaoEntradas(t){
  t=t||{};
  const cultos=[["Dízimo",t.dizimo],["Oferta",t.oferta],["Campanha",t.campanha]].map(([l,v],i)=>({l,v:r2(Number(v)||0),c:COR_CULTOS[i]}));
  const pix=[["PIX Cora",t.pixCora],["PIX Caixa 1",t.pixCaixa1],["PIX Caixa 2",t.pixCaixa2]].map(([l,v],i)=>({l,v:r2(Number(v)||0),c:COR_PIX[i]}));
  const somaPix=r2(pix.reduce((s,x)=>s+x.v,0)), outros=r2((Number(t.totalPix)||0)-somaPix);
  if(Math.abs(outros)>0.004) pix.push({l:"PIX (outras contas)",v:outros,c:"#c3d1f5"});
  const somaC=r2(cultos.reduce((s,x)=>s+x.v,0)), somaP=r2(pix.reduce((s,x)=>s+x.v,0));
  return {cultos, pix, somaC, somaP, total:r2(somaC+somaP)};
}
const pctDe=(v,t)=>t?(v/t*100).toFixed(1).replace(".",",")+"%":"0,0%";
function renderGeral(el){
  const {desp,ent,tD,tE,saldo,tot}=getDados();
  const t=ent?ent.total:{};
  const cat=desp.categorias||desp;
  const nm=getMesNome();
  { const av=avisoDivergencia(tot); if(av) el.appendChild(av); }
  { const av=avisoFechamento(x=>x.ano===ANO && x.mes===numeroDoMes(MES)); if(av) el.appendChild(av); }

  // Ação do mês: o relatório agora é uma função daqui (não mais uma aba solta)
  const acoesMes=div("geral-acoes fade-in");
  acoesMes.innerHTML=`<button class="topbar-btn" id="btnRelatorioMes" onclick="trocarAba('relatorio')">${ico("arquivo",14)}Relatório de ${nm}</button>`;
  el.appendChild(acoesMes);

  // Hero KPIs
  const hero=div("hero-finance fade-in");
  const saldoClass=saldo>=0?"hc-saldo-pos":"hc-saldo-neg";
  hero.innerHTML=`
    <div class="hero-card hc-entrada">
      <p class="hero-label">Total de Entradas</p>
      <p class="hero-value">${fBRL(tE)}</p>
      <p class="hero-sub">${nm} · ${ANO}</p>
    </div>
    <div class="hero-card hc-saida">
      <p class="hero-label">Total de Saídas</p>
      <p class="hero-value">${fBRL(tD)}</p>
      <p class="hero-sub">${nm} · ${ANO}</p>
    </div>
    <div class="hero-card ${saldoClass}">
      <p class="hero-label">Saldo do Mês</p>
      <p class="hero-value">${fBRL(saldo)}</p>
      <p class="hero-sub">${saldo>=0?"Positivo ↑":"Negativo ↓"}</p>
    </div>`;
  el.appendChild(hero);
  el.appendChild(notaSaldo("Saldo do mês = entradas − saídas. Salários e repasse à Catedral já estão nas saídas (lançados pelo comprovante); os valores “devido” e “calculado” abaixo servem só para conferir."));
  renderComparativos(el, tot);
  renderRepasseFolha(el);

  // KPI cards linha
  const catTots=Object.entries(cat||{}).map(([n,d])=>({n,v:sumCat({x:d})}));
  const maiorCat=catTots.sort((a,b)=>b.v-a.v)[0]||{n:"—",v:0};
  const kpis=div("kpi-grid fade-in");
  const kpiData=[
    {label:"Catedral 10%",val:t.catedral||0,   icon:"igreja", cls:"kpi-gold",     sub:"devido · o pago está em Saídas"},
    {label:"Extra 5%",    val:t.extra||0,      icon:"mais", cls:"kpi-purple",   sub:"calculado · só separa se abrir no mês"},
    {label:"Lançamentos", val:Object.values(cat||{}).flatMap(d=>Object.values(d).flat()).length, icon:"lista", cls:"kpi-accent", sub:"registros", isMoney:false},
    {label:"Maior categoria",val:maiorCat.v,     icon:"pino", cls:"kpi-saida",    sub:maiorCat.n},
  ];
  kpiData.forEach(k=>{
    const c=div("kpi-card "+k.cls);
    c.innerHTML=`
      <div class="kpi-header">
        <div>
          <p class="kpi-label">${escHtml(k.label)}</p>
          <p class="kpi-value">${k.isMoney===false?escHtml(k.val):fBRL(k.val)}</p>
        </div>
        <div class="kpi-icon" style="background:var(--bg)">${ico(k.icon,18)}</div>
      </div>
      <p class="kpi-footer">${escHtml(k.sub)}</p>`;
    kpis.appendChild(c);
  });
  el.appendChild(kpis);

  // Gráficos: Pizza Entradas + Barras por tipo + Pizza Saídas
  const g1=div("chart-grid-2 fade-in");

  // Pizza Entradas
  const cEnt=div("chart-card");
  cEnt.innerHTML=`<div class="chart-card-hdr"><p class="chart-card-title">Composição das Entradas</p><p class="chart-card-sub">Cultos (dízimo, oferta, campanha) · PIX por conta</p></div><div class="canal-resumo" id="canalEnt"></div><div class="chart-wrap" style="height:220px"><canvas id="cEntPizza"></canvas><div class="chart-center-label"><p class="ccl-val" id="ccEnt">${fK(tE)}</p><p class="ccl-sub">total</p></div></div><div class="legend" id="legEnt"></div><p class="chart-card-sub" style="margin-top:10px">O PIX não informa se foi dízimo, oferta ou campanha; por isso aparece por conta, separado dos cultos.</p>`;
  { const cp=composicaoEntradas(t); cEnt.querySelector("#canalEnt").innerHTML='<span><b>Cultos</b> <span class="cmp-valor">'+fBRL(cp.somaC)+'</span> · '+pctDe(cp.somaC,cp.total)+'</span><span><b>PIX</b> <span class="cmp-valor">'+fBRL(cp.somaP)+'</span> · '+pctDe(cp.somaP,cp.total)+'</span>'; }

  // Pizza Saídas top 6
  const cSai=div("chart-card");
  cSai.innerHTML=`<div class="chart-card-hdr"><p class="chart-card-title">Distribuição das Saídas</p><p class="chart-card-sub">Top categorias · ${nm}</p></div><div class="chart-wrap" style="height:220px"><canvas id="cSaiPizza"></canvas><div class="chart-center-label"><p class="ccl-val" id="ccSai">${fK(tD)}</p><p class="ccl-sub">total</p></div></div><div class="legend" id="legSai"></div>`;

  g1.appendChild(cEnt); g1.appendChild(cSai);
  el.appendChild(g1);

  // Comparativo meses — gráfico de barras horizontais
  renderCompMeses(el);

  setTimeout(()=>{
    // Entradas pizza
    const cpE=composicaoEntradas(t);
    const itEnt=[...cpE.cultos,...cpE.pix].filter(i=>i.v>0);
    const tEnt=itEnt.reduce((s,i)=>s+i.v,0)||1;
    charts.entP=buildPizza("cEntPizza",itEnt.map(i=>i.l),itEnt.map(i=>i.v),itEnt.map(i=>i.c),"ccEnt",tEnt);
    buildLegend("legEnt",itEnt,tEnt);
    // Saídas pizza
    const CRSAI=["#c0272d","#d64550","#e07178","#e8949a","#a3222a","#8a1e24","#6f181d","#9d2d3d"];
    const todasSai=Object.entries(cat||{}).map(([n,d],i)=>({l:n,v:sumCat({x:d}),c:CRSAI[i%CRSAI.length]})).sort((a,b)=>b.v-a.v);
    const itSai=todasSai.slice(0,6);
    const resto=r2(todasSai.slice(6).reduce((s,i)=>s+i.v,0));
    if(resto>0) itSai.push({l:"Outras ("+(todasSai.length-6)+" categorias)",v:resto,c:"#94a3b8"});   // o total e os % são sempre sobre TUDO
    const tSai=todasSai.reduce((s,i)=>s+i.v,0)||1;
    charts.saiP=buildPizza("cSaiPizza",itSai.map(i=>i.l),itSai.map(i=>i.v),itSai.map(i=>i.c),"ccSai",tSai);
    buildLegend("legSai",itSai,tSai);
  },100);
}

function renderCompMeses(el){
  const meses=Object.keys(DD);
  if(meses.length<2) return;

  const sec=div("fade-in");
  sec.innerHTML='<div class="section-hdr"><div><p class="section-title">Evolução Mensal</p><p class="section-sub">Entradas vs Saídas · clique no mês para navegar</p></div></div>';

  const card=div("chart-card");
  card.innerHTML='<div style="height:260px"><canvas id="cLinhas"></canvas></div>';
  sec.appendChild(card);
  el.appendChild(sec);

  setTimeout(()=>{
    const canvas=document.getElementById("cLinhas"); if(!canvas) return;
    const labels=meses.map(m=>m.replace("Despesas(","").replace(")","").replace("Despesas ",""));
    const dataSai=meses.map(m=>totaisDoMes(m).saidas);
    const dataEnt=meses.map(m=>totaisDoMes(m).entradas);
    const dataSaldo=meses.map(m=>totaisDoMes(m).saldo);

    charts.linhas=novoChart(canvas,{
      type:"line",
      data:{
        labels,
        datasets:[
          {
            label:"Entradas",
            data:dataEnt,
            borderColor:"#16803d",
            backgroundColor:"rgba(22,128,61,.07)",
            borderWidth:2.25,
            pointBackgroundColor:"#16803d",
            pointRadius:4,
            pointHoverRadius:6,
            tension:.35, fill:true,
          },
          {
            label:"Saídas",
            data:dataSai,
            borderColor:"#c0272d",
            backgroundColor:"rgba(192,39,45,.05)",
            borderWidth:2.25,
            pointBackgroundColor:"#c0272d",
            pointRadius:4,
            pointHoverRadius:6,
            tension:.35, fill:true,
          },
          {
            label:"Saldo",
            data:dataSaldo,
            borderColor:"#1d4ed8",
            backgroundColor:"rgba(29,78,216,.04)",
            borderWidth:1.75,
            pointBackgroundColor:"#1d4ed8",
            pointRadius:3.5,
            pointHoverRadius:5.5,
            tension:.35, fill:false,
            borderDash:[5,4],
          },
        ]
      },
      options:{
        responsive:true, maintainAspectRatio:false,
        animation:{duration:900,easing:"easeOutQuart"},
        interaction:{mode:"index",intersect:false},
        plugins:{
          legend:{
            display:true,
            position:"top",
            labels:{
              usePointStyle:true, pointStyleWidth:10,
              font:{size:12,weight:"600"},
              color:"#475569", padding:20,
            }
          },
          tooltip:{
            backgroundColor:"#1e293b",
            titleColor:"#f8fafc",
            bodyColor:"#cbd5e1",
            padding:12,
            callbacks:{
              label:ctx=>` ${ctx.dataset.label}: ${fBRL(ctx.raw)}`
            }
          }
        },
        scales:{
          x:{
            grid:{color:"rgba(0,0,0,.04)"},
            ticks:{font:{size:11,weight:"600"},color:"#94a3b8"},
          },
          y:{
            grid:{color:"rgba(0,0,0,.04)"},
            ticks:{
              font:{size:11},color:"#94a3b8",
              callback:v=>fK(v)
            },
            beginAtZero:true,
          }
        },
        onClick:(e,els)=>{
          if(els.length>0){
            const idx=els[0].index;
            $("mesSelect").value=meses[idx];
            trocarMes();
          }
        },
        onHover:(e,els)=>{ canvas.style.cursor=els.length?"pointer":"default"; }
      }
    });
  },120);
}

// Texto vindo das planilhas nunca entra no HTML sem escapar.
function escHtml(t){ return String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
// Endereço de link vindo do banco: só aceita http(s); qualquer outra coisa (ex.: javascript:) vira "#"
function urlSegura(u){ const t=String(u==null?"":u).trim(); return /^https?:\/\//i.test(t) ? escHtml(t) : "#"; }

