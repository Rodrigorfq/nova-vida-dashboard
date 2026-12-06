// ─── ÍCONES: um só estilo (traço de 1,8 px, cantos arredondados) para menu e cartões ───
const ICONES = {
  home:'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  recibo:'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  usuario:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  equipe:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  barras:'<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
  painel:'<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  entrada:'<circle cx="12" cy="12" r="10"/><path d="M12 8v8"/><path d="m8 12 4 4 4-4"/>',
  saida:'<circle cx="12" cy="12" r="10"/><path d="m16 12-4-4-4 4"/><path d="M12 16V8"/>',
  balanca:'<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  igreja:'<path d="m18 7 4 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9l4-2"/><path d="M14 22v-4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v4"/><path d="M18 22V5l-6-3-6 3v17"/><path d="M12 7v5"/><path d="M10 9h4"/>',
  mais:'<path d="M5 12h14"/><path d="M12 5v14"/>',
  lista:'<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
  pino:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  alta:'<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  carteira:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  presente:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  trofeu:'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  celular:'<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  sino:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  nota:'<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  pasta:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  certo:'<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
  sol:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  alerta:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  cadeado:'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  email:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  relogio:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  lampada:'<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  repetir:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  cartao:'<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
  clipe:'<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  lixeira:'<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  fechar:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  faiscas:'<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  enviar:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  mensagem:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  busca:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  imagem:'<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  atualizar:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  baixar:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  arquivo:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  editar:'<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  config:'<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  raio:'<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  calendario:'<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>'
};
function icoT(nome, t){ return ico(nome,t).replace('class="ico"','class="ico ico-i"'); }
function ico(nome, t){ t=t||16; return '<svg class="ico" width="'+t+'" height="'+t+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONES[nome]||"")+'</svg>'; }

// Menu lateral: cada ano abre e fecha sozinho (sem mudar de página); só clicar numa área leva até ela.
function pintarMenuAnos(){
  const box = $("navAnos"); if(!box) return;
  const hoje = new Date().getFullYear();
  box.innerHTML = anosDoInicio().map(a=>{
    const aberto = MENU_ANO_ABERTO===a;
    const itens = SUB_ABAS.map(([aba,icone,cor,rotulo])=>{
      const ativo = TELA==="ano" && ANO===a && (ABA===aba || (aba==="geral" && ABA==="relatorio"));
      const marca = `<span class="nav-icon"${cor?` style="color:${cor}"`:""}>${ico(icone,16)}</span>`;
      return `<div class="nav-item nav-sub${ativo?" active":""}" data-aba="${aba}" onclick="irParaAnoAba(${a},'${aba}')">${marca}${rotulo}</div>`;
    }).join("");
    return `<div class="nav-ano${aberto?" aberto":""}" data-ano="${a}">
      <div class="nav-item nav-ano-head" role="button" tabindex="0" aria-expanded="${aberto}" onclick="alternarAnoMenu(${a})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();alternarAnoMenu(${a});}"><span class="nav-icon chev">›</span> ${a}${a===hoje?'<span class="nav-pill">atual</span>':""}</div>
      <div class="nav-ano-sub"><div>${itens}</div></div></div>`;
  }).join("");
}
function alternarAnoMenu(a){
  MENU_ANO_ABERTO = MENU_ANO_ABERTO===a ? null : a;
  document.querySelectorAll(".nav-ano").forEach(n=>{
    const ab = Number(n.dataset.ano)===MENU_ANO_ABERTO;
    n.classList.toggle("aberto",ab); n.querySelector(".nav-ano-head").setAttribute("aria-expanded",ab);
  });
}

// Mostra/esconde o que depende de onde você está (menu, botão Excel, seletor de mês...).
function ajustarTela(){
  const home = TELA==="home", noAno = TELA==="ano", comp = TELA==="comprov", equipe = TELA==="equipe", contas = TELA==="contas", envel = TELA==="envelopes";
  document.body.dataset.tela = TELA;
  pintarMenuAnos();
  $("navInicio").className = "nav-item"+(home?" active":"");
  $("navComprov").className = "nav-item"+(comp?" active":"");
  $("navEquipe").className = "nav-item"+(equipe?" active":"");
  $("navContas").className = "nav-item"+(contas?" active":"");
  $("navEnvelopes").className = "nav-item"+(envel?" active":"");
  $("voltarBtn").style.display = noAno ? "" : "none";
  $("anoChip").style.display = noAno ? "" : "none";
  $("anoChip").textContent = ANO; $("voltarAno").textContent = ANO;
  $("xlsxBtn").style.display = noAno ? "" : "none";
  $("mesSelect").style.display = (noAno && ABAS_COM_MES.includes(ABA)) ? "" : "none";
  const t = TITULOS[home ? "inicio" : comp ? "comprov" : equipe ? "equipe" : contas ? "contas" : envel ? "envelopes" : ABA] || TITULOS.inicio;
  $("topbarTitle").textContent = t[0]; $("topbarSub").textContent = t[1];
}

