// ══════════ CONTAS (só administrador): boletos e despesas do mês ══════════
// Fica fora dos anos, como Comprovantes e Acessos. Os dados vêm da tabela "contas" (migracao_contas.sql), que só o
// administrador consegue ler. Toda gravação passa por funções do banco (salvar_conta, marcar_conta_paga, ...).
let CONTAS = [], CONTAS_ANT = [], CT_ANO = null, CT_MES = null, CT_EDIT = null, CT_PAGAR = null, CT_IMP = null;
const CT_CAMPOS = "id,ano,mes,descricao,valor,vencimento,forma,grupo,pago,pago_em,observacao,origem";
const CT_GRUPOS = { igreja:"Igreja", outras:"Outras" };
const CT_FORMAS = ["BOLETO","PIX","OUTRO"];

function ctHoje(){ const d = new Date(); return d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate()); }
function ctTempo(iso){ const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso||""); return m ? Date.UTC(+m[1], +m[2]-1, +m[3]) : NaN; }
function ctDias(iso, hoje){ return Math.round((ctTempo(iso) - ctTempo(hoje||ctHoje())) / 864e5); }
function ctSomaDias(iso, n){ const d = new Date(ctTempo(iso) + n*864e5); return d.getUTCFullYear()+"-"+pad2(d.getUTCMonth()+1)+"-"+pad2(d.getUTCDate()); }
function ctSituacao(c, hoje){
  if(c.pago) return { cod:"paga", cls:"ct-paga", txt:"Paga"+(c.pago_em ? " em "+dataBR(c.pago_em).slice(0,5) : "") };
  const d = ctDias(c.vencimento, hoje);
  if(d < 0)   return { cod:"vencida", cls:"ct-vencida", txt:"Vencida há "+(-d)+(d===-1 ? " dia" : " dias") };
  if(d === 0) return { cod:"hoje",    cls:"ct-hoje",    txt:"Vence hoje" };
  if(d <= 7)  return { cod:"breve",   cls:"ct-breve",   txt:"Vence em "+d+(d===1 ? " dia" : " dias") };
  return { cod:"avencer", cls:"ct-avencer", txt:"A vencer" };
}
function ctErroTexto(e){
  return (e.status===403 || /Sem permissão/i.test(e.message)) ? "Só o administrador pode mexer nas contas." :
         (e.status===404 || /Could not find|schema cache|does not exist/i.test(e.message)) ? "O banco ainda não tem as contas. Rode o arquivo migracao_contas.sql no Supabase (SQL Editor)." :
         e.message==="sessao_expirada" ? "Sessão expirada. Entre de novo." :
         (e instanceof TypeError ? "Sem conexão. Tente de novo." : e.message);
}

function abrirContas(){
  if(!SOU_ADMIN()) return;
  toggleSidebar(false); rolarParaTopo(); TELA = "contas"; ABA = "contas";
  if(CT_ANO === null){ const h = ctHoje(); CT_ANO = +h.slice(0,4); CT_MES = +h.slice(5,7); }
  render();
}

function renderContas(el){
  const box = div("fade-in");
  box.innerHTML = `
    <div class="ct-topo">
      <div class="ct-mes">
        <button type="button" class="topbar-btn" id="ctMesAnt" aria-label="Mês anterior" onclick="ctMudarMes(-1)">‹</button>
        <span class="ct-mes-nome" id="ctMesNome" aria-live="polite"></span>
        <button type="button" class="topbar-btn" id="ctMesProx" aria-label="Próximo mês" onclick="ctMudarMes(1)">›</button>
      </div>
      <div class="ct-filtros">
        <select id="ctGrupo" class="ent-sel" aria-label="Filtrar por grupo" onchange="pintarContas()">
          <option value="todas">Todos os grupos</option><option value="igreja">Igreja</option><option value="outras">Outras</option>
        </select>
        <label class="ct-chk"><input type="checkbox" id="ctPagas" checked onchange="pintarContas()"> Mostrar pagas</label>
      </div>
      <div class="ct-acoes">
        <button type="button" class="topbar-btn ativo" id="btnContaNova" onclick="abrirContaModal()">${icoT("mais",14)}Nova conta</button>
        <button type="button" class="topbar-btn" id="btnContasImportar" onclick="abrirImportarContas()">${icoT("arquivo",14)}Importar planilha</button>
      </div>
    </div>
    <div id="ctCorpo"><div class="loading-state"><div class="loader"></div><p class="loader-text">Carregando...</p></div></div>`;
  el.appendChild(box);
  carregarContas();
}

