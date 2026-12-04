// ─── UTILITÁRIOS ───
function div(cls){ const d=document.createElement("div"); d.className=cls; return d; }

function buildPizza(id,labels,data,colors,ccId,total,onClickCb){
  const canvas=document.getElementById(id); if(!canvas) return null;
  return novoChart(canvas,{
    type:"doughnut",
    data:{labels,datasets:[{data,backgroundColor:colors,borderWidth:2,borderColor:"#fff",hoverOffset:8}]},
    options:{
      responsive:true,maintainAspectRatio:false,cutout:"68%",
      animation:{animateRotate:true,animateScale:true,duration:800,easing:"easeOutQuart"},
      plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>" "+fBRL(ctx.raw)+" ("+(ctx.raw/total*100).toFixed(1)+"%)"}}},
      onClick:(e,els)=>{ if(onClickCb && els.length>0) onClickCb(els[0].index); },
      onHover:(e,els)=>{
        try{
          if(onClickCb && canvas) canvas.style.cursor=els.length?"pointer":"default";
          const ccEl=$(ccId);
          if(ccEl){
            if(els.length){ccEl.textContent=fK(data[els[0].index]);}
            else{ccEl.textContent=fK(total);}
          }
        }catch(err){}
      }
    }
  });
}

function buildLegend(id,items,total){
  const el=document.getElementById(id); if(!el) return;
  items.forEach(({l,v,c})=>{
    const pct=(v/total*100).toFixed(1);
    const r=document.createElement("div"); r.className="legend-row";
    r.innerHTML=`<span class="legend-dot" style="background:${c}"></span><span class="legend-name">${escHtml(l)}</span><span class="legend-val">${fBRL(v)}</span><span class="legend-pct">${pct}%</span>`;
    el.appendChild(r);
  });
}

// ─── OCULTAR/REVELAR ───
// A escolha (mostrar/ocultar) é lembrada neste aparelho enquanto a sessão estiver aberta (F5, voltar ao painel).
// Ao sair da conta, ou ao entrar digitando a senha, os valores voltam sempre ocultos.
const CHAVE_VISIVEL="nvVisivel";
function lembrarVisivel(v){ try{ if(v) localStorage.setItem(CHAVE_VISIVEL,"1"); else localStorage.removeItem(CHAVE_VISIVEL); }catch(e){} }
function lerVisivelLembrado(){ try{ return localStorage.getItem(CHAVE_VISIVEL)==="1"; }catch(e){ return false; } }
function pintarOlho(){
  const btn=$("eyeBtn"); if(!btn) return;
  if(visivel){
    btn.classList.add("ativo");
    btn.innerHTML=btn.innerHTML.replace("Ocultar","Revelar");
  } else {
    btn.classList.remove("ativo");
    btn.innerHTML=btn.innerHTML.replace("Revelar","Ocultar");
  }
}
function toggleValores(){
  visivel=!visivel;
  pintarOlho(); lembrarVisivel(visivel);
  aplicarOcultamento();
}

function aplicarOcultamento(){
  const hide=!visivel;
  [".hero-value",".kpi-value",".semana-card-total",".semana-row-val",
   ".legend-val",".td-red",".td-green",".td-blue",".td-gold",
   ".ccl-val",".comp-bar-val",".hero-sub",".ano-val",".cmp-valor"].forEach(sel=>{
    document.querySelectorAll(sel).forEach(e=>{
      if(hide) e.classList.add("val-oculto"); else e.classList.remove("val-oculto");
    });
  });
}

// ─── INIT ───
window.addEventListener("load",()=>{ document.querySelectorAll("[data-ico]").forEach(e=>{ e.innerHTML=ico(e.dataset.ico,Number(e.dataset.t)||16); }); pintarLogos(); atualizarDots(); verificarSessao(); });
