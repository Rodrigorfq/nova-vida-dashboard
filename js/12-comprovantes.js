// ─── COMPROVANTES / VINCULADOR ───
let COMPROV_STATE = {
  despSel: null,
  arqSel: null,
  despesas: {},
  arquivos: {},
  carregando: false,
};

function renderComprovantes(el){
  // Sem seletor de ano/mês: o mês de cada lançamento vem da data do próprio comprovante.
  // Header
  const hdr = div("fade-in");
  hdr.style.cssText = "margin-bottom:16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;";
  hdr.innerHTML = `
    <div>
      <p style="font-size:18px;font-weight:800;color:var(--navy)">Comprovantes</p>
      <p style="font-size:13px;color:var(--muted);margin-top:2px">Envie novos comprovantes com leitura automática, ou pesquise despesas já lançadas</p>
    </div>`;

  const btnNovoIA = document.createElement("button");
  btnNovoIA.className = "topbar-btn ativo";
  btnNovoIA.innerHTML = ""+icoT("faiscas",14)+"Novo comprovante com IA";
  btnNovoIA.onclick = function(){ toggleIAPanel(); };
  hdr.appendChild(btnNovoIA);

  el.appendChild(hdr);

  // Painel de upload inteligente (IA) — oculto por padrão
  const iaPanel = div("fade-in");
  iaPanel.id = "iaUploadPanel";
  iaPanel.style.cssText = "display:none;background:var(--white);border:1px solid var(--border);border-radius:var(--r);padding:18px;margin-bottom:16px;box-shadow:var(--shadow-sm)";
  iaPanel.innerHTML = `
    <p style="font-size:14px;font-weight:700;color:var(--navy);margin-bottom:10px">${icoT("enviar",14)}Adicionar novo comprovante com leitura automática</p>
    <label class="ia-upload-dropzone" for="iaFileInput">
      <span id="iaDropzoneText">${icoT("enviar",14)}Clique para selecionar a foto ou PDF do comprovante</span>
    </label>
    <input type="file" id="iaFileInput" accept="image/*,.pdf" style="display:none" onchange="selecionarArquivoIA(this)">
    <p style="text-align:center;font-size:12px;color:var(--muted);margin:10px 0">— ou —</p>
    <button class="topbar-btn" style="width:100%;justify-content:center" onclick="listarArquivosPendentesParaIA()">${icoT("pino",14)}Escolher da pasta PENDENTES (PIX aguardando lançamento)</button>
    <div id="iaListaDrive"></div>
    <p style="text-align:center;font-size:12px;color:var(--muted);margin:10px 0">— ou —</p>
    <div style="display:flex;gap:8px">
      <input class="ia-form-input" id="iaLinkDriveInput" placeholder="Cole aqui o link do Drive (compartilhar → copiar link)" style="flex:1">
      <button class="comp-btn-vincular" style="flex-shrink:0" onclick="analisarLinkDriveColado()">Analisar</button>
    </div>
    <div id="iaResultado"></div>`;
  el.appendChild(iaPanel);

  // Fila de pendentes — comprovantes enviados pela página de captura (celular do gabinete)
  renderPendentes(el);

  // Busca de despesas recorrentes
  renderBuscaDespesas(el);
}

// ─── FILA DE PENDENTES (comprovantes capturados pelo celular, aguardando revisão) ───
let PENDENTES_CACHE = [];

function renderPendentes(el){
  const card = div("chart-card fade-in");
  card.id = "pendentesCard";
  card.style.marginBottom = "16px";
  card.innerHTML = `
    <div class="chart-card-hdr" style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">
      <div>
        <p class="chart-card-title">${icoT("baixar",14)}Comprovantes aguardando revisão</p>
        <p class="chart-card-sub">Enviados pela página de captura do celular — confira os dados antes de lançar oficialmente</p>
      </div>
      <button class="topbar-btn" onclick="carregarPendentes()">${icoT("atualizar",14)}Atualizar</button>
    </div>
    <div id="pendentesLista"><div style="text-align:center;padding:20px;color:var(--muted)">Carregando...</div></div>`;
  el.appendChild(card);
  carregarPendentes();
}

async function carregarPendentes(){
  const lista = document.getElementById("pendentesLista");
  if(!lista) return;
  try{
    const res = await comprovFetch(URL_COMPROV + "?acao=listar_pendentes&t=" + Date.now(), {method:"GET", redirect:"follow"});
    const json = await res.json();
    if(json.erro){ lista.innerHTML = `<p style="font-size:13px;color:var(--saida);padding:12px 0">Erro: ${escHtml(json.erro)}</p>`; return; }
    PENDENTES_CACHE = json.pendentes || [];
    renderListaPendentes();
  }catch(e){
    lista.innerHTML = `<p style="font-size:13px;color:var(--saida);padding:12px 0">Erro de conexão: ${escHtml(e.message)}</p>`;
  }
}