function irParaInicio(){
  toggleSidebar(false);
  rolarParaTopo(); TELA="home"; ABA="inicio"; DRILL={level:0,cat:null,desc:null};
  carregarInicio();
}
// Abre um ano numa área específica (por padrão, a Visão do Ano). Se o ano já está carregado, só troca de tela.
function abrirAno(ano, aba){
  aba = aba || "ano";
  MENU_ANO_ABERTO = ano; DRILL={level:0,cat:null,desc:null};
  if(ANO===ano && ANO_CARREGADO===ano){ rolarParaTopo(); TELA="ano"; ABA=aba; render(); return; }
  rolarParaTopo(); ANO=ano; MES=""; TELA="ano"; ABA=aba; ANO_CARREGADO=null;
  RES=[]; CONF=[]; DD={}; DE={}; DF={};
  carregarTudo();
}
// Trocar de tela começa sempre do topo (senão, quem rolou para tocar num card abre a próxima tela já rolada).
function rolarParaTopo(){ try{ window.scrollTo(0,0); const m=document.querySelector(".main-content"); if(m) m.scrollTop=0; }catch(e){} }
function irParaAnoAba(ano, aba){ toggleSidebar(false); abrirAno(ano, aba); }

// Comprovantes: fica fora dos anos; o ano e o mês são escolhidos dentro da própria tela.
function anoPadrao(){
  const hoje = new Date().getFullYear(), anos = anosDoInicio();
  return anos.includes(hoje) ? hoje : anos[0];
}
function abrirComprov(){
  toggleSidebar(false);
  rolarParaTopo(); TELA="comprov"; ABA="comprov";
  if(ANO===null || ANO===undefined) ANO = anoPadrao();
  if(ANO_CARREGADO!==ANO){ carregarTudo(); } else { render(); }
}
function abrirEquipe(){
  if(!SOU_ADMIN()) return;
  toggleSidebar(false);
  rolarParaTopo(); TELA="equipe"; ABA="equipe";
  render();
}
function abrirMes(m){
  const chave="Despesas "+MESES_NOME[m-1];
  if(DD[chave]) MES=chave;
  $("mesSelect").value=MES;
  trocarAba("geral");
}

// Tela inicial: só descobre quais anos existem e o total de cada um. Os dados completos só vêm ao abrir um ano.
async function carregarInicio(){
  ajustarTela();
  $("pageBody").innerHTML='<div class="loading-state"><div class="loader"></div><p class="loader-text">Carregando...</p></div>';
  try{
    ANOS = await carregarAnos();
    const porAno = {};
    try{
      (await dbGetTudo("resumo_mensal?select=ano,mes,entradas,saidas&order=ano,mes")).forEach(r=>{ (porAno[r.ano]=porAno[r.ano]||[]).push(r); });
    }catch(e){ if(e.message==="sessao_expirada") throw e; }
    INICIO = { porAno, comp:null };
    Object.keys(porAno).forEach(a=>{ MESES_COM_MOVIMENTO[a] = porAno[a].map(r=>r.mes); });
    try{                                    // fechamentos de todos os anos, só para o alerta de fechamento pendente
      const f = {}; (await dbGetTudo("conferencia_mensal?select=ano,mes,saldo_real&order=ano,mes")).forEach(c=>{ if(c.saldo_real!=null) (f[c.ano]=f[c.ano]||[]).push(c.mes); });
      FECH_ANOS = f;
    }catch(e){ if(e.message==="sessao_expirada") throw e; }
    try{                                    // resumo para o card de Comprovantes: despesas do último mês com lançamentos
      const anosComDados = Object.keys(porAno).map(Number).sort((x,y)=>y-x);
      if(anosComDados.length){
        const ano = anosComDados[0], mes = porAno[ano][porAno[ano].length-1].mes;
        const linhas = await dbGetTudo(`saidas?select=comprovante_url&ano=eq.${ano}&mes=eq.${mes}&excluido_em=is.null&order=codigo`);
        INICIO.comp = { ano, mes, total:linhas.length, com:linhas.filter(l=>String(l.comprovante_url||"").trim()).length };
      }
    }catch(e){ if(e.message==="sessao_expirada") throw e; }
    render();
  }catch(err){
    if(err.message==="sessao_expirada"){ sessaoGravar(null); location.reload(); return; }
    $("pageBody").innerHTML=`<div class="error-state"><p class="error-title">Erro ao carregar</p><p class="error-text">${escHtml(err.message)}</p><button class="topbar-btn" onclick="carregarInicio()">${icoT("atualizar",14)}Tentar de novo</button></div>`;
  }
}

function saudacao(){ const h=new Date().getHours(); return h<5 ? "Boa noite" : h<12 ? "Bom dia" : h<18 ? "Boa tarde" : "Boa noite"; }
function primeiroNome(n){ return String(n||"").trim().split(/\s+/)[0] || ""; }
function anosDoInicio(){
  const set = new Set(ANOS), hoje = new Date().getFullYear();
  if(!set.size || hoje > Math.max(...set)) set.add(hoje);
  return [...set].sort((a,b)=>b-a);
}

