// ─── DESPESAS: lançar / editar / excluir (só administrador; o banco confere de novo) ───
let DESP_EDIT = null;
const FORMAS_PADRAO = ["PIX","Dinheiro","Cartão","Boleto","Transferência"];
function despFind(codigo){
  for(const mes of Object.values(DD)) for(const ds of Object.values(mes.categorias||{})) for(const ls of Object.values(ds)){
    const l = ls.find(x=>x.codigo===codigo); if(l) return l;
  }
  return null;
}
const pad2 = n => String(n).padStart(2,"0");
function dataISOvalida(s){
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); if(!m) return false;
  const y=+m[1], mo=+m[2], d=+m[3]; if(y<2000||y>2100) return false;
  const dt = new Date(y,mo-1,d); return dt.getFullYear()===y && dt.getMonth()===mo-1 && dt.getDate()===d;
}
function dataBRparaISO(s){   // "12/11/2026" ou "12-11-26" → "2026-11-12" (ou null)
  const m = /^\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})\s*$/.exec(s||""); if(!m) return null;
  const y = m[3].length===2 ? 2000+Number(m[3]) : Number(m[3]);
  const iso = y+"-"+pad2(m[2])+"-"+pad2(m[1]);
  return dataISOvalida(iso) ? iso : null;
}
const isoParaBR = iso => iso.slice(8,10)+"/"+iso.slice(5,7)+"/"+iso.slice(0,4);
// Botões de cada lançamento: lançador corrige (se o mês estiver aberto), só o administrador exclui.
function acoesDespesaHtml(l, temComp){
  if(!PODE_LANCAR()) return "";
  const estilo = `margin-top:10px;${temComp?'':'border-top:1px solid var(--border);padding-top:10px;'}`;
  if(mesBloqueadoPraMim(MESES_NOME.indexOf(getMesNome())+1))
    return `<div class="lanc-acoes lanc-fechado" style="${estilo};font-size:12px;color:var(--muted)">${icoT("cadeado",14)}Mês fechado: só o administrador altera.</div>`;
  return `<div class="lanc-acoes" style="${estilo}">
        <button class="comp-btn btn-editar-desp" onclick="abrirDespesa('${escHtml(l.codigo)}')">
          <span class="comp-btn-icon">${icoT("editar",14)}</span>
          Editar
        </button>
        ${SOU_ADMIN() ? `<button class="comp-btn btn-excluir-desp" style="border-color:var(--saida2);color:var(--saida)" onclick="excluirDespesa('${escHtml(l.codigo)}',this)">
          <span class="comp-btn-icon">${icoT("lixeira",14)}</span>
          Excluir
        </button>` : ""}
      </div>`;
}
function despErroTexto(e){
  if(/já foi fechado/i.test(e.message||"")) return e.message;
  return (e.status===401||e.status===403||/Sem permissão/i.test(e.message)) ? "Você não tem permissão para lançar despesas." :
         e.message==="sessao_expirada" ? "Sessão expirada. Entre de novo." :
         (e instanceof TypeError ? "Sem conexão. Tente de novo." : e.message);
}
function despPreencherListas(){
  // uma sugestão por coisa (sem repetir só por maiúscula/acento), na escrita que vale
  const opts = (lista,max)=>[...lista].sort((a,b)=>a.localeCompare(b,"pt-BR")).slice(0,max).map(v=>`<option value="${escHtml(v)}">`).join("");
  $("despListaCats").innerHTML = opts(CANON_LISTA.categoria,200);
  $("despListaDescs").innerHTML = opts(CANON_LISTA.descricao,600);
  $("despListaFormas").innerHTML = opts(CANON_LISTA.forma_pagamento,60);
  $("despListaResps").innerHTML = opts(CANON_LISTA.responsavel,60);
}
// ── Parecidas: pega erro de digitação ("Pr.Isais" → "Pr.Isaias") ──
function distEdicao(a,b,max){
  if(Math.abs(a.length-b.length)>max) return max+1;
  let prev = Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const cur=[i]; let menor=i;
    for(let j=1;j<=b.length;j++){
      cur[j] = Math.min(prev[j]+1, cur[j-1]+1, prev[j-1]+(a[i-1]===b[j-1]?0:1));
      if(cur[j]<menor) menor=cur[j];
    }
    if(menor>max) return max+1;
    prev = cur;
  }
  return prev[b.length];
}
function acharParecida(campo, txt){
  const t = limpaEspacos(txt), k = chaveTexto(t);
  if(k.length<4 || (CANON[campo]||{})[k]) return null;      // curto demais, ou já é igual a uma que existe
  const max = k.length>=9 ? 2 : 1;
  let melhor = null, dm = max+1;
  Object.keys(CANON[campo]||{}).forEach(k2=>{
    const d = distEdicao(k,k2,max);
    if(d<dm){ dm=d; melhor=CANON[campo][k2]; }
  });
  return melhor;
}
// Mostra, abaixo do campo, "Já existe como X" ou "Parecida com X"
function despDica(campo, inputId, hintEl, extraHtml){
  const t = limpaEspacos($(inputId).value), box = hintEl;
  let html = "", aviso = false;
  if(t){
    const igual = canonDe(campo, t);
    if(igual && igual!==t){
      html = `Já existe como <b>${escHtml(igual)}</b> — vou usar essa escrita. <button type="button" class="desp-usar" data-alvo="${inputId}" data-valor="${escHtml(igual)}">Usar agora</button>`;
    } else {
      const par = acharParecida(campo, t);
      if(par){ aviso = true; html = `Parecida com <b>${escHtml(par)}</b>. Era essa? <button type="button" class="desp-usar" data-alvo="${inputId}" data-valor="${escHtml(par)}">Usar «${escHtml(par)}»</button>`; }
    }
  }
  box.innerHTML = html + (extraHtml||"");
  box.className = "desp-full desp-hint" + (aviso ? " aviso" : "");
}
function despDescMudou(){ despDica("descricao","despDescricao",$("despDescHint")); }
function despCategoriaMudou(){
  const c = limpaEspacos($("despCategoria").value), h = $("despHint");
  if(!c){ h.textContent=""; h.className="desp-full desp-hint"; return; }
  const k = chaveTexto(c), grupo = GRUPO_POR_CHAVE[k];
  let extra = "";
  if(grupo!==undefined) extra = ` <span>Aparece no painel em: ${escHtml(grupo)}.</span>`;
  else if(CANON.categoria[k]!==undefined) extra = ` <span>Já usada antes: aparece como grupo próprio.</span>`;
  else if(!acharParecida("categoria", c)) extra = " <span>Categoria nova: vira um grupo próprio. Foi erro de digitação?</span>";
  despDica("categoria","despCategoria",h,extra);
  if(grupo===undefined && CANON.categoria[k]===undefined && !acharParecida("categoria", c)) h.className = "desp-full desp-hint aviso";
}
// Ao sair do campo: se já existe com outra escrita (maiúscula, acento, espaço), troca pela que vale
function despAjustarCampo(campo, inputId){
  const el = $(inputId), t = limpaEspacos(el.value); if(!t) { el.value = ""; return; }
  const c = canonDe(campo, t);
  el.value = (c && c!==t) ? c : t;
}
function despAjustarTudo(){
  despAjustarCampo("descricao","despDescricao"); despAjustarCampo("categoria","despCategoria");
  despAjustarCampo("forma_pagamento","despForma"); despAjustarCampo("responsavel","despResp");
  despDescMudou(); despCategoriaMudou();
}
// "mousedown" (e não só "click"): o campo perde o foco e a dica é redesenhada antes do clique terminar
function despUsarSugestao(e){
  const b = e.target.closest && e.target.closest(".desp-usar"); if(!b) return;
  e.preventDefault();
  const el = $(b.dataset.alvo); if(el){ el.value = b.dataset.valor; el.dispatchEvent(new Event("input",{bubbles:true})); }
}
document.addEventListener("mousedown", despUsarSugestao);
document.addEventListener("click", despUsarSugestao);
// Padroniza os textos de uma despesa antes de enviar (o banco confere de novo)
function despPadronizar(d){
  const out = Object.assign({}, d);
  out.descricao = canonDe("descricao", d.descricao) || limpaEspacos(d.descricao);
  out.categoria = canonDe("categoria", d.categoria) || limpaEspacos(d.categoria);
  if(d.forma_pagamento) out.forma_pagamento = canonDe("forma_pagamento", d.forma_pagamento);
  if(d.responsavel)     out.responsavel     = canonDe("responsavel", d.responsavel);
  return out;
}
// Já existe uma despesa igual (mesma data, valor e descrição)? Evita lançar duas vezes sem querer.
function despDuplicada(d, ignorarCodigo){
  const k = chaveTexto(d.descricao);
  for(const mes of Object.values(DD)) for(const ds of Object.values(mes.categorias||{})) for(const ls of Object.values(ds)){
    const l = ls.find(x=>x.codigo!==ignorarCodigo && x.raw && x.raw.data===d.data && Math.abs(Number(x.valor)-d.valor)<0.005 && chaveTexto(x.raw.descricao)===k);
    if(l) return l;
  }
  return null;
}
function despConfirmaDuplicada(d, ignorarCodigo){
  const l = despDuplicada(d, ignorarCodigo);
  return !l || confirm("Já existe uma despesa igual: "+l.data+" — "+l.raw.descricao+" — "+fBRL(l.valor)+".\n\nOK para lançar mesmo assim (ex.: duas compras iguais no mesmo dia), Cancelar para conferir.");
}
function abrirDespesa(codigo, preset){
  if(!PODE_LANCAR()) return;
  const it = codigo ? despFind(codigo) : null;
  if(codigo && !it){ mostrarToast("Não encontrei esta despesa. Recarregue o painel (Ctrl+F5).", true); return; }
  if(it && it.raw && /^\d{4}-\d{2}/.test(it.raw.data||"") && mesBloqueadoPraMim(+it.raw.data.slice(5,7), +it.raw.data.slice(0,4))){ mostrarToast("🔒 "+AVISO_MES_FECHADO, true); return; }
  DESP_EDIT = it ? it.codigo : null;
  despPreencherListas();
  const raw = it ? it.raw : (preset||{});
  const mesNum = Math.max(1, MESES_NOME.indexOf(getMesNome())+1), hoje = new Date();
  let data = raw.data||"", aviso = "";
  if(!data){
    data = (!it && hoje.getFullYear()===ANO) ? hoje.getFullYear()+"-"+pad2(hoje.getMonth()+1)+"-"+pad2(hoje.getDate()) : ANO+"-"+pad2(mesNum)+"-01";
    if(it) aviso = "Esta despesa não tinha data; coloquei o dia 1 do mês. Corrija se quiser.";
  }
  $("despTitulo").textContent = it ? "Alterar despesa" : "Nova despesa";
  $("despExcluir").style.display = (it && SOU_ADMIN()) ? "" : "none";
  $("despData").value = data;
  DESP_DATA_ORIG = it ? data : null;           // ao alterar, a caixa só é cobrada se a data mudar
  $("despDataOk").checked = false; $("despDataConf").classList.remove("erro");
  $("despConfLabel").style.display = it ? "none" : "";
  $("despValor").value = it ? String(Number(it.valor).toFixed(2)).replace(".",",") : "";
  $("despDescricao").value = raw.descricao||"";
  $("despCategoria").value = raw.categoria||"";
  $("despForma").value = raw.forma||"";
  $("despResp").value = raw.resp||"";
  $("despObs").value = raw.obs||"";
  $("despLink").value = it ? (it.comp||"") : "";
  $("despArquivo").value = "";
  ["despData","despValor","despDescricao","despCategoria","despLink"].forEach(id=>$(id).classList.remove("erro"));
  const msg = $("despMsg"); msg.style.color = "var(--muted)"; msg.textContent = aviso;
  $("despSalvar").disabled = false; $("despSalvar").textContent = "Salvar despesa";
  despCategoriaMudou(); despDescMudou();
  $("despModal").style.display = "flex"; $("despModal").scrollTop = 0;
  setTimeout(()=>{ $(it?"despValor":"despDescricao").focus(); }, 30);
}
function novaDespesaAqui(){   // dentro de uma descrição: já sugere a mesma categoria e descrição
  const l = (((DD[MES]||{}).categorias||{})[DRILL.cat]||{})[DRILL.desc]||[];
  abrirDespesa(null, l.length ? {categoria:l[0].raw.categoria, descricao:l[0].raw.descricao, forma:l[0].raw.forma, resp:l[0].raw.resp} : null);
}
let DESP_DATA_ORIG = null;
function despDataMudou(){      // mexeu na data: precisa conferir de novo
  $("despDataOk").checked = false; $("despDataConf").classList.remove("erro");
  if(DESP_EDIT) $("despConfLabel").style.display = ($("despData").value!==DESP_DATA_ORIG) ? "" : "none";
}
function despDataConfMarcou(){ if($("despDataOk").checked){ $("despDataConf").classList.remove("erro"); $("despData").classList.remove("erro"); } }
function fecharDespesa(){ $("despModal").style.display = "none"; DESP_EDIT = null; }
function despLer(){
  const g = id=>$(id).value.trim();
  ["despData","despValor","despDescricao","despCategoria","despLink"].forEach(id=>$(id).classList.remove("erro"));
  const marca = (id,m)=>{ $(id).classList.add("erro"); return {erro:m}; };
  despAjustarTudo();   // espaços e escrita padrão (o que você vê no formulário é o que será salvo)
  const d = { data:g("despData"), descricao:limpaEspacos(g("despDescricao")), categoria:limpaEspacos(g("despCategoria")), forma_pagamento:limpaEspacos(g("despForma")),
              responsavel:limpaEspacos(g("despResp")), observacao:g("despObs"), comprovante_url:g("despLink") };
  if(!dataISOvalida(d.data)) return marca("despData","Informe uma data válida.");
  if((!DESP_EDIT || d.data!==DESP_DATA_ORIG) && !$("despDataOk").checked){
    $("despDataConf").classList.add("erro");
    return marca("despData","Marque a caixa “Conferi a data”, ao lado da data, antes de salvar.");
  }
  if(mesBloqueadoPraMim(+d.data.slice(5,7), +d.data.slice(0,4))) return marca("despData","Este mês já foi fechado: só o administrador pode lançar nele. Escolha uma data em mês aberto.");
  const v = parseValorBR($("despValor").value);
  if(isNaN(v) || v<=0 || v>=1e9) return marca("despValor","Informe um valor maior que zero (ex.: 1.234,50).");
  d.valor = Math.round(v*100)/100;
  if(!d.descricao) return marca("despDescricao","Informe a descrição.");
  if(!d.categoria) return marca("despCategoria","Informe a categoria.");
  if(d.comprovante_url && !/^https:\/\/(drive|docs)\.google\.com\/\S+$/.test(d.comprovante_url))
    return marca("despLink","O link do comprovante deve ser do Google Drive (começa com https://drive.google.com/).");
  return {dados:d};
}
function lerArquivoBase64(f){
  return new Promise((ok,err)=>{ const r=new FileReader(); r.onload=()=>ok(String(r.result).split(",")[1]); r.onerror=()=>err(new Error("Não consegui ler o arquivo.")); r.readAsDataURL(f); });
}
// Guarda o arquivo na pasta do mês no Drive (pelo Apps Script) e devolve o link. A despesa em si NÃO passa por lá.
async function despEnviarArquivo(arq, dataISO){
  if(arq.size > 10*1024*1024) throw new Error("O arquivo é grande demais (máximo 10 MB).");
  const base64 = await lerArquivoBase64(arq);
  const res = await comprovFetch(URL_COMPROV, {method:"POST", body:JSON.stringify({acao:"guardar_comprovante", data:isoParaBR(dataISO),
    imagemBase64:base64, mimeType:arq.type||"application/octet-stream", nomeArquivo:arq.name})});
  const j = await res.json();
  if(!j.ok) throw new Error(j.erro||"Não consegui guardar o comprovante no Drive.");
  return j.linkComprovante;
}
function categoriaConfere(cat){
  const k = chaveTexto(cat);
  return GRUPO_POR_CHAVE[k]!==undefined || CANON.categoria[k]!==undefined ||
    confirm('A categoria "'+cat+'" ainda não existe no painel. Ela vai aparecer como um grupo novo.\n\nOK para criar assim, Cancelar para corrigir.');
}
// Recarrega as despesas do ano (e os saldos). Mostra o mês pedido e mantém você no mesmo detalhe (categoria/descrição).
async function recarregarDespesas(mesParaMostrar, renderizar){
  if(renderizar===undefined) renderizar = (TELA==="ano");
  const [saidas, cats, saldos] = await Promise.all([
    dbGetTudo("saidas?select="+SAIDAS_CAMPOS+"&ano=eq."+ANO+"&excluido_em=is.null&"+SAIDAS_ORDEM),
    dbGetTudo("categorias?select=nome_bruto,grupo&order=nome_bruto"),
    carregarSaldos(),
  ]);
  RES = saldos.res; CONF = saldos.conf; INICIO_CONTROLE = saldos.inicio;
  const drill = Object.assign({}, DRILL), mesAntes = MES;
  DD = completarMeses(montarDD(saidas, cats));
  const sel = $("mesSelect"); sel.innerHTML = "";
  Object.keys(DD).forEach(m=>{ const o=document.createElement("option"); o.value=m; o.textContent=m.replace("Despesas ",""); sel.appendChild(o); });
  if(mesParaMostrar){ const k = "Despesas "+MESES_NOME[mesParaMostrar-1]; if(DD[k]) MES = k; }
  if(!DD[MES]) MES = Object.keys(DD).pop()||"";
  sel.value = MES;
  if(!renderizar) return;
  render();
  if(ABA==="saida" && MES===mesAntes){   // volta ao mesmo detalhe, se ele ainda existir
    const cat = (DD[MES]||{}).categorias||{};
    if(drill.level>=1 && cat[drill.cat]){
      DRILL.level = 1; DRILL.cat = drill.cat;
      if(drill.level===2 && cat[drill.cat][drill.desc]){ DRILL.level = 2; DRILL.desc = drill.desc; }
      renderSaidasAtual();
    }
  }
}
async function salvarDespesaPainel(){
  const msg = $("despMsg"); msg.style.color = "var(--saida)"; msg.textContent = "";
  const r = despLer(); if(r.erro){ msg.textContent = r.erro; return; }
  const d = r.dados;
  if(!categoriaConfere(d.categoria)) { $("despCategoria").classList.add("erro"); return; }
  const orig = DESP_EDIT ? despFind(DESP_EDIT) : null;
  const mudouChave = !orig || orig.raw.data!==d.data || Math.abs(Number(orig.valor)-d.valor)>=0.005 || chaveTexto(orig.raw.descricao)!==chaveTexto(d.descricao);
  if(mudouChave && !despConfirmaDuplicada(d, DESP_EDIT)) return;   // editar só a observação não pergunta nada
  const btn = $("despSalvar"); btn.disabled = true; btn.textContent = "Salvando...";
  try{
    const arq = $("despArquivo").files[0];
    if(arq){ msg.style.color = "var(--muted)"; msg.textContent = "Enviando o comprovante para o Drive..."; d.comprovante_url = await despEnviarArquivo(arq, d.data); }
    const corpo = { data:d.data, descricao:d.descricao, categoria:d.categoria, forma_pagamento:d.forma_pagamento||null, valor:d.valor,
                    responsavel:d.responsavel||null, observacao:d.observacao||null, comprovante_url:d.comprovante_url||null };
    if(DESP_EDIT) corpo.codigo = DESP_EDIT;
    const res = await dbEscrever("POST", "rpc/salvar_despesa", {p:corpo}, "return=representation");
    if(!res || !res.codigo) throw new Error("O banco não confirmou o lançamento.");
    const novo = !DESP_EDIT;
    fecharDespesa();
    await recarregarDespesas(res.ano===ANO ? res.mes : null);
    mostrarToast((novo?"✅ Despesa lançada em ":"✅ Despesa alterada em ")+MESES_NOME[res.mes-1]+(res.ano!==ANO?"/"+res.ano+" (outro ano: troque o ano no menu para vê-la)":"")+" — "+fBRL(res.valor)+".", false, 5000);
  }catch(e){
    btn.disabled = false; btn.textContent = "Salvar despesa";
    msg.style.color = "var(--saida)"; msg.textContent = despErroTexto(e);
  }
}
async function excluirDespesa(codigo, btnEl){
  if(!codigo) return;
  if(!confirm("Excluir esta despesa? Ela sai dos totais do painel. (Fica registrada no histórico, e o arquivo do comprovante no Drive não é apagado.)")) return;
  const rotulo = btnEl ? btnEl.innerHTML : "";
  if(btnEl){ btnEl.disabled = true; btnEl.textContent = "Excluindo..."; }
  try{
    await dbEscrever("POST", "rpc/excluir_despesa", {p_codigo:codigo}, "return=representation");
    fecharDespesa();
    await recarregarDespesas(null);
    mostrarToast("🗑 Despesa excluída.", false, 4000);
  }catch(e){
    mostrarToast("❌ "+despErroTexto(e), true);
    if(btnEl){ btnEl.disabled = false; btnEl.innerHTML = rotulo; }
  }
}
document.addEventListener("keydown", e=>{ if(e.key==="Escape" && $("despModal") && $("despModal").style.display==="flex") fecharDespesa(); });

// prevComp removido — comprovantes via link do Drive