function ctMudarMes(d){
  let m = CT_MES + d, a = CT_ANO;
  if(m > 12){ m = 1; a++; } else if(m < 1){ m = 12; a--; }
  if(a < 2000 || a > 2100) return;
  CT_ANO = a; CT_MES = m; carregarContas();
}

async function carregarContas(){
  const corpo = $("ctCorpo"); if(!corpo) return;
  const ano = CT_ANO, mes = CT_MES;
  $("ctMesNome").textContent = MESES_NOME[mes-1]+" de "+ano;
  corpo.innerHTML = '<div class="loading-state"><div class="loader"></div><p class="loader-text">Carregando...</p></div>';
  try{
    const ini = ano+"-"+pad2(mes)+"-01";
    const [lista, atrasadas] = await Promise.all([
      dbGetTudo(`contas?select=${CT_CAMPOS}&ano=eq.${ano}&mes=eq.${mes}&excluido_em=is.null&order=vencimento,descricao`),
      dbGetTudo(`contas?select=${CT_CAMPOS}&pago=eq.false&vencimento=lt.${ini}&excluido_em=is.null&order=vencimento,descricao`),
    ]);
    if(ano !== CT_ANO || mes !== CT_MES || TELA !== "contas") return;   // mudou de mês ou de tela enquanto carregava
    CONTAS = lista; CONTAS_ANT = atrasadas; pintarContas();
  }catch(e){
    if(e.message === "sessao_expirada"){ sessaoGravar(null); location.reload(); return; }
    if(!$("ctCorpo")) return;
    $("ctCorpo").innerHTML = `<div class="error-state"><p class="error-title">Não consegui carregar as contas</p><p class="error-text">${escHtml(ctErroTexto(e))}</p><button class="topbar-btn" onclick="carregarContas()">${icoT("atualizar",14)}Tentar de novo</button></div>`;
  }
}

function ctLinhaHtml(c, hoje){
  const s = ctSituacao(c, hoje), id = escHtml(c.id), nome = escHtml(c.descricao);
  const valor = c.valor == null ? '<span class="ct-sem-valor">a preencher</span>' : '<span class="cmp-valor">'+fBRL(c.valor)+'</span>';
  const acaoPaga = c.pago
    ? `<button type="button" class="topbar-btn ct-mini ct-desfazer" onclick="ctDesfazer('${id}')" aria-label="Desfazer pagamento de ${nome}">${icoT("repetir",14)}Desfazer</button>`
    : `<button type="button" class="topbar-btn ct-mini ct-pagar ativo" onclick="ctPagarAbrir('${id}')" aria-label="Marcar ${nome} como paga">${icoT("certo",14)}Pagar</button>`;
  return `<tr data-id="${id}" class="ct-linha${c.pago ? " ct-linha-paga" : ""}">
    <td class="td-bold">${dataBR(c.vencimento).slice(0,5)}</td>
    <td><span class="td-bold">${nome}</span>${c.observacao ? `<div class="ct-obs">${escHtml(c.observacao)}</div>` : ""}</td>
    <td><span class="kpi-badge ${c.grupo==="igreja" ? "kpi-badge-blue" : "ct-badge-outras"}">${escHtml(CT_GRUPOS[c.grupo]||c.grupo)}</span></td>
    <td>${escHtml(c.forma)}</td>
    <td class="td-right">${valor}</td>
    <td><span class="ct-sit ${s.cls}">${s.txt}</span></td>
    <td class="td-right ct-btns">${acaoPaga}<button type="button" class="topbar-btn ct-mini ct-editar" onclick="abrirContaModal('${id}')" aria-label="Editar ${nome}">${icoT("editar",14)}Editar</button><button type="button" class="topbar-btn ct-mini ct-excluir" onclick="ctExcluir('${id}')" aria-label="Excluir ${nome}">${icoT("lixeira",14)}Excluir</button></td></tr>`;
}
function ctTabela(lista, hoje, id){
  const c = div("table-card"); c.id = id; c.style.overflowX = "auto";
  c.innerHTML = '<table><thead><tr><th>Vence</th><th>Conta</th><th>Grupo</th><th>Forma</th><th class="td-right">Valor</th><th>Situação</th><th class="td-right">Ações</th></tr></thead><tbody>'
    + lista.map(x=>ctLinhaHtml(x, hoje)).join("") + '</tbody></table>';
  rotularTabela(c.querySelector("table"));
  return c;
}
const ctSoma = l => r2(l.reduce((s,c)=>s+(Number(c.valor)||0), 0));
// "R$ 1.000,00", "R$ 1.000,00 + 1 sem valor" ou "sem valor" (quando nenhuma das contas tem valor ainda)
function ctSomaTxt(l){
  const sem = l.filter(c=>c.valor == null).length, v = ctSoma(l);
  return sem === l.length ? "sem valor" : fBRL(v)+(sem ? " + "+sem+" sem valor" : "");
}

