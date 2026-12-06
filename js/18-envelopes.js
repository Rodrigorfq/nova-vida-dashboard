// ══════════ ENVELOPES DA CAMPANHA (só administrador): escritos e sobra por mês ══════════
// Envelopes de R$ 10, 25, 50 e 100. Todo mês anota-se quantos foram ESCRITOS e quantos SOBRARAM (a sobra pode ficar
// vazia até o fim do mês). Os dados vêm da tabela "envelopes_mensal" (migracao_envelopes.sql), que só o administrador lê.
let ENV_ANO = null, ENV_DADOS = {}, ENV_MES_EDIT = null;
const ENV_VALORES = [10, 25, 50, 100];
const envChave = (a, m) => a + "-" + pad2(m);
const envInt = v => (v === null || v === undefined || v === "") ? null : Number(v);
const envNum = n => n === null || n === undefined ? "—" : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function envErroTexto(e){
  return (e.status===403 || /Sem permissão/i.test(e.message)) ? "Só o administrador pode mexer nos envelopes." :
         (e.status===404 || /Could not find|schema cache|does not exist/i.test(e.message)) ? "O banco ainda não tem os envelopes. Rode o arquivo migracao_envelopes.sql no Supabase (SQL Editor)." :
         e.message==="sessao_expirada" ? "Sessão expirada. Entre de novo." :
         (e instanceof TypeError ? "Sem conexão. Tente de novo." : e.message);
}
// linhas do banco -> { "2026-12": { 10:{escritos,sobra}, 25:{...} } }
function envAgrupar(linhas){
  const d = {};
  linhas.forEach(r => { (d[envChave(r.ano, r.mes)] = d[envChave(r.ano, r.mes)] || {})[r.valor_envelope] = { escritos:envInt(r.escritos), sobra:envInt(r.sobra) }; });
  return d;
}
function envMesAnterior(a, m){ return m === 1 ? [a-1, 12] : [a, m-1]; }
function envMesAtual(){ const h = ctHoje(); return [+h.slice(0,4), +h.slice(5,7)]; }

function abrirEnvelopes(){
  if(!SOU_ADMIN()) return;
  toggleSidebar(false); rolarParaTopo(); TELA = "envelopes"; ABA = "envelopes";
  if(ENV_ANO === null) ENV_ANO = envMesAtual()[0];
  render();
}

function renderEnvelopes(el){
  const box = div("fade-in");
  box.innerHTML = `
    <div class="ct-topo">
      <div class="ct-mes">
        <button type="button" class="topbar-btn" id="envAnoAnt" aria-label="Ano anterior" onclick="envMudarAno(-1)">‹</button>
        <span class="ct-mes-nome" id="envAnoNome" aria-live="polite"></span>
        <button type="button" class="topbar-btn" id="envAnoProx" aria-label="Próximo ano" onclick="envMudarAno(1)">›</button>
      </div>
      <p class="section-sub" style="margin:0">Quantos envelopes foram escritos e quantos sobraram, por valor, em cada mês.</p>
    </div>
    <div id="envCorpo"><div class="loading-state"><div class="loader"></div><p class="loader-text">Carregando...</p></div></div>`;
  el.appendChild(box);
  carregarEnvelopes();
}
function envMudarAno(d){ const a = ENV_ANO + d; if(a < 2000 || a > 2100) return; ENV_ANO = a; carregarEnvelopes(); }

async function carregarEnvelopes(){
  const corpo = $("envCorpo"); if(!corpo) return;
  const ano = ENV_ANO;
  $("envAnoNome").textContent = String(ano);
  corpo.innerHTML = '<div class="loading-state"><div class="loader"></div><p class="loader-text">Carregando...</p></div>';
  try{
    // pega também o ano anterior: em janeiro, "mês anterior" é dezembro
    const l = await dbGetTudo(`envelopes_mensal?select=ano,mes,valor_envelope,escritos,sobra&ano=gte.${ano-1}&ano=lte.${ano}&order=ano,mes,valor_envelope`);
    if(ano !== ENV_ANO || TELA !== "envelopes") return;
    ENV_DADOS = envAgrupar(l); pintarEnvelopes();
  }catch(e){
    if(e.message === "sessao_expirada"){ sessaoGravar(null); location.reload(); return; }
    if(!$("envCorpo")) return;
    $("envCorpo").innerHTML = `<div class="error-state"><p class="error-title">Não consegui carregar os envelopes</p><p class="error-text">${escHtml(envErroTexto(e))}</p><button class="topbar-btn" onclick="carregarEnvelopes()">${icoT("atualizar",14)}Tentar de novo</button></div>`;
  }
}