function cardAno(a){
  const rs = INICIO.porAno[a] || [];
  const tE = r2(rs.reduce((s,r)=>s+Number(r.entradas),0)), tS = r2(rs.reduce((s,r)=>s+Number(r.saidas),0)), res = r2(tE-tS);
  const b = document.createElement("button");
  b.type="button"; b.className="ano-card fade-in"; b.dataset.ano=a; b.setAttribute("aria-label","Abrir o ano "+a);
  b.onclick = ()=>abrirAno(a);
  const atual = a===new Date().getFullYear();
  let miolo;
  if(rs.length){
    const m1 = MESES_NOME[rs[0].mes-1].slice(0,3), m2 = MESES_NOME[rs[rs.length-1].mes-1].slice(0,3);
    miolo = `<div class="ano-linhas">
        <div class="ano-linha"><span>Entradas</span><span class="ano-val pos">${fBRL(tE)}</span></div>
        <div class="ano-linha"><span>Saídas</span><span class="ano-val neg">${fBRL(tS)}</span></div>
        <div class="ano-linha"><span>Resultado</span><span class="ano-val ${res>=0?"blue":"neg"}">${fBRL(res)}</span></div>
      </div>
      <div class="ano-foot"><span>${rs.length} ${rs.length===1?"mês":"meses"} · ${m1===m2?m1:m1+"–"+m2}</span><span class="ano-abrir">Abrir →</span></div>`;
  } else {
    miolo = `<p class="ano-vazio">Sem lançamentos ainda</p><div class="ano-foot"><span></span><span class="ano-abrir">Abrir →</span></div>`;
  }
  b.innerHTML = `<div class="ano-head"><span class="ano-num">${a}</span>${atual?'<span class="ano-badge">Ano atual</span>':""}</div>${miolo}`;
  return b;
}