function pintarContas(){
  const corpo = $("ctCorpo"); if(!corpo) return;
  const hoje = ctHoje(), g = $("ctGrupo").value, mostrarPagas = $("ctPagas").checked;
  const filtra = l => g==="todas" ? l : l.filter(c=>c.grupo===g);
  const mes = filtra(CONTAS), ant = filtra(CONTAS_ANT);
  corpo.innerHTML = "";
  const abertas = mes.filter(c=>!c.pago), pagas = mes.filter(c=>c.pago);
  const vencidas = [...ant, ...abertas.filter(c=>ctDias(c.vencimento, hoje) < 0)], venceHoje = abertas.filter(c=>ctDias(c.vencimento, hoje) === 0);
  const semValor = abertas.filter(c=>c.valor == null);

  if(vencidas.length || venceHoje.length || semValor.length){
    const b = div("rel-banner"); b.id = "ctAlerta"; b.style.cssText = "border-color:#c0272d;background:#fff5f5;margin-bottom:14px;flex-direction:column;align-items:flex-start;gap:6px";
    let h = "";
    if(vencidas.length) h += `<span>${icoT("alerta",14)}<b>${vencidas.length===1 ? "1 conta vencida" : vencidas.length+" contas vencidas"}</b> sem pagamento, somando <span class="cmp-valor">${fBRL(ctSoma(vencidas))}</span>${ant.length ? " (inclui "+ant.length+" de meses anteriores)" : ""}.</span>`;
    if(venceHoje.length) h += `<span>${icoT("relogio",14)}<b>${venceHoje.length===1 ? "1 conta vence hoje" : venceHoje.length+" contas vencem hoje"}</b>: <span class="cmp-valor">${ctSomaTxt(venceHoje)}</span>.</span>`;
    if(semValor.length) h += `<span>${icoT("lampada",14)}<b>${semValor.length===1 ? "1 conta" : semValor.length+" contas"} sem valor</b> (a conta ainda não chegou): informe em Editar.</span>`;
    b.innerHTML = h; corpo.appendChild(b);
  }

  if(ant.length){
    const sec = div("fade-in"); sec.id = "ctSecAnt";
    sec.innerHTML = '<div class="section-hdr"><div><p class="section-title">Vencidas de meses anteriores</p><p class="section-sub">Ainda sem pagamento</p></div></div>';
    sec.appendChild(ctTabela(ant, hoje, "ctTabAnt")); corpo.appendChild(sec);
  }

  const tot = ctSoma(mes), pg = ctSoma(pagas), ap = ctSoma(abertas);
  const hero = div("hero-finance fade-in"); hero.id = "ctResumo";
  hero.innerHTML = `
    <div class="hero-card hc-saldo-pos"><p class="hero-label">Total do mês</p><p class="hero-value">${fBRL(tot)}</p><p class="hero-sub">${mes.length} ${mes.length===1 ? "conta" : "contas"}</p></div>
    <div class="hero-card hc-entrada"><p class="hero-label">Já pago</p><p class="hero-value">${fBRL(pg)}</p><p class="hero-sub">${pagas.length} ${pagas.length===1 ? "paga" : "pagas"}</p></div>
    <div class="hero-card hc-saida"><p class="hero-label">A pagar</p><p class="hero-value">${fBRL(ap)}</p><p class="hero-sub">${abertas.length} ${abertas.length===1 ? "pendente" : "pendentes"}</p></div>`;
  corpo.appendChild(hero);

  const mostra = mostrarPagas ? mes : abertas;
  const sec = div("fade-in");
  sec.innerHTML = `<div class="section-hdr"><div><p class="section-title">Contas de ${MESES_NOME[CT_MES-1]}</p><p class="section-sub">${g==="todas" ? "Todos os grupos" : "Grupo "+CT_GRUPOS[g]}${mostrarPagas ? "" : " · só as pendentes"}</p></div></div>`;
  if(!mostra.length){
    const v = div("error-state"); v.id = "ctVazio"; v.style.borderColor = "var(--border,#e2e8f0)";
    v.innerHTML = mes.length
      ? '<p class="error-title" style="color:var(--navy,#1a1a2e)">Tudo pago por aqui</p><p class="error-text">Não há contas pendentes neste filtro.</p>'
      : `<p class="error-title" style="color:var(--navy,#1a1a2e)">Nenhuma conta em ${MESES_NOME[CT_MES-1]} de ${CT_ANO}</p><p class="error-text">Cadastre uma conta nova ou importe a planilha de controle do mês.</p>`;
    sec.appendChild(v);
  } else sec.appendChild(ctTabela(mostra, hoje, "ctTabela"));
  corpo.appendChild(sec);
  revelar();   // os blocos nascem depois do carregamento: sem isto ficam transparentes (fade-in) e a tela parece vazia
  setTimeout(aplicarOcultamento, 0);
}

