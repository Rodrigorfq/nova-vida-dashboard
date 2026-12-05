// ─── CONFERÊNCIA: o que era esperado × o que realmente existe ───
// Real = total em contas + espécie no último dia do mês (lançado no painel, sem reserva/ajuda controladas à mão).
// Esperado = real do fechamento anterior + resultado (entradas − saídas) dos meses desde então.
// Diferença = Real − Esperado: é quanto aquele mês "não fechou".
// O banco entrega a diferença pronta (variacao_no_mes); o esperado é Real − Diferença.
const TOLERANCIA_CONF = 1;   // até R$ 1,00 de diferença conta como "bate"
function situacaoConf(v){
  if(Math.abs(v)<=TOLERANCIA_CONF) return {txt:"bate", cls:"td-green"};
  return v>0 ? {txt:"sobra", cls:"td-blue"} : {txt:"falta", cls:"td-red"};
}
// ── Lançar / editar / remover Fechamento (só administrador; o banco confere de novo) ──
const SOU_ADMIN = () => !!(USUARIO && USUARIO.papel==="admin");
// Lançador = quem cobre as férias: lança e corrige despesas e entradas (não exclui, não mexe em mês fechado, folha, fechamento...). O banco confere de novo.
const PODE_LANCAR = () => !!(USUARIO && (USUARIO.papel==="admin" || USUARIO.papel==="lancador"));
const ROTULO_PAPEL = {admin:"Administrador", lancador:"Lançador", leitura:"Liderança"};
// Mês que já tem Fechamento lançado: só o administrador altera.
function mesFechadoNoAno(mes){ return CONF.some(c=>c.mes===Number(mes) && c.saldo_real!=null); }
function mesBloqueadoPraMim(mes, ano){ return !SOU_ADMIN() && (ano===undefined || ano===ANO) && mesFechadoNoAno(mes); }
const AVISO_MES_FECHADO = "Este mês já foi fechado: só o administrador pode alterar.";
function parseValorBR(s){
  let x = String(s==null?"":s).replace(/R\$|\s/g,"");
  if(!x) return NaN;
  if(x.includes(",")) x = x.replace(/\./g,"").replace(",",".");
  else if(/^-?\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g,"");
  return /^-?\d+(\.\d{1,2})?$/.test(x) ? Number(x) : NaN;
}
function fechamentoEsperado(mes){
  // mesmo cálculo da conferência: fechamento anterior (dentro do ano aberto) + resultado dos meses desde então
  const ant = CONF.filter(c=>c.mes<mes).pop();
  if(!ant) return null;
  let soma = 0; RES.forEach(r=>{ if(r.mes>ant.mes && r.mes<=mes) soma += r.saldo; });
  return Math.round((Number(ant.saldo_real)+soma)*100)/100;
}
function abrirFechamento(mes){
  if(!SOU_ADMIN()) return;
  if(!RES.length) return;
  const sel = $("fechMes"); sel.innerHTML = "";
  RES.forEach(r=>{ const o=document.createElement("option"); o.value=r.mes; o.textContent=MESES_NOME[r.mes-1]+" de "+ANO; sel.appendChild(o); });
  if(!mes){
    const sem = RES.find(r=>!CONF.some(c=>c.mes===r.mes));
    mes = (sem||RES[RES.length-1]).mes;
  }
  sel.value = String(mes);
  $("fechMsg").textContent = "";
  $("fechSalvar").disabled = false; $("fechSalvar").textContent = "Salvar fechamento";
  fechamentoMesMudou();
  $("fechModal").style.display = "flex";
  setTimeout(()=>$("fechValor").focus(), 30);
}
function fecharFechamento(){ $("fechModal").style.display = "none"; }
function fechamentoMesMudou(){
  const mes = Number($("fechMes").value);
  const c = CONF.find(x=>x.mes===mes);
  $("fechTitulo").textContent = c ? "Alterar fechamento" : "Lançar fechamento";
  $("fechValor").value = c ? String(Number(c.saldo_real).toFixed(2)).replace(".",",") : "";
  $("fechObs").value = c && c.observacao ? c.observacao : "";
  $("fechRemover").style.display = c ? "" : "none";
  $("fechMsg").textContent = "";
  fechamentoPrevia();
}
function fechamentoPrevia(){
  const el = $("fechPrevia"); const mes = Number($("fechMes").value);
  const r = RES.find(x=>x.mes===mes);
  const v = parseValorBR($("fechValor").value);
  const esp = fechamentoEsperado(mes);
  let h = r ? `Resultado de ${MESES_NOME[mes-1]}: <b>${fBRL(r.saldo)}</b>` : "";
  if(esp!==null){
    h += ` · Esperado: <b>${fBRL(esp)}</b>`;
    if(!isNaN(v)){
      const d = Math.round((v-esp)*100)/100, s = situacaoConf(d);
      h += `<br>Diferença: <b>${fBRL(d)}</b> — ${s.txt==="bate"?"bate ✓":s.txt==="falta"?"faltou dinheiro ↓":"sobrou dinheiro ↑"}`;
    }
  } else {
    h += `<br>${CONF.length?"":"Este será o <b>ponto de partida</b> da conferência. "}O esperado é calculado depois de salvar.`;
  }
  el.innerHTML = h;
}
async function salvarFechamento(){
  const msg = $("fechMsg"); msg.style.color = "var(--saida)";
  const mes = Number($("fechMes").value), valor = parseValorBR($("fechValor").value);
  if(!mes || !RES.some(r=>r.mes===mes)){ msg.textContent = "Escolha o mês."; return; }
  if(isNaN(valor)){ msg.textContent = "Digite o saldo real em números. Ex.: 12.345,67"; $("fechValor").focus(); return; }
  if(Math.abs(valor) >= 1e9){ msg.textContent = "Esse valor parece grande demais. Confira."; return; }
  const btn = $("fechSalvar"); btn.disabled = true; btn.textContent = "Salvando...";
  try{
    const obs = $("fechObs").value.trim().slice(0,500);
    const linhas = await dbEscrever("POST", "fechamentos?on_conflict=igreja_id,ano,mes",
      {igreja_id:USUARIO.igreja_id, ano:ANO, mes:mes, saldo_real:valor, observacao:obs||null},
      "resolution=merge-duplicates,return=representation");
    if(!linhas.length) throw new Error("negado");
    const sd = await carregarSaldos(); RES = sd.res; CONF = sd.conf; INICIO_CONTROLE = sd.inicio;
    fecharFechamento(); render();
    const c = CONF.find(x=>x.mes===mes);
    let txt = "✅ Fechamento de "+MESES_NOME[mes-1]+" salvo";
    if(c && c.primeiro_fechamento) txt += " — ponto de partida da conferência.";
    else if(c){ const s = situacaoConf(c.variacao_no_mes); txt += " — esperado "+fBRL(Math.round((c.saldo_real-c.variacao_no_mes)*100)/100)+", diferença "+fBRL(c.variacao_no_mes)+(s.txt==="bate"?" (bate ✓)":s.txt==="falta"?" (faltou dinheiro)":" (sobrou dinheiro)"); }
    mostrarToast(txt, false, 6000);
  }catch(e){
    btn.disabled = false; btn.textContent = "Salvar fechamento";
    msg.textContent = (e.status===401||e.status===403||e.message==="negado") ? "Você não tem permissão para lançar fechamentos." :
                      e.message==="sessao_expirada" ? "Sessão expirada. Entre de novo." :
                      (e instanceof TypeError ? "Sem conexão. Tente de novo." : "Não foi possível salvar: "+e.message);
  }
}
async function removerFechamento(){
  const mes = Number($("fechMes").value), msg = $("fechMsg"); msg.style.color = "var(--saida)";
  if(!CONF.some(c=>c.mes===mes)) return;
  if(!confirm("Remover o fechamento de "+MESES_NOME[mes-1]+" de "+ANO+"? A conferência desse mês volta a ficar sem fechamento.")) return;
  try{
    const linhas = await dbEscrever("DELETE", "fechamentos?igreja_id=eq."+USUARIO.igreja_id+"&ano=eq."+ANO+"&mes=eq."+mes, undefined, "return=representation");
    if(!linhas.length) throw new Error("negado");
    const sd = await carregarSaldos(); RES = sd.res; CONF = sd.conf; INICIO_CONTROLE = sd.inicio;
    fecharFechamento(); render();
    mostrarToast("🗑️ Fechamento de "+MESES_NOME[mes-1]+" removido.", false, 4000);
  }catch(e){
    msg.textContent = (e.status===401||e.status===403||e.message==="negado") ? "Você não tem permissão para remover fechamentos." :
                      (e instanceof TypeError ? "Sem conexão. Tente de novo." : "Não foi possível remover: "+e.message);
  }
}
document.addEventListener("keydown", e=>{ if(e.key==="Escape" && $("fechModal") && $("fechModal").style.display==="flex") fecharFechamento(); });