function cardComprovantesInicio(){
  const c = INICIO.comp;
  const b = document.createElement("button");
  b.type="button"; b.className="ano-card fade-in"; b.id="cardComprovInicio"; b.setAttribute("aria-label","Abrir os comprovantes");
  b.onclick = ()=>abrirComprov();
  let prog = '<p class="comp-home-txt">Sem despesas lançadas ainda.</p>';
  if(c && c.total){
    const pct = Math.round(c.com/c.total*100);
    prog = `<p class="comp-home-txt"><b>${MESES_NOME[c.mes-1]}/${c.ano}:</b> ${c.com} de ${c.total} despesas com comprovante (${pct}%)</p>
      <div class="comp-prog" aria-hidden="true"><span style="width:${pct}%"></span></div>`;
  }
  b.innerHTML = `<div class="ano-head"><span class="ano-num" style="font-size:22px;letter-spacing:-.4px">Comprovantes</span><span class="ano-badge" id="homeCompBadge" style="display:none"></span></div>
    <div class="ano-linhas">
      <div class="ano-linha"><span>Aguardando revisão</span><span id="homeCompPend" style="color:var(--navy);font-weight:800;font-variant-numeric:tabular-nums">…</span></div>
      ${prog}
    </div>
    <div class="ano-foot"><span>Independe do ano e do mês</span><span class="ano-abrir">Abrir →</span></div>`;
  return b;
}
// ── EQUIPE (só administrador): quem entra no painel e com qual papel ──
let EQUIPE = [], EQ_EDITANDO = null;
const DESC_PAPEL = {
  admin:    "Faz tudo: lança, corrige e exclui; fecha o mês; cuida da folha; abre o ano; cadastra os acessos.",
  lancador: "Lança e corrige despesas e entradas. Não exclui nada, não mexe em mês já fechado, na folha, no fechamento nem nos acessos. Tudo fica no histórico com o nome de quem mexeu.",
  leitura:  "Só vê o painel (resumos, gráficos, relatórios e comprovantes)."
};
function renderEquipe(el){
  const box = div("fade-in");
  box.innerHTML = `
    <div style="margin-bottom:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:space-between">
      <div>
        <p style="font-size:18px;font-weight:800;color:var(--navy)">Acessos</p>
        <p style="font-size:13px;color:var(--muted);margin-top:2px">Quem pode entrar no painel e o que cada pessoa pode fazer.</p>
      </div>
      <button class="topbar-btn ativo" id="btnEquipeNova" onclick="abrirEquipeModal()">${icoT("mais",14)}Adicionar pessoa</button>
    </div>
    <div id="equipeLista"><div class="loading-state"><div class="loader"></div><p class="loader-text">Carregando...</p></div></div>
    <div class="section-hdr" style="margin-top:22px"><div><p class="section-title">Como dar acesso a uma pessoa nova</p></div></div>
    <ol style="font-size:13px;color:var(--text);line-height:1.8;padding-left:20px;margin:0">
      <li>No Supabase, abra <b>Authentication → Users → Add user</b>, digite o e-mail e uma senha e marque <b>Auto Confirm User</b>.</li>
      <li>Aqui, clique em <b>${icoT("mais",14)}Adicionar pessoa</b> com o <b>mesmo e-mail</b> e escolha o que ela pode fazer.</li>
      <li>Passe o e-mail e a senha para a pessoa. No primeiro acesso ela pode trocar a senha pelo cadeado, no canto do menu.</li>
    </ol>
    <p style="font-size:12px;color:var(--muted);margin-top:10px">Para tirar o acesso de alguém, edite a pessoa e desmarque <b>Pode entrar no painel</b>: ninguém é apagado e o histórico continua.</p>`;
  el.appendChild(box);
  carregarEquipe();
}
async function carregarEquipe(){
  const lista = $("equipeLista");
  try{
    EQUIPE = await dbEscrever("POST", "rpc/listar_equipe", {}, "return=representation");
    if(!Array.isArray(EQUIPE)) EQUIPE = [];
  }catch(e){
    if(lista) lista.innerHTML = `<div class="error-state"><p class="error-title">Não consegui carregar os acessos</p><p class="error-text">${/does not exist|Could not find|404|PGRST202/i.test((e.message||"")+" "+e.status) ? "O banco ainda não tem a parte da equipe. Rode o arquivo <b>migracao_lancador.sql</b> no Supabase (SQL Editor)." : escHtml(e.message||"erro")}</p></div>`;
    return;
  }
  if(!lista) return;
  const eu = (USUARIO&&USUARIO.email||"").toLowerCase();
  const linhas = EQUIPE.map(u=>{
    const sou = u.email===eu;
    const chip = u.ativo ? `<span class="kpi-badge ${u.papel==="admin"?"kpi-badge-blue":""}">${ROTULO_PAPEL[u.papel]||u.papel}</span>` : '<span class="kpi-badge" style="background:#eee;color:#777">Sem acesso</span>';
    return `<tr data-email="${escHtml(u.email)}" style="${u.ativo?"":"opacity:.6"}">
      <td><span class="td-bold">${escHtml(u.nome)}</span>${sou?' <span class="kpi-badge kpi-badge-blue" style="margin-left:6px">você</span>':""}<div style="font-size:12px;color:var(--muted)">${escHtml(u.email)}</div></td>
      <td>${chip}</td>
      <td class="td-right"><button class="topbar-btn eq-edit" onclick="abrirEquipeModal('${escHtml(u.email)}')">${icoT("editar",14)}Editar</button></td></tr>`;
  }).join("");
  lista.innerHTML = `<div class="table-card" style="overflow-x:auto"><table><thead><tr><th>Pessoa</th><th>O que pode fazer</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>`;
}
function equipePapelMudou(){ $("eqDescPapel").textContent = DESC_PAPEL[$("eqPapel").value]||""; }
function abrirEquipeModal(email){
  if(!SOU_ADMIN()) return;
  const u = email ? EQUIPE.find(x=>x.email===email) : null;
  EQ_EDITANDO = u ? u.email : null;
  const sou = !!u && u.email===(USUARIO&&USUARIO.email||"").toLowerCase();
  $("eqTitulo").textContent = u ? "Alterar pessoa" : "Adicionar pessoa";
  $("eqEmail").value = u ? u.email : ""; $("eqEmail").readOnly = !!u;
  $("eqNome").value = u ? u.nome : ""; $("eqPapel").value = u ? u.papel : "lancador";
  $("eqAtivo").checked = u ? u.ativo : true;
  $("eqPapel").disabled = sou; $("eqAtivo").disabled = sou;
  ["eqEmail","eqNome"].forEach(id=>$(id).classList.remove("erro"));
  $("eqMsg").style.color = "var(--saida)"; $("eqMsg").textContent = sou ? "Este é o seu acesso: você não pode tirar o seu próprio papel de administrador." : "";
  $("eqSalvar").disabled = false; $("eqSalvar").textContent = "Salvar";
  equipePapelMudou();
  $("equipeModal").style.display = "flex"; $("equipeModal").scrollTop = 0;
  setTimeout(()=>$(u?"eqNome":"eqEmail").focus(), 30);
}
function fecharEquipeModal(){ $("equipeModal").style.display = "none"; EQ_EDITANDO = null; }
async function salvarEquipePessoa(){
  const msg = $("eqMsg"); msg.style.color = "var(--saida)"; msg.textContent = "";
  ["eqEmail","eqNome"].forEach(id=>$(id).classList.remove("erro"));
  const email = $("eqEmail").value.trim().toLowerCase(), nome = $("eqNome").value.trim().replace(/\s+/g," ");
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length>120){ $("eqEmail").classList.add("erro"); msg.textContent = "Informe um e-mail válido."; return; }
  if(!nome || nome.length>60){ $("eqNome").classList.add("erro"); msg.textContent = "Informe o nome (até 60 letras)."; return; }
  const btn = $("eqSalvar"); btn.disabled = true; btn.textContent = "Salvando...";
  try{
    const r = await dbEscrever("POST", "rpc/salvar_usuario", {p:{email, nome, papel:$("eqPapel").value, ativo:$("eqAtivo").checked}}, "return=representation");
    if(!r || !r.email) throw new Error("O banco não confirmou o cadastro.");
    fecharEquipeModal();
    await carregarEquipe();
    mostrarToast(r.novo ? "✅ "+r.nome+" cadastrada. Agora crie o usuário e a senha dela no Supabase (Authentication → Users), com este mesmo e-mail." : "✅ Alterações de "+r.nome+" salvas.", false, r.novo?9000:4500);
  }catch(e){
    btn.disabled = false; btn.textContent = "Salvar";
    msg.textContent = e.message==="sessao_expirada" ? "Sessão expirada. Entre de novo." : (e instanceof TypeError ? "Sem conexão. Tente de novo." : (/does not exist|Could not find|PGRST202/i.test(e.message)?"O banco ainda não tem a parte da equipe. Rode o arquivo migracao_lancador.sql no Supabase.":e.message));
  }
}