// ── Nova conta / editar ──
function abrirContaModal(id){
  if(!SOU_ADMIN()) return;
  const c = id ? [...CONTAS, ...CONTAS_ANT].find(x=>x.id===id) : null; if(id && !c) return;
  CT_EDIT = c || null;
  $("ctmTitulo").textContent = c ? "Editar conta" : "Nova conta";
  $("ctmDesc").value = c ? c.descricao : ""; $("ctmValor").value = c && c.valor != null ? numBR(c.valor) : "";
  $("ctmVenc").value = c ? c.vencimento : (CT_ANO+"-"+pad2(CT_MES)+"-"+pad2(Math.min(+ctHoje().slice(8), 28)));
  $("ctmForma").value = c ? c.forma : "BOLETO"; $("ctmGrupo").value = c ? c.grupo : "igreja"; $("ctmObs").value = c && c.observacao ? c.observacao : "";
  ["ctmDesc","ctmValor","ctmVenc"].forEach(i=>$(i).classList.remove("erro"));
  $("ctmMsg").textContent = ""; $("ctmSalvar").disabled = false; $("ctmSalvar").textContent = "Salvar";
  $("ctModal").style.display = "flex"; setTimeout(()=>$("ctmDesc").focus(), 30);
}
function fecharContaModal(){ $("ctModal").style.display = "none"; CT_EDIT = null; }
async function salvarContaPainel(){
  const msg = $("ctmMsg"); msg.textContent = ""; ["ctmDesc","ctmValor","ctmVenc"].forEach(i=>$(i).classList.remove("erro"));
  const falha = (id, t)=>{ $(id).classList.add("erro"); msg.textContent = t; $(id).focus(); };
  const desc = limpaEspacos($("ctmDesc").value), vs = $("ctmValor").value.trim(), venc = $("ctmVenc").value, obs = limpaEspacos($("ctmObs").value);
  if(!desc) return falha("ctmDesc", "Informe o nome da conta (ex.: Light BV 06).");
  if(desc.length > 120) return falha("ctmDesc", "O nome pode ter até 120 letras.");
  let valor = null;
  if(vs !== ""){ valor = parseValorBR(vs); if(isNaN(valor) || valor <= 0 || valor >= 1e9) return falha("ctmValor", "Valor inválido. Use números como 1.234,50 (ou deixe vazio se a conta ainda não chegou)."); }
  if(!dataISOvalida(venc)) return falha("ctmVenc", "Informe a data de vencimento.");
  if(obs.length > 300) return falha("ctmObs", "A observação pode ter até 300 letras.");
  const corpo = { descricao:desc, valor, vencimento:venc, forma:$("ctmForma").value, grupo:$("ctmGrupo").value, observacao:obs || null };
  if(CT_EDIT) corpo.id = CT_EDIT.id;
  const btn = $("ctmSalvar"); btn.disabled = true; btn.textContent = "Salvando...";
  try{
    const r = await dbEscrever("POST", "rpc/salvar_conta", {p:corpo}, "return=representation");
    if(!r || !r.id) throw new Error("O banco não confirmou a conta.");
    const novo = !CT_EDIT; fecharContaModal();
    CT_ANO = r.ano; CT_MES = r.mes; await carregarContas();
    mostrarToast("✅ Conta "+(novo ? "cadastrada" : "alterada")+": "+desc+".", false, 4000);
  }catch(e){ btn.disabled = false; btn.textContent = "Salvar"; msg.textContent = ctErroTexto(e); }
}

