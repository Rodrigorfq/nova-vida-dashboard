// ─── UPLOAD INTELIGENTE (IA) ───
let IA_STATE = { base64: null, mimeType: null, nomeArquivo: null, dadosExtraidos: null, linkComprovanteExistente: null };

function toggleIAPanel(){
  const panel = document.getElementById("iaUploadPanel");
  if(!panel) return;
  const abrir = panel.style.display === "none";
  panel.style.display = abrir ? "block" : "none";
  if(abrir) resetIAPanel();
}

function resetIAPanel(){
  IA_STATE = { base64:null, mimeType:null, nomeArquivo:null, dadosExtraidos:null, linkComprovanteExistente:null };
  const resultado = document.getElementById("iaResultado");
  if(resultado) resultado.innerHTML = "";
  const input = document.getElementById("iaFileInput");
  if(input) input.value = "";
  const dz = document.getElementById("iaDropzoneText");
  if(dz) dz.innerHTML = ""+icoT("enviar",14)+"Clique para selecionar a foto ou PDF do comprovante";
  const listaDrive = document.getElementById("iaListaDrive");
  if(listaDrive) listaDrive.innerHTML = "";
}


async function listarArquivosPendentesParaIA(){
  const lista = document.getElementById("iaListaDrive");
  if(!lista) return;
  lista.innerHTML = '<div style="text-align:center;padding:16px;color:var(--muted)"><div class="loader" style="margin:0 auto 8px"></div>Buscando arquivos da pasta PENDENTES...</div>';
  try{
    const res = await comprovFetch(URL_COMPROV + "?acao=listar_arquivos_pendentes&t=" + Date.now(), {method:"GET", redirect:"follow"});
    const json = await res.json();
    if(json.erro){
      lista.innerHTML = `<p style="font-size:12px;color:var(--saida);text-align:center;padding:12px 0">${escHtml(json.erro)}</p>`;
      return;
    }
    const dados = json.arquivos || {};
    const todos = [].concat(dados.pdfs||[], dados.notas||[], dados.outros||[]);
    if(todos.length === 0){
      lista.innerHTML = `<p style="font-size:12px;color:var(--muted);text-align:center;padding:12px 0">Nenhum arquivo encontrado na pasta PENDENTES.</p>`;
      return;
    }
    renderizarListaComCheckbox(lista, todos);
  }catch(e){
    lista.innerHTML = `<p style="font-size:12px;color:var(--saida);padding:8px 0">Erro: ${escHtml(e.message)}</p>`;
  }
}

// Renderiza a lista de arquivos com caixinha de marcar — permite selecionar
// vários de uma vez e mandar todos juntos para a fila de revisão.
function renderizarListaComCheckbox(lista, todos){
  lista.innerHTML = "";
  const box = div("");
  box.style.cssText = "border:1px solid var(--border);border-radius:var(--r-sm);max-height:260px;overflow-y:auto;margin-top:8px";
  todos.forEach(function(arq){
    const item = div("comp-arq-item");
    item.style.margin = "6px";
    item.style.cursor = "default";
    const icone = arq.tipo.includes("pdf") ? icoT("arquivo",14) : arq.tipo.includes("image") ? icoT("imagem",14) : icoT("clipe",14);
    item.innerHTML = `
      <input type="checkbox" class="arq-checkbox" data-id="${escHtml(arq.id)}" style="margin-right:8px;flex-shrink:0;width:17px;height:17px;cursor:pointer">
      <span class="comp-arq-icon">${icone}</span>
      <div style="flex:1;min-width:0">
        <p class="comp-arq-nome" title="${escHtml(arq.nome)}">${escHtml(arq.nome)}</p>
        <p class="comp-arq-meta">${escHtml(arq.tamanho)} · ${escHtml(arq.data)}</p>
      </div>`;
    box.appendChild(item);
  });
  lista.appendChild(box);

  const btnWrap = div("");
  btnWrap.style.marginTop = "8px";
  btnWrap.innerHTML = `<button class="comp-btn-vincular" id="btnEnviarSelecionados" style="width:100%;justify-content:center;display:flex" onclick="enviarArquivosSelecionadosParaRevisao()">${icoT("enviar",14)}Enviar selecionados para revisão</button>`;
  lista.appendChild(btnWrap);
}