// ── ABRIR UM ANO NOVO (só administrador) ──
// Oferece "Abrir o ano 2027" a partir de setembro do ano anterior; a partir de janeiro o ano novo já aparece sozinho.
function proximoAnoParaAbrir(){
  if(!SOU_ADMIN()) return null;
  const hoje = new Date(), prox = Math.max(...anosDoInicio())+1;
  if(prox > hoje.getFullYear()+1) return null;
  if(prox === hoje.getFullYear()+1 && hoje.getMonth() < 8) return null;
  return prox;
}
function cardAbrirAno(a){
  const b = document.createElement("button");
  b.type="button"; b.className="ano-card fade-in"; b.id="cardAbrirAno"; b.dataset.ano=a; b.setAttribute("aria-label","Abrir o ano "+a);
  b.style.borderStyle = "dashed";
  b.onclick = ()=>abrirAnoNovo(a);
  b.innerHTML = `<div class="ano-head"><span class="ano-num">${icoT("mais",14)}${a}</span><span class="ano-badge">Ano novo</span></div>
    <p class="ano-vazio">Cria as pastas dos comprovantes no Drive e deixa a folha pronta.</p>
    <div class="ano-foot"><span></span><span class="ano-abrir">Abrir o ano →</span></div>`;
  return b;
}
async function abrirAnoNovo(ano){
  if(!SOU_ADMIN()) return;
  $("aamAno").value = ano;
  $("aamTitulo").textContent = "Abrir o ano "+ano;
  ["aamAl","aamTr"].forEach(id=>{ $(id).classList.remove("erro"); $(id).value = ""; });
  $("aamMsg").textContent = ""; $("aamAviso").innerHTML = ""; $("aamDica").textContent = "";
  const bt = $("aamAbrir"); bt.disabled = false; bt.textContent = "Abrir o ano "+ano;
  $("anoAbrirModal").style.display = "flex";
  if(!Object.keys(PARAM_FOLHA).length){ try{ await buscarParamsDias(); }catch(e){} }
  const ant = Object.keys(PARAM_FOLHA).map(Number).filter(y=>y<=ano).sort((x,y)=>y-x)[0];
  if(PARAM_FOLHA[ano]){ $("aamAl").value = numBR(PARAM_FOLHA[ano].al); $("aamTr").value = numBR(PARAM_FOLHA[ano].tr); $("aamDica").textContent = "Estes são os valores já guardados para "+ano+"."; }
  else if(ant){ $("aamAl").value = numBR(PARAM_FOLHA[ant].al); $("aamTr").value = numBR(PARAM_FOLHA[ant].tr); $("aamDica").textContent = "Começamos com os valores de "+ant+". Se mudaram, é só corrigir aqui."; }
  else $("aamDica").textContent = "Informe quanto a igreja paga por dia trabalhado.";
  if(!FOLHA_SQL) $("aamAviso").innerHTML = '<span style="color:#a3620a">'+icoT("alerta",14)+'O banco ainda não tem as tabelas da folha (arquivo migracao_folha_painel.sql). Os valores não serão guardados agora; as pastas do Drive serão criadas normalmente.</span>';
  // lembra o ponto de partida: o saldo de dezembro do ano anterior vira o saldo inicial de janeiro
  try{
    const dez = await dbGet(`conferencia_mensal?select=saldo_real&ano=eq.${ano-1}&mes=eq.12&limit=1`);
    const h = dez && dez.length ? `<span style="color:#16803d">✓ O fechamento de dezembro de ${ano-1} já foi lançado: ele é o ponto de partida de janeiro de ${ano}.</span>`
                                : `<span style="color:#a3620a">${icoT("alerta",14)}Falta o <b>Fechamento de dezembro de ${ano-1}</b> (lance no fim do mês, em Conferência). É ele que passa o saldo para janeiro de ${ano}.</span>`;
    $("aamAviso").insertAdjacentHTML("beforeend", (FOLHA_SQL?"":"<br>")+h);
  }catch(e){}
  setTimeout(()=>$("aamAl").focus(), 30);
}
function fecharAnoNovo(){ $("anoAbrirModal").style.display = "none"; }
async function confirmarAbrirAno(){
  const msg = $("aamMsg"); msg.style.color = "var(--saida)"; msg.textContent = "";
  ["aamAl","aamTr"].forEach(id=>$(id).classList.remove("erro"));
  const ano = +$("aamAno").value, al = parseValorBR($("aamAl").value), tr = parseValorBR($("aamTr").value);
  if(isNaN(al) || al<0 || al>=1e6){ $("aamAl").classList.add("erro"); msg.textContent = "Informe o valor por dia da alimentação (ex.: 32,00)."; return; }
  if(isNaN(tr) || tr<0 || tr>=1e6){ $("aamTr").classList.add("erro"); msg.textContent = "Informe o valor por dia do transporte (ex.: 14,70)."; return; }
  const btn = $("aamAbrir"); btn.disabled = true; btn.textContent = "Abrindo...";
  const avisos = [];
  // 1) valores da folha (é também o que faz o ano continuar aparecendo na lista depois de recarregar)
  if(FOLHA_SQL){
    try{
      await dbEscrever("POST", "rpc/salvar_parametros_folha", {p:{ano, valor_dia_alimentacao:al, valor_dia_transporte:tr}}, "return=representation");
      PARAM_FOLHA[ano] = { al, tr };
    }catch(e){
      btn.disabled = false; btn.textContent = "Abrir o ano "+ano;
      msg.textContent = folhaErroTexto(e); return;
    }
  }
  // 2) pastas no Drive (se falhar, o ano abre mesmo assim: as pastas também são criadas sozinhas no primeiro comprovante)
  let pastas = null;
  try{
    const r = await comprovFetch(URL_COMPROV, {method:"POST", body:JSON.stringify({acao:"preparar_ano", ano})});
    const j = await r.json();
    if(j && j.ok) pastas = j;
    else avisos.push(/n[ãa]o reconhecida/i.test(j && j.erro || "") ? "o Apps Script de Comprovantes ainda não foi atualizado (Implantar → Gerenciar implantações → Nova versão)" : ((j && j.erro) || "o Drive não respondeu"));
  }catch(e){ avisos.push("sem conexão com o Drive"); }
  if(!ANOS.includes(ano)) ANOS = [ano, ...ANOS].sort((x,y)=>y-x);
  fecharAnoNovo();
  let t = "✅ Ano "+ano+" aberto.";
  if(pastas) t += pastas.criadas.length ? " Pastas criadas no Drive." : " As pastas do Drive já existiam.";
  if(avisos.length) t += " ⚠️ Não consegui criar as pastas no Drive agora ("+avisos[0]+"); elas serão criadas sozinhas no primeiro comprovante.";
  mostrarToast(t, avisos.length>0, avisos.length?9000:5000);
  abrirAno(ano);
}