// ── Pagar / desfazer / excluir ──
function ctPagarAbrir(id){
  const c = [...CONTAS, ...CONTAS_ANT].find(x=>x.id===id); if(!c) return;
  CT_PAGAR = c;
  $("ctpTitulo").textContent = "Pagar: "+c.descricao;
  $("ctpInfo").textContent = "Vencimento em "+dataBR(c.vencimento)+(c.valor == null ? ". Esta conta ainda não tem valor: informe quanto foi pago." : ".");
  $("ctpData").value = ctHoje(); $("ctpValor").value = c.valor != null ? numBR(c.valor) : "";
  ["ctpData","ctpValor"].forEach(i=>$(i).classList.remove("erro"));
  $("ctpMsg").textContent = ""; $("ctpSalvar").disabled = false; $("ctpSalvar").textContent = "Marcar como paga";
  $("ctPagModal").style.display = "flex"; setTimeout(()=>$("ctpValor").focus(), 30);
}
function fecharPagarConta(){ $("ctPagModal").style.display = "none"; CT_PAGAR = null; }
async function confirmarPagarConta(){
  const c = CT_PAGAR; if(!c) return;
  const msg = $("ctpMsg"); msg.textContent = ""; ["ctpData","ctpValor"].forEach(i=>$(i).classList.remove("erro"));
  const falha = (id, t)=>{ $(id).classList.add("erro"); msg.textContent = t; $(id).focus(); };
  const data = $("ctpData").value, vs = $("ctpValor").value.trim();
  if(!dataISOvalida(data)) return falha("ctpData", "Informe a data do pagamento.");
  const valor = parseValorBR(vs);
  if(isNaN(valor) || valor <= 0 || valor >= 1e9) return falha("ctpValor", "Informe o valor pago (ex.: 1.234,50).");
  const btn = $("ctpSalvar"); btn.disabled = true; btn.textContent = "Salvando...";
  try{
    const r = await dbEscrever("POST", "rpc/marcar_conta_paga", {p_id:c.id, p_pago:true, p_data:data, p_valor:valor}, "return=representation");
    if(!r || r.pago !== true) throw new Error("O banco não confirmou o pagamento.");
    fecharPagarConta(); await carregarContas();
    mostrarToast("✅ "+c.descricao+" marcada como paga.", false, 4000);
  }catch(e){ btn.disabled = false; btn.textContent = "Marcar como paga"; msg.textContent = ctErroTexto(e); }
}
async function ctDesfazer(id){
  const c = CONTAS.find(x=>x.id===id); if(!c) return;
  if(!confirm("Desfazer o pagamento de "+c.descricao+"? Ela volta para a lista de contas pendentes.")) return;
  try{
    await dbEscrever("POST", "rpc/marcar_conta_paga", {p_id:id, p_pago:false}, "return=representation");
    await carregarContas(); mostrarToast("Pagamento desfeito: "+c.descricao+".", false, 4000);
  }catch(e){ mostrarToast("❌ "+ctErroTexto(e), true, 6000); }
}
async function ctExcluir(id){
  const c = [...CONTAS, ...CONTAS_ANT].find(x=>x.id===id); if(!c) return;
  if(!confirm("Excluir a conta "+c.descricao+" ("+dataBR(c.vencimento)+")? Ela sai da lista. (Fica registrada no histórico.)")) return;
  try{
    await dbEscrever("POST", "rpc/excluir_conta", {p_id:id}, "return=representation");
    await carregarContas(); mostrarToast("🗑 Conta excluída: "+c.descricao+".", false, 4000);
  }catch(e){ mostrarToast("❌ "+ctErroTexto(e), true, 6000); }
}