function renderConferencia(el){
  if(!RES.length){
    el.innerHTML=`<div class="error-state"><p class="error-title">Sem dados de saldo em ${ANO}</p><p class="error-text">Quando houver entradas ou saídas a partir do início do controle, a conferência aparece aqui.</p></div>`;
    return;
  }
  const confPor = {}; CONF.forEach(c=>{ confPor[c.mes]=c; });
  const ult = CONF.length ? CONF[CONF.length-1] : null;
  const inicio = INICIO_CONTROLE ? MESES_NOME[parseInt(INICIO_CONTROLE.slice(5,7))-1]+"/"+INICIO_CONTROLE.slice(0,4) : null;
  const esperadoDe = c => Math.round((c.saldo_real - c.variacao_no_mes)*100)/100;

  { const av=avisoFechamento(x=>x.ano===ANO); if(av) el.appendChild(av); }
  const aviso=div("rel-banner fade-in");
  aviso.innerHTML=`<span>${icoT("balanca",14)}<b>Como ler:</b> ${SOU_ADMIN()?"clique em <b>"+icoT("mais",14)+"Lançar fechamento</b> e informe":"no fim de cada mês o administrador informa"} o <b>total em contas + espécie no último dia do mês</b> (sem o que você controla à mão). O <b>Esperado</b> é o total do fechamento anterior + o resultado dos meses desde então${inicio?` (o controle começa em <b>${inicio}</b>)`:""}. A <b>Diferença</b> é Real − Esperado: quanto aquele mês não fechou. O primeiro fechamento é só o <b>ponto de partida</b>.</span>`;
  el.appendChild(aviso);

  const hero=div("hero-finance fade-in"); hero.style.marginTop="16px";
  if(ult && !ult.primeiro_fechamento){
    const sit=situacaoConf(ult.variacao_no_mes);
    const classe = sit.txt==="bate" ? "hc-entrada" : sit.txt==="falta" ? "hc-saldo-neg" : "hc-saldo-pos";
    hero.innerHTML=`
      <div class="hero-card hc-entrada">
        <p class="hero-label">Saldo real informado</p>
        <p class="hero-value">${fBRL(ult.saldo_real)}</p>
        <p class="hero-sub">contas + espécie · ${MESES_NOME[ult.mes-1]}</p>
      </div>
      <div class="hero-card hc-saldo-pos">
        <p class="hero-label">Esperado pelo sistema</p>
        <p class="hero-value">${fBRL(esperadoDe(ult))}</p>
        <p class="hero-sub">fechamento anterior + resultado</p>
      </div>
      <div class="hero-card ${classe}">
        <p class="hero-label">Diferença do mês</p>
        <p class="hero-value">${fBRL(ult.variacao_no_mes)}</p>
        <p class="hero-sub">${sit.txt==="bate"?"Bate ✓":sit.txt==="falta"?"Faltou dinheiro ↓":"Sobrou dinheiro ↑"}</p>
      </div>`;
  } else if(ult){
    hero.innerHTML=`
      <div class="hero-card hc-entrada">
        <p class="hero-label">Saldo real informado</p>
        <p class="hero-value">${fBRL(ult.saldo_real)}</p>
        <p class="hero-sub">ponto de partida · ${MESES_NOME[ult.mes-1]}</p>
      </div>
      <div class="hero-card" style="border-left-color:var(--border)">
        <p class="hero-label">Próximo passo</p>
        <p class="hero-value" style="color:var(--muted);font-size:18px">Preencher o fechamento do mês seguinte</p>
        <p class="hero-sub">para comparar com o esperado</p>
      </div>`;
  } else {
    hero.innerHTML=`
      <div class="hero-card" style="border-left-color:var(--border)">
        <p class="hero-label">Saldo real informado</p>
        <p class="hero-value" style="color:var(--muted)">—</p>
        <p class="hero-sub">nenhum fechamento em ${ANO} ainda</p>
      </div>`;
  }
  el.appendChild(hero);

  const sec=div("fade-in"); sec.style.marginTop="20px";
  sec.innerHTML='<div class="section-hdr"><div><p class="section-title">Mês a mês</p><p class="section-sub">Cada linha mostra quanto aquele mês não fechou</p></div>'
    +(SOU_ADMIN()?'<button class="topbar-btn ativo" id="btnLancarFech" onclick="abrirFechamento()">'+icoT("mais",14)+'Lançar fechamento</button>':'')+'</div>';
  const card=div("table-card conf-tabela"); card.style.overflowX="auto";
  const linhas = RES.map(r=>{
    const c = confPor[r.mes];
    const nome = `<span class="td-bold">${MESES_NOME[r.mes-1]}</span>`
      + (c&&c.primeiro_fechamento?'<span class="kpi-badge kpi-badge-blue" style="margin-left:6px">ponto de partida</span>':"")
      + (c&&c.observacao?`<div style="font-size:11.5px;color:var(--muted);font-weight:400;margin-top:2px;white-space:normal;max-width:280px">${escHtml(c.observacao)}</div>`:"");
    const comum = `<td>${nome}</td><td class="td-right td-green">${fBRL(r.entradas)}</td><td class="td-right td-red">${fBRL(r.saidas)}</td>
      <td class="td-right ${r.saldo>=0?"td-green":"td-red"}">${fBRL(r.saldo)}</td>`;
    const acao = SOU_ADMIN() ? `<td class="td-right"><button class="topbar-btn fech-acao" data-mes="${r.mes}" onclick="abrirFechamento(${r.mes})" title="${c?"Alterar":"Lançar"} o fechamento de ${MESES_NOME[r.mes-1]}">${c?""+icoT("editar",14)+"Editar":""+icoT("mais",14)+"Lançar"}</button></td>` : "";
    if(!c) return `<tr>${comum}<td class="td-right" colspan="3" style="color:var(--muted);font-size:12px">sem fechamento</td>${acao}</tr>`;
    if(c.primeiro_fechamento) return `<tr>${comum}<td class="td-right" style="color:var(--muted)">—</td><td class="td-right td-green">${fBRL(c.saldo_real)}</td><td class="td-right" style="color:var(--muted)">—</td>${acao}</tr>`;
    const sit = situacaoConf(c.variacao_no_mes);
    return `<tr>${comum}<td class="td-right td-blue">${fBRL(esperadoDe(c))}</td><td class="td-right td-green">${fBRL(c.saldo_real)}</td><td class="td-right ${sit.cls}">${fBRL(c.variacao_no_mes)}</td>${acao}</tr>`;
  }).join("");
  card.innerHTML=`<table>
    <thead><tr>
      <th>Mês</th><th class="td-right">Entradas</th><th class="td-right">Saídas</th>
      <th class="td-right" title="Entradas − saídas do mês">Resultado</th>
      <th class="td-right" title="Real do fechamento anterior + resultado dos meses desde então">Esperado</th>
      <th class="td-right" title="Total em contas + espécie informado no fechamento do mês">Real</th>
      <th class="td-right" title="Real − Esperado">Diferença</th>${SOU_ADMIN()?"<th></th>":""}
    </tr></thead><tbody>${linhas}</tbody></table>`;
  rotularTabela(card.querySelector("table"));
  sec.appendChild(card);
  const nota=document.createElement("p");
  nota.style.cssText="font-size:12px;color:var(--muted);margin:10px 2px 0;line-height:1.6";
  nota.innerHTML="<b>Diferença negativa</b> = o dinheiro real é menor que o esperado (despesa esquecida ou valor lançado errado). <b>Positiva</b> = sobrou mais que o esperado (entrada não lançada). Se um mês ficou sem fechamento, o esperado do mês seguinte já soma o resultado dele. Até R$ 1,00 conta como \"bate\".";
  sec.appendChild(nota);
  el.appendChild(sec);
}