// Quantos comprovantes enviados pelo celular esperam revisão (vem do Drive; se falhar, mostra "—").
async function carregarPendentesInicio(){
  const el = document.getElementById("homeCompPend"); if(!el) return;
  try{
    const res = await comprovFetch(URL_COMPROV + "?acao=listar_pendentes&t=" + Date.now(), {method:"GET", redirect:"follow"});
    const j = await res.json(); if(j.erro) throw new Error(j.erro);
    const n = (j.pendentes||[]).length;
    const e2 = document.getElementById("homeCompPend"); if(!e2) return;
    e2.textContent = String(n);
    const bd = document.getElementById("homeCompBadge");
    if(bd && n>0){ bd.textContent = n===1 ? "1 para revisar" : n+" para revisar"; bd.className = "ano-badge alerta"; bd.style.display = ""; }
  }catch(e){ const e2 = document.getElementById("homeCompPend"); if(e2) e2.textContent = "—"; }
}

function renderInicio(el){
  const banner = div("welcome fade-in");
  banner.innerHTML = `
    <div class="welcome-text">
      <h1 class="welcome-title">Seja bem-vindo ao financeiro da Igreja</h1>
      <p class="welcome-sub">Escolha um ano para começar.</p>
    </div>
    <img class="welcome-logo" src="${LOGOS["vertical-claro"]}" alt="ICNV-RM · Igreja Cristã Nova Vida · Rocha Miranda">`;
  el.appendChild(banner);
  { const av=avisoFechamento(); if(av){ av.style.marginTop="14px"; el.appendChild(av); } }
  const hdr = div("section-hdr fade-in");
  hdr.innerHTML = '<div><p class="section-title">Anos</p><p class="section-sub">Toque em um ano para abrir</p></div>';
  el.appendChild(hdr);
  const grid = div("ano-grid");
  anosDoInicio().forEach(a=>grid.appendChild(cardAno(a)));
  const proxAno = proximoAnoParaAbrir();
  if(proxAno) grid.appendChild(cardAbrirAno(proxAno));
  el.appendChild(grid);
  const hdr2 = div("section-hdr fade-in");
  hdr2.innerHTML = '<div><p class="section-title">Acesso rápido</p><p class="section-sub">Atalhos que não dependem de ano</p></div>';
  el.appendChild(hdr2);
  const grid2 = div("ano-grid");
  grid2.appendChild(cardComprovantesInicio());
  if(SOU_ADMIN()) grid2.appendChild(cardContasInicio());
  if(SOU_ADMIN()) grid2.appendChild(cardEnvelopesInicio());
  el.appendChild(grid2);
  carregarPendentesInicio();
  if(SOU_ADMIN()) carregarContasInicio();
  if(SOU_ADMIN()) carregarEnvelopesInicio();
}