// ── Importar a planilha de controle de contas (.xlsx) ──
// Colunas esperadas (pelo título): IDENTIFICAÇÃO, VALORES, VENCIMENTO, PAGO, MÉTODO.
const CT_IGREJA_RE = /igreja|darf|fgts|contador|e-?social|\babc\b|associa/i;   // só uma SUGESTÃO de grupo; você confere antes de importar
function ctCel(v){
  if(v == null) return null;
  if(v instanceof Date) return v;
  if(typeof v === "object"){
    if("result" in v) return ctCel(v.result);
    if(Array.isArray(v.richText)) return v.richText.map(t=>t.text).join("");
    if("text" in v) return v.text;
    return null;
  }
  return v;
}
function ctDataDaCelula(v){
  v = ctCel(v);
  if(v instanceof Date && !isNaN(v)) return v.getUTCFullYear()+"-"+pad2(v.getUTCMonth()+1)+"-"+pad2(v.getUTCDate());
  if(typeof v === "number" && v > 20000 && v < 80000){ const d = new Date(Date.UTC(1899, 11, 30) + v*864e5); return d.getUTCFullYear()+"-"+pad2(d.getUTCMonth()+1)+"-"+pad2(d.getUTCDate()); }
  if(typeof v === "string"){ const s = v.trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? (dataISOvalida(s) ? s : null) : dataBRparaISO(s); }
  return null;
}
function ctFormaDaCelula(v){ const s = String(ctCel(v)||"").toUpperCase(); return /PIX/.test(s) ? "PIX" : /BOLETO/.test(s) ? "BOLETO" : "OUTRO"; }
function ctLerPlanilha(wb){
  const ws = wb.worksheets.find(w=>/controle/i.test(w.name)) || wb.worksheets[0];
  if(!ws) throw new Error("A planilha está vazia.");
  if(ws.rowCount > 3000) throw new Error("A planilha tem linhas demais. Envie só a aba do mês.");
  const txt = (r,c)=>String(ctCel(ws.getRow(r).getCell(c).value)||"").trim();
  let cab = 0, col = {};
  for(let r = 1; r <= Math.min(10, ws.rowCount) && !cab; r++){
    const m = {};
    for(let c = 1; c <= 12; c++){
      const t = txt(r,c).toUpperCase();
      if(/IDENTIFICA|DESCRI|^CONTA/.test(t)) m.desc = m.desc || c;
      else if(/^VALOR/.test(t)) m.valor = m.valor || c;
      else if(/VENCIMENTO/.test(t)) m.venc = m.venc || c;
      else if(/^PAGO/.test(t)) m.pago = m.pago || c;
      else if(/M[ÉE]TODO|FORMA/.test(t)) m.forma = m.forma || c;
    }
    if(m.desc && m.venc){ cab = r; col = m; }
  }
  if(!cab) throw new Error("Não achei as colunas IDENTIFICAÇÃO e VENCIMENTO. Confira se esta é a aba de controle de contas.");
  const itens = [];
  for(let r = cab+1; r <= ws.rowCount; r++){
    const row = ws.getRow(r), desc = limpaEspacos(ctCel(row.getCell(col.desc).value));
    if(!desc) continue;
    const vv = col.valor ? ctCel(row.getCell(col.valor).value) : null;
    let valor = typeof vv === "number" ? r2(vv) : (vv == null || vv === "" ? NaN : parseValorBR(vv));
    if(isNaN(valor) || valor <= 0) valor = null;
    const pv = col.pago ? ctCel(row.getCell(col.pago).value) : false;
    itens.push({ linha:r, descricao:desc.slice(0,120), valor, vencimento:ctDataDaCelula(row.getCell(col.venc).value),
      forma: col.forma ? ctFormaDaCelula(row.getCell(col.forma).value) : "BOLETO",
      pago: pv === true || /^(true|sim|pago|x)$/i.test(String(pv||"").trim()), grupo: CT_IGREJA_RE.test(desc) ? "igreja" : "outras" });
  }
  return { aba:ws.name, itens };
}

