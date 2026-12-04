// ═══════════════════════════════════════
// CONFIGURAÇÕES
// ═══════════════════════════════════════
const URL_COMPROV = "https://script.google.com/macros/s/AKfycbw4vb9wleU09tTSlzKNh6m31uU9dBJTu6vjXufDqg9-_AM__HdiR4rP7mgznpnQZW8qHg/exec";
// Banco de dados (Supabase). A chave abaixo é a PÚBLICA (publishable): pode ficar no código.
// Ela sozinha não abre nada: quem lê os dados é o usuário logado, e o banco só libera para e-mails autorizados.
// NUNCA coloque aqui a chave secreta (secret / service_role).
const SUPABASE_URL = "https://cmrnwtfvjoztwcbzdnmc.supabase.co";
const SUPABASE_KEY = "sb_publishable_MyzC8wk_mwrpEoglHleTzw_gLerwTjY";
const MAX_TENT = 3;
const SESSAO_DIAS = 7;

// Estado
let DD = {}, DE = {}, DF = {}, MES = "", ABA = "inicio", TELA = "home", ANO_CARREGADO = null, MENU_ANO_ABERTO = null, INICIO = { porAno:{} }, visivel = false, tent = MAX_TENT, bloqAte = null, cdInt = null;
let DRILL = { level: 0, cat: null, desc: null };
let charts = {};

// Helpers
const $ = id => document.getElementById(id);
const fBRL = v => "R$ " + Number(v||0).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const fK   = v => v >= 1000 ? "R$ "+(v/1000).toFixed(1)+"k" : fBRL(v);
const sumCat = (cats) => Object.values(cats||{}).flatMap(d=>Object.values(d).flat()).reduce((s,l)=>s+(+l.valor||0),0);

// Cria um gráfico garantindo que o canvas não tenha outro gráfico preso a ele.
// (Se a tela for redesenhada duas vezes em menos de 100 ms, o desenho antigo ainda
// criava o gráfico e o novo dava "Canvas is already in use".)
function novoChart(canvas, cfg){
  const el = typeof canvas==="string" ? document.getElementById(canvas) : canvas;
  const antigo = el && Chart.getChart(el);
  if(antigo) antigo.destroy();
  return new Chart(canvas, cfg);
}

// ─── LOGIN ───
function atualizarDots(){
  for(let i=1;i<=3;i++){
    $("dot"+i).className="login-dot "+(i<=tent?"ok":"err");
  }
}

function mostrarErro(m){ const e=$("loginErro"); e.textContent=m; e.className="login-msg erro"; e.style.display="block"; setTimeout(()=>e.style.display="none",4000); }
function mostrarAviso(m){ const e=$("loginAviso"); e.textContent=m; e.className="login-msg aviso"; e.style.display="block"; }

function bloquear(){
  bloqAte = new Date(Date.now()+5*60000);
  $("loginBtn").disabled=true;
  $("emailInput").disabled=true;
  $("senhaInput").disabled=true;
  $("loginCountdown").style.display="block";
  cdInt = setInterval(()=>{
    const r=Math.ceil((bloqAte-Date.now())/1000);
    if(r<=0){
      clearInterval(cdInt); bloqAte=null; tent=MAX_TENT;
      $("loginBtn").disabled=false; $("emailInput").disabled=false; $("senhaInput").disabled=false;
      $("loginCountdown").style.display="none";
      $("loginErro").style.display="none"; $("loginAviso").style.display="none";
      atualizarDots();
    } else $("loginCountdown").textContent=`Aguarde ${Math.floor(r/60)}m ${r%60}s`;
  },1000);
}