// Visão do ano: o que você vê ao entrar num ano, antes de escolher um mês.
function renderVisaoAno(el){
  if(!RES.length){
    const adm = PODE_LANCAR();
    el.innerHTML=`<div class="error-state" id="anoVazio" style="border-color:var(--border,#e2e8f0)"><p class="error-title" style="color:var(--navy,#1a1a2e)">${ANO} ainda não tem lançamentos</p>
      <p class="error-text">${adm ? "Comece lançando a primeira entrada ou despesa. O resumo do ano aparece aqui assim que houver movimento. O saldo de dezembro de "+(ANO-1)+" passa sozinho para janeiro, desde que o Fechamento de dezembro tenha sido lançado." : "Quando houver entradas ou saídas neste ano, o resumo aparece aqui."}</p>
      ${adm ? '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px"><button class="topbar-btn ativo" id="btnVazioEntrada" onclick="abrirEntradaSemana()">'+icoT("mais",14)+'Lançar semana de entradas</button><button class="topbar-btn ativo" id="btnVazioDespesa" onclick="abrirDespesa()">'+icoT("mais",14)+'Nova despesa</button></div>' : ""}</div>`;
    return;
  }
  const tE = r2(RES.reduce((s,r)=>s+Number(r.entradas),0)), tS = r2(RES.reduce((s,r)=>s+Number(r.saidas),0)), res = r2(tE-tS);
  { const av=avisoFechamento(x=>x.ano===ANO); if(av) el.appendChild(av); }
  const nm = RES.length+(RES.length===1?" mês":" meses")+" com lançamentos";
  const hero = div("hero-finance fade-in");
  hero.innerHTML = `
    <div class="hero-card hc-entrada"><p class="hero-label">Entradas do ano</p><p class="hero-value">${fBRL(tE)}</p><p class="hero-sub">${nm}</p></div>
    <div class="hero-card hc-saida"><p class="hero-label">Saídas do ano</p><p class="hero-value">${fBRL(tS)}</p><p class="hero-sub">${nm}</p></div>
    <div class="hero-card ${res>=0?"hc-saldo-pos":"hc-saldo-neg"}"><p class="hero-label">Resultado do ano</p><p class="hero-value">${fBRL(res)}</p><p class="hero-sub">${res>=0?"Positivo ↑":"Negativo ↓"}</p></div>`;
  el.appendChild(hero);
  el.appendChild(notaSaldo("Resultado = entradas − saídas do ano. Salários e repasse à Catedral já estão nas saídas."));

  const sec = div("fade-in");
  sec.innerHTML = '<div class="section-hdr"><div><p class="section-title">Mês a mês</p><p class="section-sub">Toque em um mês para ver os detalhes</p></div></div>';
  const card = div("chart-card"); card.innerHTML = '<div style="height:260px"><canvas id="cAnoMeses"></canvas></div>';
  sec.appendChild(card); el.appendChild(sec);

  const sec2 = div("fade-in"); sec2.style.marginTop = "24px";
  const tbl = div("table-card"); tbl.style.overflowX = "auto";
  tbl.innerHTML = `<table><thead><tr><th>Mês</th><th class="td-right">Entradas</th><th class="td-right">Saídas</th><th class="td-right">Resultado</th><th class="td-right">Acumulado</th><th></th></tr></thead><tbody id="tblAno"></tbody></table>`;
  sec2.appendChild(tbl); el.appendChild(sec2);
  const tb = tbl.querySelector("#tblAno");
  RES.forEach(r=>{
    const sd = r2(Number(r.entradas)-Number(r.saidas));
    const tr = document.createElement("tr"); tr.className = "linha-mes"; tr.dataset.mes = r.mes;
    tr.onclick = ()=>abrirMes(r.mes);
    tr.innerHTML = `<td><span class="td-bold">${MESES_NOME[r.mes-1]}</span></td>
      <td class="td-right td-green">${fBRL(r.entradas)}</td><td class="td-right td-red">${fBRL(r.saidas)}</td>
      <td class="td-right ${sd>=0?"td-green":"td-red"}">${fBRL(sd)}</td>
      <td class="td-right td-blue">${fBRL(r.saldo_acumulado)}</td><td class="td-right"><span class="ir">Abrir →</span></td>`;
    tb.appendChild(tr);
  });
  rotularTabela(tbl.querySelector("table"));

  setTimeout(()=>{
    const canvas = document.getElementById("cAnoMeses"); if(!canvas) return;
    charts.anoMeses = novoChart(canvas,{
      type:"bar",
      data:{ labels:RES.map(r=>MESES_NOME[r.mes-1].slice(0,3)), datasets:[
        { label:"Entradas", data:RES.map(r=>Number(r.entradas)), backgroundColor:"#16803d", borderRadius:6, maxBarThickness:34 },
        { label:"Saídas",   data:RES.map(r=>Number(r.saidas)),   backgroundColor:"#c0272d", borderRadius:6, maxBarThickness:34 } ] },
      options:{
        responsive:true, maintainAspectRatio:false, animation:{duration:900,easing:"easeOutQuart"},
        interaction:{mode:"index",intersect:false},
        plugins:{ legend:{display:true,position:"top",labels:{usePointStyle:true,font:{size:12,weight:"600"},color:"#475569",padding:18}},
          tooltip:{backgroundColor:"#1e293b",titleColor:"#f8fafc",bodyColor:"#cbd5e1",padding:12,callbacks:{label:c=>` ${c.dataset.label}: ${fBRL(c.raw)}`}} },
        scales:{ x:{grid:{display:false},ticks:{font:{size:11,weight:"600"},color:"#94a3b8"}},
                 y:{grid:{color:"rgba(0,0,0,.04)"},ticks:{font:{size:11},color:"#94a3b8",callback:v=>fK(v)},beginAtZero:true} },
        onClick:(e,els)=>{ if(els.length) abrirMes(RES[els[0].index].mes); },
        onHover:(e,els)=>{ canvas.style.cursor = els.length ? "pointer" : "default"; }
      }
    });
  },120);
}