function abrirImportarContas(){
  if(!SOU_ADMIN()) return;
  CT_IMP = null;
  $("ctiArq").value = ""; $("ctiResumo").innerHTML = ""; $("ctiLista").innerHTML = ""; $("ctiMsg").textContent = "";
  $("ctiAcoesGrupo").style.display = "none"; $("ctiSalvar").disabled = true; $("ctiSalvar").textContent = "Importar";
  $("ctImpModal").style.display = "flex";
}
function fecharImportarContas(){ $("ctImpModal").style.display = "none"; CT_IMP = null; }
async function ctArquivoEscolhido(inp){
  const f = inp.files && inp.files[0]; if(!f) return;
  const msg = $("ctiMsg"); msg.style.color = "var(--muted)"; msg.textContent = "Lendo a planilha...";
  $("ctiLista").innerHTML = ""; $("ctiResumo").innerHTML = ""; $("ctiSalvar").disabled = true; $("ctiAcoesGrupo").style.display = "none";
  try{
    if(f.size > 5*1024*1024) throw new Error("O arquivo é grande demais (máximo 5 MB).");
    if(!/\.xlsx$/i.test(f.name)) throw new Error("Envie o arquivo .xlsx (no Google Planilhas: Arquivo → Fazer download → Microsoft Excel).");
    await carregarExcelJS();
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer());
    const { aba, itens } = ctLerPlanilha(wb);
    if(!itens.length) throw new Error("Não encontrei nenhuma conta nessa planilha.");
    if(itens.length > 300) throw new Error("A planilha tem "+itens.length+" contas; o limite é 300 por importação.");
    const validas = itens.filter(i=>i.vencimento);
    let existentes = new Set();
    if(validas.length){
      const ds = validas.map(i=>i.vencimento).sort(), ex = await dbGetTudo(`contas?select=descricao,vencimento&excluido_em=is.null&vencimento=gte.${ds[0]}&vencimento=lte.${ds[ds.length-1]}`);
      existentes = new Set(ex.map(e=>e.vencimento+"|"+limpaEspacos(e.descricao).toLowerCase()));
    }
    itens.forEach(i=>{ i.existe = !!i.vencimento && existentes.has(i.vencimento+"|"+i.descricao.toLowerCase()); });
    CT_IMP = { aba, itens };
    ctImportarPintar(); msg.textContent = "";
  }catch(e){ CT_IMP = null; msg.style.color = "var(--saida)"; msg.textContent = e.message==="sessao_expirada" ? "Sessão expirada. Entre de novo." : ctErroTexto(e); }
}
function ctImportarPintar(){
  const { aba, itens } = CT_IMP;
  const semData = itens.filter(i=>!i.vencimento).length, jaExiste = itens.filter(i=>i.existe).length, novas = itens.filter(i=>i.vencimento && !i.existe);
  $("ctiResumo").innerHTML = `Aba <b>${escHtml(aba)}</b>: ${itens.length} linhas com conta · <b>${novas.length}</b> novas`
    + (jaExiste ? ` · ${jaExiste} já existem (não serão repetidas)` : "") + (semData ? ` · <span style="color:var(--saida)">${semData} sem vencimento válido (ignoradas)</span>` : "")
    + '<br><span style="color:var(--muted)">O grupo é só uma sugestão: confira cada linha antes de importar.</span>';
  $("ctiLista").innerHTML = `<div class="table-card" style="overflow:auto;max-height:46vh"><table class="tab-sem-barra"><thead><tr><th></th><th>Conta</th><th>Vence</th><th class="td-right">Valor</th><th>Forma</th><th>Paga?</th><th>Grupo</th></tr></thead><tbody>${
    itens.map((i,k)=>{
      const bloq = !i.vencimento || i.existe;
      return `<tr data-i="${k}" style="${bloq ? "opacity:.55" : ""}"><td><input type="checkbox" class="cti-sel" aria-label="Importar ${escHtml(i.descricao)}" ${bloq ? "disabled" : "checked"}></td>
        <td>${escHtml(i.descricao)}${i.existe ? ' <small class="ct-obs">já existe</small>' : ""}</td><td>${i.vencimento ? dataBR(i.vencimento).slice(0,5) : "—"}</td>
        <td class="td-right">${i.valor == null ? '<span class="ct-sem-valor">a preencher</span>' : '<span class="cmp-valor">'+fBRL(i.valor)+'</span>'}</td><td>${escHtml(i.forma)}</td><td>${i.pago ? "Sim" : "Não"}</td>
        <td><select class="ent-sel cti-grupo" aria-label="Grupo de ${escHtml(i.descricao)}" ${bloq ? "disabled" : ""}><option value="igreja"${i.grupo==="igreja" ? " selected" : ""}>Igreja</option><option value="outras"${i.grupo==="outras" ? " selected" : ""}>Outras</option></select></td></tr>`;
    }).join("")}</tbody></table></div>`;
  $("ctiAcoesGrupo").style.display = novas.length ? "" : "none";
  ctImportarContar();
}
function ctImportarTodosGrupo(g){ document.querySelectorAll("#ctiLista tbody tr").forEach(tr=>{ const s = tr.querySelector(".cti-grupo"); if(s && !s.disabled) s.value = g; }); }
function ctImportarContar(){
  const n = document.querySelectorAll("#ctiLista .cti-sel:checked").length;
  $("ctiSalvar").disabled = n === 0; $("ctiSalvar").textContent = n ? "Importar "+n+(n===1 ? " conta" : " contas") : "Importar";
}
async function confirmarImportarContas(){
  if(!CT_IMP) return;
  const msg = $("ctiMsg"); msg.style.color = "var(--saida)"; msg.textContent = "";
  const sel = [];
  document.querySelectorAll("#ctiLista tbody tr").forEach(tr=>{
    if(!tr.querySelector(".cti-sel").checked) return;
    const i = CT_IMP.itens[+tr.dataset.i];
    sel.push({ descricao:i.descricao, valor:i.valor, vencimento:i.vencimento, forma:i.forma, grupo:tr.querySelector(".cti-grupo").value, pago:i.pago });
  });
  if(!sel.length){ msg.textContent = "Marque pelo menos uma conta."; return; }
  const btn = $("ctiSalvar"); btn.disabled = true; btn.textContent = "Importando...";
  try{
    const r = await dbEscrever("POST", "rpc/salvar_contas_lote", {p:{origem:"importacao", contas:sel}}, "return=representation");
    if(!r || r.criadas === undefined) throw new Error("O banco não confirmou a importação.");
    const primeira = sel.map(s=>s.vencimento).sort()[0];
    fecharImportarContas(); CT_ANO = +primeira.slice(0,4); CT_MES = +primeira.slice(5,7); await carregarContas();
    mostrarToast("✅ "+r.criadas+(r.criadas===1 ? " conta importada" : " contas importadas")+(r.ignoradas ? " ("+r.ignoradas+" já existiam)" : "")+".", false, 6000);
  }catch(e){ btn.disabled = false; ctImportarContar(); msg.textContent = ctErroTexto(e); }
}

