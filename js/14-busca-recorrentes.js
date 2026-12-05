// ─── BUSCA DE DESPESAS RECORRENTES ───
let ULTIMA_BUSCA_COM_COMPROVANTE = [];
let ULTIMA_BUSCA_TODOS = [];
let ULTIMA_BUSCA_TERMO = "";

function renderBuscaDespesas(el){
  const card = div("chart-card fade-in");
  card.style.marginBottom = "16px";
  card.innerHTML = `
    <div class="chart-card-hdr">
      <p class="chart-card-title">${icoT("busca",14)}Buscar despesa recorrente</p>
      <p class="chart-card-sub">Veja quantas vezes um pagamento se repetiu ao longo do ano, o gasto mês a mês, e baixe todos os comprovantes de uma vez</p>
    </div>
    <div class="busca-input-wrap">
      <input class="busca-input" id="buscaDespInput" placeholder="Ex: Aluguel - Calil, Light, Águas do Rio..." oninput="executarBuscaDespesas()">
    </div>
    <div id="buscaDespResultado"></div>`;
  el.appendChild(card);
}

// Remove acentos e deixa em minúsculas, pra busca não se importar com
// diferenças de acentuação (ex: "combustível" bate com "combustivel")
function normalizarTexto(s){
  return String(s||"")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, ""); // remove os acentos
}

function buscarDespesasPorTermo(termo){
  const termoLower = normalizarTexto(termo).trim();
  const resultados = [];
  Object.keys(DD).forEach(function(mesKey){
    const cat = DD[mesKey].categorias || DD[mesKey];
    const mesNome = mesKey.replace(/^Despesas\s*\(?/i,"").replace(/\)\s*$/,"").toUpperCase().trim();
    Object.entries(cat||{}).forEach(function(entradaCat){
      var catNome = entradaCat[0], descs = entradaCat[1];
      Object.entries(descs).forEach(function(entradaDesc){
        var descNome = entradaDesc[0], lans = entradaDesc[1];
        var bate = normalizarTexto(descNome).includes(termoLower) || normalizarTexto(catNome).includes(termoLower);
        if(!bate) return;
        lans.forEach(function(l){
          resultados.push({ mesKey: mesKey, mesNome: mesNome, cat: catNome, desc: descNome,
            obs: l.obs, resp: l.resp, data: l.data, forma: l.forma, valor: l.valor, comp: l.comp });
        });
      });
    });
  });
  return resultados;
}