// Revelação suave: cada bloco aparece quando chega perto da tela, em vez de já estar lá.
let REVELADOR = null;
function revelar(){
  const els = [...document.querySelectorAll(".fade-in:not(.show)")];
  const reduz = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!("IntersectionObserver" in window) || reduz){ els.forEach(e=>e.classList.add("show")); return; }
  if(REVELADOR) REVELADOR.disconnect();
  REVELADOR = new IntersectionObserver(entradas=>{
    let i = 0;
    entradas.forEach(en=>{
      if(!en.isIntersecting) return;
      const t = en.target;
      t.style.transitionDelay = (i++*80)+"ms";
      t.classList.add("show");
      t.addEventListener("transitionend", ()=>{ t.style.transitionDelay=""; }, {once:true});
      REVELADOR.unobserve(t);
    });
  }, {threshold:.06, rootMargin:"0px 0px -5% 0px"});
  els.forEach(e=>REVELADOR.observe(e));
}

async function carregarTudo(){
  $("pageBody").innerHTML='<div class="loading-state"><div class="loader"></div><p class="loader-text">Carregando dados financeiros...</p></div>';
  try{
    if(ANO===null){
      ANOS = await carregarAnos();
      ANO = ANOS.length ? ANOS[0] : new Date().getFullYear();
      if(!ANOS.length) ANOS=[ANO];
    }
    const a = "ano=eq."+ANO;
    const [saidas, cats, entradas, semanas, folha, funcs, vales, resumo, saldos, _paramsDias, _dezAnt] = await Promise.all([
      dbGetTudo("saidas?select="+SAIDAS_CAMPOS+"&"+a+"&excluido_em=is.null&"+SAIDAS_ORDEM),
      dbGetTudo("categorias?select=nome_bruto,grupo&order=nome_bruto"),
      dbGetTudo("entradas?select=mes,semana,culto,tipo,valor&"+a+"&order=mes,semana,culto,tipo"),
      dbGetTudo("semanas?select=mes,semana,periodo,catedral_planilha,extra_planilha&"+a+"&order=mes,semana"),
      dbGetTudo("folha_mensal?select=funcionario_id,mes,salario,aux_alimentacao,transporte,total,vales,saldo,parte_13,ferias,ajuda&"+a+"&order=mes,funcionario_id"),
      buscarFuncionarios(),   // se o SQL novo ainda não rodou, cai para as colunas que existirem (e usa o padrão por nome)
      dbGetTudo("vales?select=funcionario_id,mes,data,valor&"+a+"&order=mes,data,id"),
      dbGetTudo("folha_resumo?select=mes,total_geral_planilha&"+a+"&order=mes"),
      carregarSaldos(),
      buscarParamsDias(),
      buscarFolhaDezAnterior(),
    ]);
    FUNCS = montarFuncs(funcs);
    RES = saldos.res; CONF = saldos.conf; INICIO_CONTROLE = saldos.inicio;
    DE = montarDE(entradas, semanas);
    DF = montarDF(folha, funcs, vales, resumo);
    DD = completarMeses(montarDD(saidas, cats));
    if(!Object.keys(DD).length){      // ano aberto e ainda vazio: oferece um mês (o atual, ou janeiro) para o primeiro lançamento
      const h = new Date(); DD["Despesas "+MESES_NOME[h.getFullYear()===ANO ? h.getMonth() : 0]] = {categorias:{},total:0};
    }
    const meses=Object.keys(DD);
    const sel=$("mesSelect"); sel.innerHTML="";
    meses.forEach(m=>{ const o=document.createElement("option"); o.value=m; o.textContent=m.replace("Despesas ",""); sel.appendChild(o); });
    if(!meses.includes(MES)) MES=meses[meses.length-1]||"";
    sel.value=MES;
    ANO_CARREGADO = ANO;
    render();
  }catch(err){
    if(err.message==="sessao_expirada"){ sessaoGravar(null); location.reload(); return; }
    $("pageBody").innerHTML=`<div class="error-state"><p class="error-title">Erro ao carregar</p><p class="error-text">${escHtml(err.message)}</p><button class="topbar-btn" onclick="carregarTudo()">${icoT("atualizar",14)}Tentar de novo</button></div>`;
  }
}

function trocarMes(){ MES=$("mesSelect").value; render(); }

function toggleSidebar(forcar){
  const sb=$("sidebar"); const ov=$("sidebarOverlay");
  const abrir = typeof forcar==="boolean" ? forcar : !sb.classList.contains("open");
  sb.classList.toggle("open", abrir);
  ov.classList.toggle("show", abrir);
}

function trocarAba(aba){
  if(aba==="comprov"){ abrirComprov(); return; }
  if(ANO===null || ANO_CARREGADO!==ANO) return;
  rolarParaTopo(); TELA="ano"; ABA=aba;
  toggleSidebar(false); // fecha o menu no mobile ao selecionar uma aba
  render();
}

