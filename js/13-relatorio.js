// ═══════════════════════════════════════════════════════
// RELATÓRIO DO MÊS — apanhado dos meses anteriores + detalhe
// do mês vigente (aberto a partir da Visão Geral)
// ═══════════════════════════════════════════════════════

// Calcula, a partir dos dados já carregados (DD/DE/DF), todas as métricas
// de um mês. Reaproveitado tanto pra exibir na tela quanto pra enviar à IA.
function calcularMetricasParaMes(mesKeyDD){
  const desp = DD[mesKeyDD] || {};
  const cat  = desp.categorias || desp;
  const tot  = totaisDoMes(mesKeyDD);          // totais do banco (mesma fonte das outras telas)
  const tD   = tot.saidas;
  const ek   = getEntKey(mesKeyDD);
  const ent  = ek ? DE[ek] : null;
  const t    = ent ? (ent.total||{}) : {};
  const tE   = tot.entradas;
  const nomeMes = mesKeyDD.replace("Despesas(","").replace(")","").replace("Despesas ","").trim().toUpperCase();
  const folhaTotal = (DF[nomeMes] && DF[nomeMes].totalGeral) || 0;
  const catTots = Object.entries(cat||{}).map(([n,d])=>({nome:n, valor:sumCat({x:d})})).sort((a,b)=>b.valor-a.valor);
  const topCategorias = catTots.map(c=>({nome:c.nome, valor:c.valor, pct: tD ? (c.valor/tD*100) : 0}));
  return {
    mes: nomeMes,
    mesKeyDD,
    entradas: { total:tE, dizimo:t.dizimo||0, oferta:t.oferta||0, campanha:t.campanha||0, pix:t.totalPix||0, totalPix:t.totalPix||0, pixCora:t.pixCora||0, pixCaixa1:t.pixCaixa1||0, pixCaixa2:t.pixCaixa2||0 },
    saidas:   { total:tD, catedral:t.catedral||0, extra:t.extra||0, folha:folhaTotal, topCategorias },
    saldo: tot.saldo,
    diverge: tot.diverge, tot,
  };
}

// Monta o pacote completo de métricas (mês atual + anterior + variação +
// histórico) usado tanto pra exibir o relatório quanto pra enviar à IA.
function montarMetricasRelatorio(mesAtualKey){
  const meses = Object.keys(DD);
  const idx = meses.indexOf(mesAtualKey);
  const atual = calcularMetricasParaMes(mesAtualKey);
  const mesAnteriorKey = idx > 0 ? meses[idx-1] : null;
  let anterior = null, variacao = null;
  if(mesAnteriorKey){
    anterior = calcularMetricasParaMes(mesAnteriorKey);
    variacao = {
      entradasPct: anterior.entradas.total ? ((atual.entradas.total - anterior.entradas.total) / anterior.entradas.total * 100) : 0,
      saidasPct:   anterior.saidas.total   ? ((atual.saidas.total   - anterior.saidas.total)   / anterior.saidas.total   * 100) : 0,
    };
  }
  const historicoKeys = meses.slice(Math.max(0, idx-5), idx+1); // até 6 meses, incluindo o atual
  const historico = historicoKeys.map(k=>{
    const c = calcularMetricasParaMes(k);
    return { mes:c.mes, entradas:c.entradas.total, saidas:c.saidas.total, saldo:c.saldo };
  });
  // Meses anteriores ao atual (para a seção de histórico/apanhado)
  const anterioresKeys = meses.slice(0, idx);
  const anterioresTodos = anterioresKeys.map(calcularMetricasParaMes);
  return { mesAtual: atual.mes, mesAnteriorNome: anterior?anterior.mes:null, atual, anterior, variacao, historico, anterioresTodos };
}

function renderRelatorio(el){ renderRelatorioConteudo(el); }