function executarBuscaDespesas(){
  const inputEl = document.getElementById("buscaDespInput");
  const resultadoEl = document.getElementById("buscaDespResultado");
  if(!inputEl || !resultadoEl) return;
  const termo = inputEl.value;

  if(termo.trim().length < 2){
    resultadoEl.innerHTML = termo.trim().length ? '<p style="font-size:12px;color:var(--muted);padding:8px 0 0">Digite pelo menos 2 letras...</p>' : "";
    return;
  }

  const encontrados = buscarDespesasPorTermo(termo);
  if(encontrados.length === 0){
    resultadoEl.innerHTML = '<p style="font-size:13px;color:var(--muted);padding:20px 0;text-align:center">Nenhuma despesa encontrada com esse termo.</p>';
    return;
  }

  const ORDEM_MESES = ["JANEIRO","FEVEREIRO","MARÇO","ABRIL","MAIO","JUNHO","JULHO","AGOSTO","SETEMBRO","OUTUBRO","NOVEMBRO","DEZEMBRO"];
  encontrados.sort(function(a,b){ return ORDEM_MESES.indexOf(a.mesNome) - ORDEM_MESES.indexOf(b.mesNome); });

  const totalValor = encontrados.reduce(function(s,r){ return s+(r.valor||0); }, 0);
  const comComprovante = encontrados.filter(function(r){ return r.comp && r.comp.length > 5; });
  ULTIMA_BUSCA_COM_COMPROVANTE = comComprovante;
  ULTIMA_BUSCA_TODOS = encontrados;
  ULTIMA_BUSCA_TERMO = termo.trim();

  const porMes = {};
  encontrados.forEach(function(r){ porMes[r.mesNome] = (porMes[r.mesNome]||0) + (r.valor||0); });
  const mesesComDados = ORDEM_MESES.filter(function(m){ return porMes[m] !== undefined; });

  resultadoEl.innerHTML = `
    <div class="busca-summary-card">
      <div><p class="busca-summary-num">${encontrados.length}x</p><p class="busca-summary-label">ocorrências</p></div>
      <div><p class="busca-summary-num">${fBRL(totalValor)}</p><p class="busca-summary-label">total gasto</p></div>
      <div><p class="busca-summary-num">${comComprovante.length}</p><p class="busca-summary-label">com comprovante</p></div>
    </div>
    <div style="height:200px;margin-bottom:18px"><canvas id="buscaChartMensal"></canvas></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
      <p style="font-size:13px;font-weight:700;color:var(--navy)">Lançamentos encontrados</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="topbar-btn" onclick="baixarPlanilhaResumoBusca()">${icoT("barras",14)}Baixar planilha resumo</button>
        <button class="topbar-btn ativo" id="btnBaixarZip" onclick="baixarComprovantesEmLote()" ${comComprovante.length===0?"disabled":""}>${icoT("baixar",14)}Baixar todos os comprovantes (${comComprovante.length})</button>
      </div>
    </div>
    <div id="buscaListaResultados"></div>`;

  const lista = document.getElementById("buscaListaResultados");
  const contaMes = {};
  encontrados.forEach(function(r){ contaMes[r.mesNome] = (contaMes[r.mesNome]||0) + 1; });
  let mesAtualLista = null;
  encontrados.forEach(function(r){
    if(r.mesNome !== mesAtualLista){
      // Divisão entre os meses: título do mês + quantos lançamentos + total do mês
      mesAtualLista = r.mesNome;
      const sep = document.createElement("div");
      sep.className = "busca-mes-sep";
      sep.setAttribute("data-mes-grupo", r.mesNome);
      const nomeBonito = r.mesNome.charAt(0) + r.mesNome.slice(1).toLowerCase();
      const n = contaMes[r.mesNome];
      sep.innerHTML = `<span class="busca-mes-nome">${escHtml(nomeBonito)}${ANO ? " · " + escHtml(ANO) : ""}</span>
        <span class="busca-mes-info">${n} lançamento${n>1?"s":""} · <b>${fBRL(porMes[r.mesNome])}</b></span>`;
      lista.appendChild(sep);
    }
    const item = document.createElement("div");
    item.className = "busca-resultado-item";
    const temComp = r.comp && r.comp.length > 5;
    item.innerHTML = `
      <div style="flex:1;min-width:0">
        <p style="font-size:13px;font-weight:600;color:var(--navy)">${escHtml(r.desc)}</p>
        <div class="busca-resultado-meta">
          <span>${icoT("calendario",14)}${escHtml(r.data||'—')}</span>
          <span>${icoT("pasta",14)}${escHtml(r.cat)}</span>
          ${r.obs && r.obs!=="—" ? `<span>${icoT("mensagem",14)}${escHtml(r.obs)}</span>` : ""}
        </div>
      </div>
      <div style="text-align:right;flex-shrink:0">
        <p style="font-size:13px;font-weight:700;color:var(--saida)">${fBRL(r.valor)}</p>
        ${temComp
          ? `<a href="${urlSegura(r.comp)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:#0369a1;text-decoration:none;font-weight:600">${icoT("link",14)}Ver comprovante</a>`
          : `<span style="font-size:11px;color:var(--muted)">Sem comprovante</span>`}
      </div>`;
    lista.appendChild(item);
  });

  setTimeout(function(){
    const canvas = document.getElementById("buscaChartMensal");
    if(!canvas) return;
    if(charts.buscaMensal){ try{ charts.buscaMensal.destroy(); }catch(e){} }
    charts.buscaMensal = novoChart(canvas, {
      type: "bar",
      data: {
        labels: mesesComDados.map(function(m){ return m.charAt(0) + m.slice(1,3).toLowerCase(); }),
        datasets: [{ label: "Gasto mensal", data: mesesComDados.map(function(m){ return porMes[m]; }), backgroundColor: "rgba(192,39,45,.78)", borderRadius: 4 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: function(ctx){ return " " + fBRL(ctx.raw); } } }
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 11 }, color: "#94a3b8" } },
          y: { grid: { color: "rgba(0,0,0,.04)" }, ticks: { font: { size: 11 }, color: "#94a3b8", callback: function(v){ return fK(v); } }, beginAtZero: true }
        }
      }
    });
  }, 60);
}