// Envia todos os arquivos marcados, um por um, para a fila de "Comprovantes
// aguardando revisão" — a mesma usada pelos comprovantes vindos do celular.
async function enviarArquivosSelecionadosParaRevisao(){
  const checkboxes = document.querySelectorAll("#iaListaDrive .arq-checkbox:checked");
  if(checkboxes.length === 0){ mostrarToast("❌ Selecione pelo menos um arquivo.", true); return; }

  const ids = Array.from(checkboxes).map(function(cb){ return cb.dataset.id; });
  const btn = document.getElementById("btnEnviarSelecionados");
  if(btn) btn.disabled = true;

  let sucesso = 0, falhas = 0;
  for(let i = 0; i < ids.length; i++){
    if(btn) btn.textContent = "Enviando " + (i+1) + " de " + ids.length + "...";
    try{
      const res = await comprovFetch(URL_COMPROV, { method:"POST", body: JSON.stringify({ acao:"enviar_para_revisao", fileId: ids[i] }) });
      const json = await res.json();
      if(json.ok) sucesso++; else falhas++;
    }catch(e){ falhas++; }
  }

  mostrarToast(falhas === 0
    ? "✅ " + sucesso + " comprovante(s) enviado(s) para revisão!"
    : "⚠️ " + sucesso + " enviado(s), " + falhas + " com erro.");

  document.getElementById("iaListaDrive").innerHTML = "";
  carregarPendentes(); // atualiza o painel "Comprovantes aguardando revisão" com os novos itens
}

function analisarLinkDriveColado(){
  const input = document.getElementById("iaLinkDriveInput");
  const link = (input.value || "").trim();
  if(!link){ mostrarToast("❌ Cole um link do Drive primeiro.", true); return; }

  // Aceita qualquer formato comum de link do Drive:
  // .../file/d/ID/view  ou  ...?id=ID  ou  .../d/ID/
  let fileId = null;
  let m = link.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
  if(m) fileId = m[1];
  if(!fileId){ m = link.match(/[?&]id=([a-zA-Z0-9_-]{15,})/); if(m) fileId = m[1]; }

  if(!fileId){ mostrarToast("❌ Não consegui identificar o arquivo nesse link.", true); return; }

  input.value = "";
  analisarArquivoDriveIA(fileId, "Arquivo do Drive");
}

async function analisarArquivoDriveIA(fileId, nome){
  const resultado = document.getElementById("iaResultado");
  if(resultado) resultado.innerHTML = '<div style="text-align:center;padding:20px;color:var(--muted)"><div class="loader" style="margin:0 auto 10px"></div>Lendo o comprovante...</div>';
  const lista = document.getElementById("iaListaDrive");
  if(lista) lista.innerHTML = "";

  try{
    const res = await comprovFetch(URL_COMPROV, { method:"POST", body: JSON.stringify({ acao:"analisar_arquivo_drive", fileId: fileId }) });
    const json = await res.json();
    if(json.erro){
      if(resultado) resultado.innerHTML = `<div class="error-state" style="margin:12px 0 0"><p class="error-title">Não consegui ler o comprovante</p><p class="error-text">${escHtml(json.erro)}</p></div>`;
      return;
    }
    IA_STATE.linkComprovanteExistente = json.linkComprovante;
    IA_STATE.nomeArquivo = json.nomeArquivo || nome;
    const dz = document.getElementById("iaDropzoneText");
    if(dz) dz.innerHTML = ""+icoT("pasta",14)+"" + IA_STATE.nomeArquivo + "<br><span style='font-size:11px;color:var(--entrada)'>"+icoT("certo",14)+"Lido do Drive com sucesso — confira os dados abaixo</span>";
    renderFormExtraidoIA(json.dados);
  }catch(e){
    if(resultado) resultado.innerHTML = `<div class="error-state" style="margin:12px 0 0"><p class="error-title">Erro de conexão</p><p class="error-text">${escHtml(e.message)}</p></div>`;
  }
}