function renderListaPendentes(){
  const lista = document.getElementById("pendentesLista");
  if(!lista) return;
  if(PENDENTES_CACHE.length === 0){
    lista.innerHTML = '<p style="font-size:13px;color:var(--muted);padding:16px 0;text-align:center">Nenhum comprovante aguardando revisão. '+icoT("certo",14)+'</p>';
    return;
  }
  lista.innerHTML = "";
  despPreencherListas();
  const esc = s => String(s||"").replace(/"/g,"&quot;");
  PENDENTES_CACHE.forEach(function(p){
    const item = div("comp-desp-item tem-comp");
    item.style.cursor = "default";
    item.innerHTML = `
      <div class="pend-topo">
        <div style="min-width:0">
          <p class="comp-desp-desc">${escHtml(p.descricao || "(sem descrição)")}</p>
          <div class="comp-desp-meta">
            <span>${icoT("enviar",14)}Enviado por ${escHtml(p.enviadoPor||"—")} em ${escHtml(p.dataEnvio||"—")}</span>
          </div>
        </div>
        <a class="pend-foto" href="${urlSegura(p.comp)}" target="_blank" rel="noopener noreferrer">${icoT("link",14)}Ver foto do comprovante</a>
      </div>
      <div class="ia-form-grid">
        <div class="ia-form-group" style="grid-column:1/-1"><label class="ia-form-label">Data (DD/MM/AAAA — define o mês)</label>
          <div class="data-conf"><input class="ia-form-input" data-campo="data" autocomplete="off" value="${esc(p.data)}" oninput="dataConfMudou(this)"><label class="conf-data"><input type="checkbox" data-conf="1" onchange="dataConfMarcou(this)"> Conferi a data</label></div></div>
        <div class="ia-form-group" style="grid-column:1/-1"><label class="ia-form-label">Descrição</label><input class="ia-form-input" data-campo="descricao" list="despListaDescs" autocomplete="off" value="${esc(p.descricao)}"></div>
        <div class="ia-form-group"><label class="ia-form-label">Valor (R$)</label><input class="ia-form-input" data-campo="valor" type="number" inputmode="decimal" step="0.01" value="${Number(p.valor)||0}"></div>
        <div class="ia-form-group"><label class="ia-form-label">Categoria</label><input class="ia-form-input" data-campo="categoria" list="despListaCats" value="${esc(p.categoria)}"></div>
        <div class="ia-form-group"><label class="ia-form-label">Forma de pagamento</label><input class="ia-form-input" data-campo="forma" list="despListaFormas" autocomplete="off" value="${esc(p.forma)}"></div>
        <div class="ia-form-group"><label class="ia-form-label">Responsável</label><input class="ia-form-input" data-campo="responsavel" list="despListaResps" autocomplete="off" placeholder="Quem efetuou o pagamento?"></div>
        <div class="ia-form-group" style="grid-column:1/-1"><label class="ia-form-label">Observação</label><input class="ia-form-input" data-campo="observacao" value="${esc(p.observacao)}"></div>
      </div>
      <div class="pend-acoes">
        <button class="comp-btn-cancel" style="background:var(--white);border:1px solid var(--border);color:var(--saida)" data-pid="${esc(p.id)}" onclick="rejeitarPendenteUI(this.dataset.pid, this)">${icoT("fechar",14)}Rejeitar</button>
        <button class="comp-btn-vincular" data-pid="${esc(p.id)}" data-comp="${esc(p.comp)}" onclick="aprovarPendenteUI(this.dataset.pid, this.dataset.comp, this)">${icoT("certo",14)}Aprovar e Lançar</button>
      </div>`;
    lista.appendChild(item);
  });
}

// Caixa "Conferi a data" (pendentes e formulário da IA): mexer na data desmarca; lançar sem marcar é bloqueado
function dataConfMudou(inp){ const w=inp.closest(".data-conf"); w.classList.remove("erro"); const c=w.querySelector("input[type=checkbox]"); if(c) c.checked=false; }
function dataConfMarcou(cb){ if(cb.checked) cb.closest(".data-conf").classList.remove("erro"); }
function dataConfExigir(wrap){
  const c = wrap && wrap.querySelector("input[type=checkbox]");
  if(c && c.checked) return true;
  if(wrap){ wrap.classList.add("erro"); const i=wrap.querySelector("input:not([type=checkbox])"); if(i&&i.focus) i.focus(); }
  mostrarToast("❌ Marque a caixa “Conferi a data”, ao lado da data, antes de lançar.", true);
  return false;
}
function lerCamposPendente(container){
  const campos = {};
  container.querySelectorAll("[data-campo]").forEach(function(inp){ campos[inp.dataset.campo] = inp.value; });
  return campos;
}

async function aprovarPendenteUI(id, comp, btnEl){
  const item = btnEl.closest(".comp-desp-item");
  const c = lerCamposPendente(item);
  const erro = t=>{ mostrarToast("❌ "+t, true); };
  const iso = dataBRparaISO(c.data);
  if(!iso) return erro("Confira a Data (use DD/MM/AAAA): é por ela que o painel escolhe o mês.");
  if(!dataConfExigir(item.querySelector(".data-conf"))) return;
  const v = parseValorBR(c.valor);
  if(isNaN(v) || v<=0 || v>=1e9) return erro("Confira o valor (maior que zero).");
  if(!String(c.descricao||"").trim()) return erro("Informe a descrição.");
  if(!limpaEspacos(c.categoria)) return erro("Informe a categoria.");
  const restoId = String(id).replace(/[^A-Za-z0-9]/g,"").slice(0,8).toUpperCase();
  const pad = despPadronizar({ data:iso, descricao:limpaEspacos(c.descricao), categoria:limpaEspacos(c.categoria), forma_pagamento:limpaEspacos(c.forma), responsavel:limpaEspacos(c.responsavel), valor:Math.round(v*100)/100 });
  const cat = pad.categoria;
  if(!categoriaConfere(cat)) return;
  if(!despConfirmaDuplicada(pad, "P-"+restoId)) return;
  btnEl.disabled = true; btnEl.textContent = "Salvando...";
  try{
    // 1) grava no banco (o código vem do próprio comprovante: se repetir, não duplica)
    const corpo = { data:iso, descricao:pad.descricao, categoria:cat, forma_pagamento:pad.forma_pagamento||null, valor:pad.valor,
                    responsavel:pad.responsavel||null, observacao:String(c.observacao||"").trim()||null, comprovante_url:comp||null };
    if(restoId.length>=3) corpo.codigo = "P-"+restoId;
    const res = await dbEscrever("POST", "rpc/salvar_despesa", {p:corpo}, "return=representation");
    if(!res || !res.codigo) throw new Error("O banco não confirmou o lançamento.");
    // 2) tira da fila e move o arquivo para a pasta do mês (Drive)
    let fila = false;
    try{
      const r2 = await comprovFetch(URL_COMPROV, { method:"POST", body: JSON.stringify({ acao:"finalizar_pendente", id:id, mes:MESES_NOME[res.mes-1].toUpperCase(), ano:+iso.slice(0,4) }) });
      fila = !!(await r2.json()).ok;
    }catch(e){ fila = false; }
    if(fila) mostrarToast("✅ Aprovado e lançado em "+MESES_NOME[res.mes-1]+".");
    else mostrarToast("⚠️ A despesa foi lançada, mas não consegui tirar o comprovante da fila. Clique em Aprovar de novo (não duplica).", true, 7000);
    recarregarDespesas(res.ano===ANO ? res.mes : null, false).catch(e=>console.warn("Falha ao recarregar despesas:", e.message));
    carregarPendentes();
  }catch(e){
    mostrarToast("❌ "+despErroTexto(e), true);
    btnEl.disabled=false; btnEl.textContent="✅ Aprovar e Lançar";
  }
}

async function rejeitarPendenteUI(id, btnEl){
  if(!confirm("Rejeitar este comprovante?")) return;
  const apagarArquivo = confirm("Também apagar o arquivo do Drive?\n\nRecomendado se você for enviar o comprovante de novo — evita ficar com arquivos duplicados. O arquivo vai para a lixeira do Drive (não é apagado de forma definitiva).");
  btnEl.disabled = true;
  try{
    const res = await comprovFetch(URL_COMPROV, { method:"POST", body: JSON.stringify({ acao:"rejeitar_pendente", id: id, apagarArquivo: apagarArquivo }) });
    const json = await res.json();
    if(json.ok){
      mostrarToast(apagarArquivo ? "🗑 Rejeitado e arquivo movido para a lixeira do Drive." : "🗑 Rejeitado.");
      carregarPendentes();
    } else {
      mostrarToast("❌ Erro: " + (json.erro||"Falha"), true);
      btnEl.disabled = false;
    }
  }catch(e){
    mostrarToast("❌ Erro de conexão: " + e.message, true);
    btnEl.disabled = false;
  }
}