// ── Card da página inicial: o que vence e o que já venceu ──
function cardContasInicio(){
  const b = document.createElement("button");
  b.type = "button"; b.className = "ano-card fade-in"; b.id = "cardContasInicio"; b.setAttribute("aria-label", "Abrir as contas a pagar");
  b.onclick = ()=>abrirContas();
  b.innerHTML = `<div class="ano-head"><span class="ano-num" style="font-size:22px;letter-spacing:-.4px">Contas</span><span class="ano-badge" id="homeCtBadge" style="display:none"></span></div>
    <div class="ano-linhas">
      <div class="ano-linha"><span>Vencidas</span><span><b id="homeCtVencN">…</b> <span class="ano-val neg" id="homeCtVencV"></span></span></div>
      <div class="ano-linha"><span>Vencem hoje</span><span><b id="homeCtHojeN">…</b> <span class="ano-val" id="homeCtHojeV"></span></span></div>
      <div class="ano-linha"><span>Próximos 7 dias</span><span><b id="homeCtProxN">…</b> <span class="ano-val" id="homeCtProxV"></span></span></div>
    </div>
    <p class="comp-home-txt" id="homeCtLista"></p>
    <div class="ano-foot"><span>Só o administrador vê</span><span class="ano-abrir">Abrir →</span></div>`;
  return b;
}
async function carregarContasInicio(){
  if(!$("homeCtVencN")) return;
  const poe = (id, t)=>{ const e = $(id); if(e) e.textContent = t; };
  try{
    const hoje = ctHoje(), lim = ctSomaDias(hoje, 7);
    const l = await dbGetTudo(`contas?select=descricao,valor,vencimento&pago=eq.false&excluido_em=is.null&vencimento=lte.${lim}&order=vencimento,descricao`);
    if(!$("homeCtVencN")) return;
    const venc = l.filter(c=>c.vencimento < hoje), hj = l.filter(c=>c.vencimento === hoje), prox = l.filter(c=>c.vencimento > hoje);
    poe("homeCtVencN", String(venc.length)); poe("homeCtVencV", venc.length ? "· "+ctSomaTxt(venc) : "");
    poe("homeCtHojeN", String(hj.length));   poe("homeCtHojeV", hj.length ? "· "+ctSomaTxt(hj) : "");
    poe("homeCtProxN", String(prox.length)); poe("homeCtProxV", prox.length ? "· "+ctSomaTxt(prox) : "");
    const bd = $("homeCtBadge");
    if(bd && (venc.length || hj.length)){
      bd.textContent = venc.length ? (venc.length===1 ? "1 vencida" : venc.length+" vencidas") : (hj.length===1 ? "1 vence hoje" : hj.length+" vencem hoje");
      bd.className = "ano-badge alerta"; bd.style.display = "";
    }
    const urg = l.slice(0, 3).map(c=>c.descricao+" ("+dataBR(c.vencimento).slice(0,5)+")");
    poe("homeCtLista", urg.length ? "Mais urgentes: "+urg.join(", ")+(l.length > 3 ? " e mais "+(l.length-3) : "") : "Nenhuma conta vencida nem a vencer nos próximos 7 dias.");
    aplicarOcultamento();
  }catch(e){
    ["homeCtVencN","homeCtHojeN","homeCtProxN"].forEach(i=>poe(i, "—"));
    poe("homeCtLista", (e.status===404 || /Could not find|does not exist/i.test(e.message||"")) ? "Rode o arquivo migracao_contas.sql no Supabase para ativar as contas." : "");
  }
}

document.addEventListener("keydown", e=>{
  if(e.key !== "Escape") return;
  if($("ctPagModal") && $("ctPagModal").style.display === "flex") fecharPagarConta();
  else if($("ctModal") && $("ctModal").style.display === "flex") fecharContaModal();
  else if($("ctImpModal") && $("ctImpModal").style.display === "flex") fecharImportarContas();
});