function selecionarArquivoIA(input){
  const file = input.files[0];
  if(!file) return;
  IA_STATE.nomeArquivo = file.name;
  IA_STATE.mimeType = file.type || "image/jpeg";

  const reader = new FileReader();
  reader.onload = function(e){
    IA_STATE.base64 = e.target.result.split(",")[1];
    const dz = document.getElementById("iaDropzoneText");
    if(dz) dz.innerHTML = ""+icoT("arquivo",14)+"" + file.name + "<br><span style='font-size:11px;color:var(--muted)'>Analisando com IA...</span>";
    analisarViaIA();
  };
  reader.onerror = function(){ mostrarToast("❌ Não foi possível ler o arquivo.", true); };
  reader.readAsDataURL(file);
}

async function analisarViaIA(){
  const resultado = document.getElementById("iaResultado");
  if(resultado) resultado.innerHTML = '<div style="text-align:center;padding:20px;color:var(--muted)"><div class="loader" style="margin:0 auto 10px"></div>Lendo o comprovante...</div>';

  try{
    const res = await comprovFetch(URL_COMPROV, {
      method: "POST",
      body: JSON.stringify({ acao: "analisar_comprovante", imagemBase64: IA_STATE.base64, mimeType: IA_STATE.mimeType }),
    });
    const json = await res.json();

    if(json.erro){
      if(resultado) resultado.innerHTML = `<div class="error-state" style="margin:12px 0 0"><p class="error-title">Não consegui ler o comprovante</p><p class="error-text">${escHtml(json.erro)}</p></div>`;
      return;
    }

    IA_STATE.dadosExtraidos = json.dados;
    const dz = document.getElementById("iaDropzoneText");
    if(dz) dz.innerHTML = ""+icoT("arquivo",14)+"" + IA_STATE.nomeArquivo + "<br><span style='font-size:11px;color:var(--entrada)'>"+icoT("certo",14)+"Lido com sucesso — confira os dados abaixo</span>";
    renderFormExtraidoIA(json.dados);
  }catch(e){
    if(resultado) resultado.innerHTML = `<div class="error-state" style="margin:12px 0 0"><p class="error-title">Erro de conexão</p><p class="error-text">${escHtml(e.message)}</p></div>`;
  }
}