function envCelula(dados, v){
  const x = dados && dados[v];
  if(!x) return '<span class="env-vazio">—</span>';
  return `<span class="env-linha"><span class="env-rot">Escritos</span> <b>${envNum(x.escritos)}</b></span><span class="env-linha"><span class="env-rot">Sobra</span> ${x.sobra === null ? '<i class="env-contar">a contar</i>' : "<b>"+envNum(x.sobra)+"</b>"}</span>`;
}
function pintarEnvelopes(){
  const corpo = $("envCorpo"); if(!corpo) return;
  const [aa, am] = envMesAtual();
  const cols = [...new Set([...ENV_VALORES, ...Object.keys(ENV_DADOS).filter(k=>k.startsWith(ENV_ANO+"-")).flatMap(k=>Object.keys(ENV_DADOS[k]).map(Number))])].sort((a,b)=>a-b);
  let corpoTab = "";
  for(let m = 1; m <= 12; m++){
    const d = ENV_DADOS[envChave(ENV_ANO, m)], atual = ENV_ANO === aa && m === am;
    corpoTab += `<tr data-mes="${m}" class="env-linha-mes${atual ? " env-atual" : ""}${d ? "" : " env-sem"}">
      <td class="td-bold">${MESES_NOME[m-1]}${atual ? ' <span class="env-tag">mês atual</span>' : ""}</td>
      ${cols.map(v => `<td class="env-cel">${envCelula(d, v)}</td>`).join("")}
      <td class="td-right ct-btns"><button type="button" class="topbar-btn ct-mini env-anotar${d ? "" : " ativo"}" onclick="abrirEnvelopeModal(${m})" aria-label="${d ? "Editar" : "Anotar"} envelopes de ${MESES_NOME[m-1]}">${icoT(d ? "editar" : "mais", 14)}${d ? "Editar" : "Anotar"}</button>${d ? `<button type="button" class="topbar-btn ct-mini ct-excluir env-limpar" onclick="envLimparMes(${m})" aria-label="Limpar envelopes de ${MESES_NOME[m-1]}">${icoT("lixeira",14)}Limpar</button>` : ""}</td></tr>`;
  }
  const tot = {}; cols.forEach(v => { tot[v] = 0; });
  for(let m = 1; m <= 12; m++){ const d = ENV_DADOS[envChave(ENV_ANO, m)]; if(d) cols.forEach(v => { if(d[v]) tot[v] += d[v].escritos || 0; }); }
  corpo.innerHTML = "";
  const sec = div("fade-in");
  sec.innerHTML = `<div class="table-card" id="envTabela" style="overflow-x:auto"><table><thead><tr><th>Mês</th>${cols.map(v=>`<th>R$ ${v}</th>`).join("")}<th class="td-right">Ações</th></tr></thead><tbody>${corpoTab}</tbody></table></div>
    <p class="section-sub" id="envTotal" style="margin:12px 2px 0">Escritos em ${ENV_ANO}: ${cols.map(v=>"<b>R$ "+v+"</b> "+envNum(tot[v])).join(" · ")}</p>`;
  corpo.appendChild(sec);
  rotularTabela(sec.querySelector("table"));
  revelar();   // os blocos nascem depois do carregamento: sem isto ficam transparentes (fade-in)
}