function renderRelatorioConteudo(el){
  const metricas = montarMetricasRelatorio(MES);
  const nm = metricas.mesAtual;

  // Cabeçalho de impressão (só aparece no papel)
  const printHdr = div("rel-print-header");
  printHdr.innerHTML = `<img src="${LOGOS["horizontal-escuro"]}" alt="Igreja Cristã Nova Vida · Rocha Miranda" style="height:46px;width:auto;margin-bottom:10px;display:block">
    <h2 style="font-size:20px;margin-bottom:4px">Relatório Financeiro Mensal — ${nm} / ${ANO}</h2>
    <p style="font-size:12px;color:#666">Igreja Cristã Nova Vida de Rocha Miranda · gerado em ${new Date().toLocaleDateString("pt-BR")}</p>
    <hr style="margin:10px 0;border:none;border-top:1px solid #ccc">`;
  el.appendChild(printHdr);

  // Barra de ações (não imprime)
  const acoes = div("rel-no-print fade-in");
  acoes.style.cssText = "display:flex;justify-content:space-between;gap:8px;margin-bottom:16px;flex-wrap:wrap";
  acoes.innerHTML = `<button class="topbar-btn" id="relVoltar" onclick="trocarAba('geral')">← Voltar à Visão Geral</button>
    <button class="topbar-btn" id="btnImprimirRel" onclick="imprimirRelatorio()">${icoT("arquivo",14)}Imprimir / Salvar PDF</button>`;
  el.appendChild(acoes);

  // ── SEÇÃO 1: APANHADO DOS MESES ANTERIORES ──
  const labelHist = div("rel-section-label"); labelHist.textContent = "Histórico · Meses Anteriores";
  el.appendChild(labelHist);

  if(metricas.anterioresTodos.length === 0){
    const aviso = div("rel-banner");
    aviso.innerHTML = icoT("pino",14) + escHtml(nm + " é o primeiro mês registrado no sistema — ainda não há meses anteriores para comparar.");
    el.appendChild(aviso);
  } else {
    const tbl = div("table-card fade-in");
    tbl.innerHTML = `<table><thead><tr><th>Mês</th><th class="td-right">Entradas</th><th class="td-right">Saídas</th><th class="td-right">Saldo</th></tr></thead><tbody id="relTblHistorico"></tbody></table>`;
    el.appendChild(tbl);
    const tb = tbl.querySelector("#relTblHistorico");
    metricas.anterioresTodos.forEach(m=>{
      const tr = document.createElement("tr");
      tr.innerHTML = `<td class="td-bold">${m.mes}</td><td class="td-right td-green">${fBRL(m.entradas.total)}</td><td class="td-right td-red">${fBRL(m.saidas.total)}</td><td class="td-right" style="font-weight:700;color:${m.saldo>=0?"var(--saldo-pos)":"var(--saida)"}">${fBRL(m.saldo)}</td>`;
      tb.appendChild(tr);
    });
    rotularTabela(tbl.querySelector("table"));
  }

  // Gráfico comparativo (até 6 meses, incluindo o atual)
  if(metricas.historico.length > 1){
    const card = div("chart-card fade-in");
    card.style.marginTop = "14px";
    card.innerHTML = `<div class="chart-card-hdr"><p class="chart-card-title">Comparativo — Últimos Meses</p><p class="chart-card-sub">Entradas vs Saídas</p></div><div style="height:240px"><canvas id="relChartHist"></canvas></div>`;
    el.appendChild(card);
    setTimeout(()=>{
      const canvas = document.getElementById("relChartHist"); if(!canvas) return;
      charts.relHist = novoChart(canvas, {
        type: "bar",
        data: {
          labels: metricas.historico.map(h=>h.mes),
          datasets: [
            { label:"Entradas", data: metricas.historico.map(h=>h.entradas), backgroundColor:"#16803d", borderRadius:4 },
            { label:"Saídas",   data: metricas.historico.map(h=>h.saidas),   backgroundColor:"#c0272d", borderRadius:4 },
          ]
        },
        options: {
          responsive:true, maintainAspectRatio:false,
          plugins:{ legend:{position:"top", labels:{usePointStyle:true,pointStyleWidth:10,font:{size:12,weight:"600"},color:"#475569",padding:16}},
            tooltip:{callbacks:{label:ctx=>` ${ctx.dataset.label}: ${fBRL(ctx.raw)}`}} },
          scales:{ x:{grid:{display:false},ticks:{font:{size:11,weight:"600"},color:"#94a3b8"}}, y:{ticks:{font:{size:11},color:"#94a3b8",callback:v=>fK(v)},beginAtZero:true} }
        }
      });
    }, 100);
  }

  // ── SEÇÃO 2: DETALHE DO MÊS VIGENTE ──
  const labelAtual = div("rel-section-label"); labelAtual.textContent = "Mês Vigente · " + nm;
  el.appendChild(labelAtual);

  const a = metricas.atual;
  const v = metricas.variacao;
  const pct = n => (n>=0?"+":"") + n.toFixed(1) + "%";

  // Resumo executivo
  const hero = div("hero-finance fade-in");
  hero.innerHTML = `
    <div class="hero-card hc-entrada">
      <p class="hero-label">Total de Entradas</p>
      <p class="hero-value">${fBRL(a.entradas.total)}</p>
      <p class="hero-sub">${v ? pct(v.entradasPct) + " vs " + metricas.mesAnteriorNome : nm + " · " + ANO}</p>
    </div>
    <div class="hero-card hc-saida">
      <p class="hero-label">Total de Saídas</p>
      <p class="hero-value">${fBRL(a.saidas.total)}</p>
      <p class="hero-sub">${v ? pct(v.saidasPct) + " vs " + metricas.mesAnteriorNome : nm + " · " + ANO}</p>
    </div>
    <div class="hero-card ${a.saldo>=0?"hc-saldo-pos":"hc-saldo-neg"}">
      <p class="hero-label">Saldo do Mês</p>
      <p class="hero-value">${fBRL(a.saldo)}</p>
      <p class="hero-sub">${a.saldo>=0?"Positivo ↑":"Negativo ↓"}</p>
    </div>`;
  el.appendChild(hero);
  el.appendChild(notaSaldo("Saldo do mês = entradas − saídas. Salários e repasse à Catedral já estão nas saídas; a tabela “Valores calculados” é só para conferência."));
  { const av=avisoDivergencia(a.tot); if(av) el.appendChild(av); }

  // Composição das entradas + Catedral/Extra/Folha
  const g2 = div("chart-grid-2 fade-in");
  const cEnt = div("table-card");
  { const cp=composicaoEntradas(a.entradas);
    const lin=(nome,v,sub,forte)=>'<tr><td'+(sub?' style="padding-left:22px;color:var(--muted)"':(forte?' class="td-bold"':''))+'>'+escHtml(nome)+'</td><td class="td-right'+(forte?' td-bold':'')+'">'+fBRL(v)+'</td><td class="td-right">'+pctDe(v,cp.total)+'</td></tr>';
    cEnt.innerHTML = '<table><thead><tr><th colspan="3" style="font-size:12px">Composição das Entradas</th></tr></thead><tbody>'
      + lin("Cultos",cp.somaC,false,true) + cp.cultos.map(x=>lin(x.l,x.v,true)).join("")
      + lin("PIX",cp.somaP,false,true) + cp.pix.map(x=>lin(x.l,x.v,true)).join("")
      + '<tr><td colspan="3" style="font-size:11.5px;color:var(--muted);white-space:normal">O PIX não informa se foi dízimo, oferta ou campanha; por isso fica separado dos cultos.</td></tr></tbody></table>'; }
  const cRep = div("table-card");
  cRep.innerHTML = `<table><thead><tr><th colspan="2" style="font-size:12px">Valores calculados (não são saídas a mais)</th></tr></thead><tbody>
    <tr><td>Catedral: 10% de cultos + PIX (devido)</td><td class="td-right">${fBRL(a.saidas.catedral)}</td></tr>
    <tr><td>Extra: 5% (calculado; só separa se abrir no mês)</td><td class="td-right">${fBRL(a.saidas.extra)}</td></tr>
    <tr><td>Folha de pagamento (calculada na aba Equipe e Folha)</td><td class="td-right">${fBRL(a.saidas.folha)}</td></tr>
    <tr><td colspan="2" style="font-size:11.5px;color:var(--muted);white-space:normal">O que foi realmente pago já está em Saídas (Dízimo Aliança e Funcionários).</td></tr>
  </tbody></table>`;
  g2.appendChild(cEnt); g2.appendChild(cRep);
  el.appendChild(g2);

  // Maiores categorias de saída
  const labelCat = div("rel-section-label"); labelCat.textContent = "Maiores Categorias de Saída";
  el.appendChild(labelCat);
  const tblCat = div("table-card fade-in");
  tblCat.innerHTML = `<table><thead><tr><th>Categoria</th><th class="td-right">Valor</th><th class="td-right">%</th></tr></thead><tbody id="relTblCat"></tbody></table>`;
  el.appendChild(tblCat);
  const tbCat = tblCat.querySelector("#relTblCat");
  a.saidas.topCategorias.slice(0,8).forEach(c=>{
    const tr = document.createElement("tr");
    tr.innerHTML = `<td class="td-bold">${escHtml(c.nome)}</td><td class="td-right td-red">${fBRL(c.valor)}</td><td class="td-right">${c.pct.toFixed(1)}%</td>`;
    tbCat.appendChild(tr);
  });

}


// Imprime o relatório. Se os valores estão ocultos na tela, pergunta antes: sem isso o papel sairia borrado.
// A revelação vale só durante a impressão; depois volta a ocultar.
function imprimirRelatorio(){
  const estavaVisivel=visivel;
  if(!estavaVisivel){
    if(!confirm("Os valores estão ocultos na tela. Imprimir o relatório COM os valores?")) return;
    visivel=true; aplicarOcultamento();
  }
  const volta=()=>{ window.removeEventListener("afterprint",volta); if(!estavaVisivel){ visivel=false; aplicarOcultamento(); } };
  window.addEventListener("afterprint",volta);
  window.print();
}