function renderFormExtraidoIA(dados){
  const resultado = document.getElementById("iaResultado");
  if(!resultado) return;
  despPreencherListas();
  const esc = s => String(s||"").replace(/"/g,"&quot;");
  resultado.innerHTML = `
    <div style="background:var(--accent2);border:1px solid #c7d2fe;border-radius:var(--r);padding:16px;margin-top:12px">
      <p style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:12px">${icoT("faiscas",14)}Dados extraídos pela IA — confira e corrija se precisar</p>
      <div class="ia-form-grid">
        <div class="ia-form-group">
          <label class="ia-form-label">Data</label>
          <div class="data-conf" id="iaDataConf"><input class="ia-form-input" id="iaData" autocomplete="off" value="${esc(dados.data)}" placeholder="DD/MM/AAAA" oninput="dataConfMudou(this)"><label class="conf-data"><input type="checkbox" id="iaDataOk" onchange="dataConfMarcou(this)"> Conferi a data</label></div>
        </div>
        <div class="ia-form-group">
          <label class="ia-form-label">Valor (R$)</label>
          <input class="ia-form-input" id="iaValor" type="number" step="0.01" value="${Number(dados.valor)||0}">
        </div>
        <div class="ia-form-group" style="grid-column:1/-1">
          <label class="ia-form-label">Descrição / Fornecedor</label>
          <input class="ia-form-input" id="iaDescricao" list="despListaDescs" autocomplete="off" value="${esc(dados.descricao)}">
        </div>
        <div class="ia-form-group">
          <label class="ia-form-label">Categoria</label>
          <input class="ia-form-input" id="iaCategoria" list="despListaCats" value="${esc(dados.categoria_sugerida)}">
        </div>
        <div class="ia-form-group">
          <label class="ia-form-label">Forma de Pagamento</label>
          <input class="ia-form-input" id="iaForma" list="despListaFormas" autocomplete="off" value="${esc(dados.forma_pagamento)}">
        </div>
        <div class="ia-form-group">
          <label class="ia-form-label">Responsável</label>
          <input class="ia-form-input" id="iaResponsavel" list="despListaResps" autocomplete="off" value="${esc(dados.responsavel)}" placeholder="Quem efetuou o pagamento?">
        </div>
        <div class="ia-form-group" style="grid-column:1/-1">
          <label class="ia-form-label">Observação</label>
          <input class="ia-form-input" id="iaObs" value="${esc(dados.observacao)}">
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-top:14px">
        <button class="comp-btn-cancel" style="background:var(--white);border:1px solid var(--border);color:var(--slate)" onclick="resetIAPanel()">Cancelar</button>
        <button class="comp-btn-vincular" id="btnSalvarIA" onclick="salvarViaIA()">${icoT("certo",14)}Confirmar e Lançar</button>
      </div>
    </div>`;
}

async function salvarViaIA(){
  const btn = document.getElementById("btnSalvarIA");
  const volta = ()=>{ if(btn){ btn.disabled=false; btn.textContent="✅ Confirmar e Lançar"; } };
  if(btn){ btn.disabled = true; btn.textContent = "Salvando..."; }
  const erro = t=>{ mostrarToast("❌ "+t, true); volta(); };

  // O mês e o ano vêm da data do comprovante: DD/MM/AAAA
  const iso = dataBRparaISO(document.getElementById("iaData").value);
  if(!iso) return erro("Confira o campo Data (use DD/MM/AAAA): é por ela que o sistema escolhe o mês.");
  if(!dataConfExigir(document.getElementById("iaDataConf"))){ volta(); return; }
  const v = parseValorBR(document.getElementById("iaValor").value);
  if(isNaN(v) || v<=0 || v>=1e9) return erro("Confira o valor (maior que zero).");
  if(!limpaEspacos(document.getElementById("iaDescricao").value)) return erro("Informe a descrição.");
  if(!limpaEspacos(document.getElementById("iaCategoria").value)) return erro("Informe a categoria.");
  const pad = despPadronizar({ data:iso, valor:Math.round(v*100)/100,
    descricao:limpaEspacos(document.getElementById("iaDescricao").value), categoria:limpaEspacos(document.getElementById("iaCategoria").value),
    forma_pagamento:limpaEspacos(document.getElementById("iaForma").value), responsavel:limpaEspacos(document.getElementById("iaResponsavel").value) });
  const descricao = pad.descricao, categoria = pad.categoria;
  if(!categoriaConfere(categoria)){ volta(); return; }
  if(!despConfirmaDuplicada(pad, null)){ volta(); return; }

  try{
    // 1) arquivo no Drive (pasta do mês)
    const envio = { acao:"guardar_comprovante", data:isoParaBR(iso) };
    if(IA_STATE.linkComprovanteExistente){
      envio.linkComprovanteExistente = IA_STATE.linkComprovanteExistente;   // já estava no Drive: só move para a pasta do mês
    } else {
      envio.imagemBase64 = IA_STATE.base64; envio.mimeType = IA_STATE.mimeType; envio.nomeArquivo = IA_STATE.nomeArquivo;
    }
    const j = await (await comprovFetch(URL_COMPROV, { method:"POST", body: JSON.stringify(envio) })).json();
    if(!j.ok) throw new Error(j.erro||"Não consegui guardar o comprovante no Drive.");
    // 2) despesa no banco
    const res = await dbEscrever("POST", "rpc/salvar_despesa", {p:{
      data:iso, descricao:descricao, categoria:categoria, valor:Math.round(v*100)/100,
      forma_pagamento:pad.forma_pagamento||null,
      responsavel:pad.responsavel||null,
      observacao:document.getElementById("iaObs").value.trim()||null,
      comprovante_url:j.linkComprovante||null }}, "return=representation");
    if(!res || !res.codigo) throw new Error("O banco não confirmou o lançamento.");
    mostrarToast("✅ Despesa lançada em "+MESES_NOME[res.mes-1]+" — "+fBRL(res.valor)+".");
    toggleIAPanel();
    recarregarDespesas(res.ano===ANO ? res.mes : null, false).catch(e=>console.warn("Falha ao recarregar despesas:", e.message));
  }catch(e){
    mostrarToast("❌ "+despErroTexto(e), true);
    volta();
  }
}

function mostrarToast(msg, erro=false, ms=3000){
  const t = document.createElement("div");
  t.className = "comp-toast" + (erro?" erro":"");
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(()=>{ t.style.opacity="0"; t.style.transition="opacity .3s"; setTimeout(()=>t.remove(), 300); }, ms);
}