// ── Anotar / editar um mês ──
function abrirEnvelopeModal(mes){
  if(!SOU_ADMIN()) return;
  ENV_MES_EDIT = mes;
  const d = ENV_DADOS[envChave(ENV_ANO, mes)] || {}, [pa, pm] = envMesAnterior(ENV_ANO, mes), ant = ENV_DADOS[envChave(pa, pm)] || {};
  const vals = [...new Set([...ENV_VALORES, ...Object.keys(d).map(Number)])].sort((a,b)=>a-b);
  $("envmTitulo").textContent = "Envelopes de "+MESES_NOME[mes-1]+" de "+ENV_ANO;
  $("envmAnt").textContent = Object.keys(ant).length ? "Referência: "+MESES_NOME[pm-1]+" — "+vals.filter(v=>ant[v]).map(v=>"R$ "+v+": escritos "+envNum(ant[v].escritos)+", sobra "+(ant[v].sobra === null ? "a contar" : envNum(ant[v].sobra))).join(" · ")+"." : "Não há anotação de "+MESES_NOME[pm-1]+" para usar como referência.";
  $("envmLinhas").innerHTML = vals.map(v => `<div class="env-form-linha" data-valor="${v}">
      <span class="env-form-valor">R$ ${v}</span>
      <label class="ia-form-label" for="envE${v}">Escritos</label><input id="envE${v}" class="ent-sel desp-in env-in-e" type="text" inputmode="numeric" autocomplete="off" placeholder="0" value="${d[v] ? d[v].escritos : ""}">
      <label class="ia-form-label" for="envS${v}">Sobra</label><input id="envS${v}" class="ent-sel desp-in env-in-s" type="text" inputmode="numeric" autocomplete="off" placeholder="a contar" value="${d[v] && d[v].sobra !== null ? d[v].sobra : ""}">
    </div>`).join("");
  $("envmMsg").textContent = ""; $("envmSalvar").disabled = false; $("envmSalvar").textContent = "Salvar";
  $("envModal").style.display = "flex"; setTimeout(()=>{ const p = $("envmLinhas").querySelector("input"); if(p) p.focus(); }, 30);
}
function fecharEnvelopeModal(){ $("envModal").style.display = "none"; ENV_MES_EDIT = null; }

function envLerInteiro(txt){
  const s = String(txt).trim().replace(/\./g, "");   // aceita 1.200
  if(s === "") return null;
  return /^\d{1,7}$/.test(s) && +s <= 1000000 ? +s : NaN;
}
async function salvarEnvelopesPainel(){
  const mes = ENV_MES_EDIT; if(!mes) return;
  const msg = $("envmMsg"); msg.textContent = "";
  document.querySelectorAll("#envmLinhas input").forEach(i=>i.classList.remove("erro"));
  const itens = []; let erroEl = null, erroTxt = "";
  document.querySelectorAll("#envmLinhas .env-form-linha").forEach(l => {
    if(erroEl) return;
    const v = +l.dataset.valor, ie = l.querySelector(".env-in-e"), is = l.querySelector(".env-in-s");
    const e = envLerInteiro(ie.value), s = envLerInteiro(is.value);
    if(Number.isNaN(e)){ erroEl = ie; erroTxt = "R$ "+v+": use um número inteiro (0 a 1.000.000) em Escritos."; return; }
    if(Number.isNaN(s)){ erroEl = is; erroTxt = "R$ "+v+": use um número inteiro (0 a 1.000.000) em Sobra, ou deixe vazio se ainda não contou."; return; }
    if(e === null && s === null) return;   // valor sem anotação: não entra
    if(e === null){ erroEl = ie; erroTxt = "R$ "+v+": informe quantos envelopes foram escritos."; return; }
    itens.push({ valor:v, escritos:e, sobra:s });
  });
  if(erroEl){ erroEl.classList.add("erro"); msg.textContent = erroTxt; erroEl.focus(); return; }
  if(!itens.length){ msg.textContent = "Preencha pelo menos um valor de envelope."; return; }
  const btn = $("envmSalvar"); btn.disabled = true; btn.textContent = "Salvando...";
  try{
    const r = await dbEscrever("POST", "rpc/salvar_envelopes_mes", {p:{ano:ENV_ANO, mes, itens}}, "return=representation");
    if(!r || r.itens !== itens.length) throw new Error("O banco não confirmou a gravação.");
    fecharEnvelopeModal(); await carregarEnvelopes();
    mostrarToast("✅ Envelopes de "+MESES_NOME[mes-1]+" salvos.", false, 4000);
  }catch(e){ btn.disabled = false; btn.textContent = "Salvar"; msg.textContent = envErroTexto(e); }
}
async function envLimparMes(mes){
  if(!confirm("Limpar as anotações de envelopes de "+MESES_NOME[mes-1]+" de "+ENV_ANO+"? (Fica registrado no histórico.)")) return;
  try{
    await dbEscrever("POST", "rpc/excluir_envelopes_mes", {p_ano:ENV_ANO, p_mes:mes}, "return=representation");
    await carregarEnvelopes(); mostrarToast("🗑 Anotações de "+MESES_NOME[mes-1]+" apagadas.", false, 4000);
  }catch(e){ mostrarToast("❌ "+envErroTexto(e), true, 6000); }
}