function baixarPlanilhaResumoBusca(){
  if(!ULTIMA_BUSCA_TODOS || ULTIMA_BUSCA_TODOS.length === 0) return;

  const esc = function(v){
    const s = String(v==null ? "" : v).replace(/"/g, '""');
    return '"' + s + '"';
  };
  const cabecalho = ["Data","Mês","Descrição","Categoria","Forma de Pagamento","Responsável","Observação","Valor (R$)","Tem Comprovante","Link do Comprovante"];
  const linhas = [cabecalho.map(esc).join(";")];

  ULTIMA_BUSCA_TODOS.forEach(function(r){
    const temComp = r.comp && r.comp.length > 5;
    linhas.push([
      r.data || "",
      r.mesNome || "",
      r.desc || "",
      r.cat || "",
      r.forma || "",
      r.resp || "",
      r.obs || "",
      Number(r.valor||0).toFixed(2).replace(".", ","),
      temComp ? "Sim" : "Não",
      temComp ? r.comp : "",
    ].map(esc).join(";"));
  });

  const totalValor = ULTIMA_BUSCA_TODOS.reduce(function(s,r){ return s+(r.valor||0); }, 0);
  linhas.push("");
  linhas.push([esc("TOTAL"),"","","","","","",esc(totalValor.toFixed(2).replace(".", ",")),"",""].join(";"));

  const csv = "\uFEFF" + linhas.join("\r\n"); // \uFEFF = BOM, garante acentos corretos no Excel
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const nomeArquivo = "Resumo-" + (ULTIMA_BUSCA_TERMO || "despesas").replace(/[^a-zA-Z0-9]+/g, "-") + ".csv";

  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  mostrarToast("📊 Planilha resumo baixada!");
}

function baixarComprovantesEmLote(){
  if(!ULTIMA_BUSCA_COM_COMPROVANTE || ULTIMA_BUSCA_COM_COMPROVANTE.length === 0) return;

  const fileIds = ULTIMA_BUSCA_COM_COMPROVANTE.map(function(r){
    const m = (r.comp||"").match(/\/d\/([a-zA-Z0-9_-]+)/);
    return m ? m[1] : null;
  }).filter(Boolean);

  if(fileIds.length === 0){ mostrarToast("❌ Nenhum arquivo válido encontrado.", true); return; }

  const btn = document.getElementById("btnBaixarZip");
  const textoOriginal = btn ? btn.textContent : "";
  if(btn){ btn.disabled = true; btn.textContent = "Preparando ZIP..."; }

  comprovFetch(URL_COMPROV, { method: "POST", body: JSON.stringify({ acao: "baixar_zip", fileIds: fileIds }) })
    .then(function(r){ return r.json(); })
    .then(function(json){
      if(json.erro){
        mostrarToast("❌ Erro: " + json.erro, true);
        if(btn){ btn.disabled=false; btn.textContent=textoOriginal; }
        return;
      }
      const link = document.createElement("a");
      link.href = "data:application/zip;base64," + json.zipBase64;
      link.download = json.nomeArquivo || "comprovantes.zip";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      mostrarToast("✅ Download iniciado!");
      if(btn){ btn.disabled=false; btn.textContent=textoOriginal; }
    })
    .catch(function(e){
      mostrarToast("❌ Erro de conexão: " + e.message, true);
      if(btn){ btn.disabled=false; btn.textContent=textoOriginal; }
    });
}