// ── Card da página inicial ──
function cardEnvelopesInicio(){
  const b = document.createElement("button");
  b.type = "button"; b.className = "ano-card fade-in"; b.id = "cardEnvelopesInicio"; b.setAttribute("aria-label", "Abrir os envelopes da campanha");
  b.onclick = ()=>abrirEnvelopes();
  b.innerHTML = `<div class="ano-head"><span class="ano-num" style="font-size:22px;letter-spacing:-.4px">Envelopes</span><span class="ano-badge" id="homeEnvBadge" style="display:none"></span></div>
    <p class="comp-home-txt" id="homeEnvTitulo" style="margin:0 0 6px">Carregando...</p>
    <div class="ano-linhas" id="homeEnvLinhas"></div>
    <div class="ano-foot"><span>Só o administrador vê</span><span class="ano-abrir">Abrir →</span></div>`;
  return b;
}
async function carregarEnvelopesInicio(){
  if(!$("homeEnvTitulo")) return;
  try{
    const [a, m] = envMesAtual();
    const l = await dbGetTudo(`envelopes_mensal?select=ano,mes,valor_envelope,escritos,sobra&ano=gte.${a-1}&order=ano,mes,valor_envelope`);
    if(!$("homeEnvTitulo")) return;
    const d = envAgrupar(l), atual = d[envChave(a, m)];
    // mês de referência: o atual, se já foi anotado; senão o último mês anotado antes dele
    let ref = null;
    if(atual) ref = [a, m];
    else { const antes = Object.keys(d).filter(k => k < envChave(a, m)).sort(); if(antes.length){ const k = antes[antes.length-1]; ref = [+k.slice(0,4), +k.slice(5,7)]; } }
    const bd = $("homeEnvBadge"), tit = $("homeEnvTitulo"), lin = $("homeEnvLinhas");
    if(!ref){ tit.textContent = "Nenhum mês anotado ainda. Abra para anotar os envelopes."; lin.innerHTML = ""; return; }
    const dados = d[envChave(ref[0], ref[1])];
    const vals = Object.keys(dados).map(Number).sort((x,y)=>x-y);
    tit.textContent = atual ? "Mês atual: "+MESES_NOME[m-1] : "Sobra de "+MESES_NOME[ref[1]-1]+" · "+MESES_NOME[m-1]+" ainda não foi anotado";
    lin.innerHTML = vals.map(v => {
      const x = dados[v], s = x.sobra === null ? "a contar" : envNum(x.sobra);
      return `<div class="ano-linha"><span>R$ ${v}</span> <span>${atual ? "escritos <b>"+envNum(x.escritos)+"</b> · " : ""}sobra <b>${s}</b></span></div>`;
    }).join("");
    if(!atual){ bd.textContent = "Anotar "+MESES_NOME[m-1]; bd.className = "ano-badge alerta"; bd.style.display = ""; }
  }catch(e){
    const t = $("homeEnvTitulo"); if(!t) return;
    t.textContent = (e.status===404 || /Could not find|does not exist/i.test(e.message||"")) ? "Rode o arquivo migracao_envelopes.sql no Supabase para ativar os envelopes." : "Não consegui carregar agora.";
    const lin = $("homeEnvLinhas"); if(lin) lin.innerHTML = "";
  }
}

document.addEventListener("keydown", e=>{
  if(e.key === "Escape" && $("envModal") && $("envModal").style.display === "flex") fecharEnvelopeModal();
});
