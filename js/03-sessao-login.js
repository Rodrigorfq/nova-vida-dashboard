// ═══════════════════════════════════════
// SESSÃO (login de verdade pelo Supabase Auth)
// Guardamos só o token de acesso e o de renovação. A senha nunca fica salva.
// ═══════════════════════════════════════
let SESSAO = null;          // { access, refresh, exp, email, inicio }
let USUARIO = null;         // { email, nome, papel, igreja_id }
let ANO = null, ANOS = [];
let RES = [], RES_ANT = [], CONF = [], INICIO_CONTROLE = null;
let MESES_COM_MOVIMENTO = {}, FECH_ANOS = {};   // ano -> meses com lançamento / meses já fechados (para o alerta de fechamento pendente)   // saldos mensais e conferência (vêm de views do banco)
let renovando = null;       // promessa compartilhada: evita renovar o token duas vezes ao mesmo tempo

function sessaoLer(){
  try{ return JSON.parse(localStorage.getItem("nvAuth")||"null"); }catch(e){ return null; }
}
function sessaoGravar(s){
  SESSAO = s;
  try{ if(s) localStorage.setItem("nvAuth", JSON.stringify(s)); else { localStorage.removeItem("nvAuth"); localStorage.removeItem("nvVisivel"); } }catch(e){}
}
function sessaoDeResposta(j, inicio){
  return { access:j.access_token, refresh:j.refresh_token, exp:Date.now()+(j.expires_in||3600)*1000,
           email:(j.user&&j.user.email)||"", inicio:inicio||Date.now() };
}
async function authChamar(caminho, opcoes){
  const o = opcoes||{};
  const h = Object.assign({apikey:SUPABASE_KEY, "Content-Type":"application/json"}, o.headers||{});
  return fetch(SUPABASE_URL+caminho, {method:o.method||"GET", headers:h, body:o.body});
}

async function renovarToken(){
  if(renovando) return renovando;
  renovando = (async()=>{
    try{
      if(!SESSAO || !SESSAO.refresh) throw new Error("sessao_expirada");
      const r = await authChamar("/auth/v1/token?grant_type=refresh_token", {method:"POST", body:JSON.stringify({refresh_token:SESSAO.refresh})});
      if(r.status===400 || r.status===401 || r.status===403){ sessaoGravar(null); throw new Error("sessao_expirada"); }
      if(!r.ok) throw new Error("Não consegui renovar o login ("+r.status+").");
      sessaoGravar(sessaoDeResposta(await r.json(), SESSAO.inicio));
    } finally { renovando = null; }
  })();
  return renovando;
}
async function tokenValido(){
  if(!SESSAO) throw new Error("sessao_expirada");
  if(Date.now() > SESSAO.exp - 60000) await renovarToken();
  return SESSAO.access;
}

// Chamadas ao Apps Script de Comprovantes. Todas vão por POST e levam o token do login:
// o servidor confere no banco se a pessoa está autorizada (sem isso, o endereço público do script abriria tudo).
async function comprovFetch(url, init){
  const tk = await tokenValido();
  const u = new URL(url);
  let corpo = {};
  if(init && init.body){ try{ corpo = JSON.parse(init.body); }catch(e){} }
  u.searchParams.forEach((v,k)=>{ if(k!=="t") corpo[k]=v; });     // pedidos antigos de GET passam para o corpo
  corpo.token = tk;
  const r = await fetch(u.origin+u.pathname, {method:"POST", body:JSON.stringify(corpo), redirect:"follow"});
  r.clone().json().then(j=>{
    if(j && j.codigo==="nao_autorizado"){
      mostrarToast("🔒 Sessão expirada. Entre de novo.", true);
      setTimeout(()=>{ sessaoGravar(null); location.reload(); }, 1500);
    }
  }).catch(()=>{});
  return r;
}

// Leitura do banco (REST). Só o que as políticas liberam para o usuário logado.
async function dbGet(caminho){
  for(let tentativa=0; tentativa<2; tentativa++){
    const tk = await tokenValido();
    const r = await fetch(SUPABASE_URL+"/rest/v1/"+caminho, {headers:{apikey:SUPABASE_KEY, Authorization:"Bearer "+tk}});
    if(r.status===401 && tentativa===0){ SESSAO.exp = 0; continue; }   // token recusado: renova e tenta de novo
    if(!r.ok){
      let msg = ""; try{ msg = (await r.json()).message||""; }catch(e){}
      const err = new Error("Banco de dados: "+(msg||("erro "+r.status))); err.status = r.status; throw err;
    }
    return r.json();
  }
  throw new Error("sessao_expirada");
}
// Escrita no banco (REST) — só a tabela "fechamentos" e só para administrador (o banco recusa o resto).
// Devolve as linhas afetadas; se o banco não afetou nenhuma, é porque a permissão negou.
async function dbEscrever(metodo, caminho, corpo, prefer){
  for(let tentativa=0; tentativa<2; tentativa++){
    const tk = await tokenValido();
    const h = {apikey:SUPABASE_KEY, Authorization:"Bearer "+tk, Prefer:(prefer||"return=representation")};
    if(corpo!==undefined) h["Content-Type"]="application/json";
    const r = await fetch(SUPABASE_URL+"/rest/v1/"+caminho, {method:metodo, headers:h, body:corpo!==undefined?JSON.stringify(corpo):undefined});
    if(r.status===401 && tentativa===0){ SESSAO.exp = 0; continue; }
    if(!r.ok){
      let msg = ""; try{ msg = (await r.json()).message||""; }catch(e){}
      const err = new Error(msg||("erro "+r.status)); err.status = r.status; throw err;
    }
    return r.json().catch(()=>[]);
  }
  throw new Error("sessao_expirada");
}
// Busca em páginas de 1000 linhas (limite do servidor). Precisa de "order" para a paginação ser estável.
async function dbGetTudo(caminho){
  const tudo = [];
  for(let off=0; ; off+=1000){
    const pag = await dbGet(caminho+(caminho.includes("?")?"&":"?")+"limit=1000&offset="+off);
    tudo.push(...pag);
    if(pag.length < 1000) break;
  }
  return tudo;
}

function verificarSessao(){
  const s = sessaoLer();
  if(!s){ return false; }
  if(Date.now() - (s.inicio||0) > SESSAO_DIAS*864e5){
    sessaoGravar(null); $("sessionBadge").style.display="block"; return false;
  }
  SESSAO = s;
  identificarEEntrar(false).catch(e=>{
    sessaoGravar(null);
    if(e.message==="sessao_expirada") $("sessionBadge").style.display="block";
  });
  return true;
}

// Confirma que o e-mail está na lista de autorizados (tabela usuarios_autorizados) e abre o painel.
async function identificarEEntrar(animar){
  const u = await dbGet("usuarios_autorizados?select=email,nome,papel,igreja_id&limit=1");
  if(!u.length){
    await sairDoSupabase();
    throw new Error("Este e-mail não tem permissão para ver o painel.");
  }
  USUARIO = u[0];
  entrarApp(USUARIO.nome, animar);
}

async function fazerLogin(){
  if(bloqAte && Date.now()<bloqAte) return;
  const email=$("emailInput").value.trim().toLowerCase();
  const senha=$("senhaInput").value;
  if(!email){ mostrarErro("Informe seu e-mail."); return; }
  if(!senha){ mostrarErro("Informe a senha."); return; }
  const btn=$("loginBtn");
  btn.innerHTML='<span class="btn-spin"></span>Entrando...'; btn.disabled=true;
  const restaurar=()=>{ btn.innerHTML="Entrar no Dashboard"; btn.disabled=false; };
  try{
    const r = await authChamar("/auth/v1/token?grant_type=password", {method:"POST", body:JSON.stringify({email, password:senha})});
    if(r.status===429){ restaurar(); mostrarErro("Muitas tentativas. Aguarde alguns minutos."); return; }
    if(!r.ok){
      restaurar(); $("senhaInput").value="";
      tent=Math.max(0,tent-1); atualizarDots();
      if(tent===0){ bloquear(); mostrarErro("Bloqueado por 5 min."); }
      else mostrarErro("E-mail ou senha incorretos. Tentativas: "+tent);
      return;
    }
    sessaoGravar(sessaoDeResposta(await r.json()));
    $("senhaInput").value="";
    try{ await identificarEEntrar(true); }
    catch(e){ sessaoGravar(null); restaurar(); mostrarErro(e.message); return; }
    notificarAcesso();
  }catch(e){
    restaurar(); mostrarErro("Sem conexão com o servidor. Tente de novo.");
  }
}

// Aviso de acesso por e-mail. Quem entrou (nome e e-mail) é conferido no servidor pelo token do login;
// o navegador só informa o tipo de navegador e de aparelho.
function notificarAcesso(){
  try{
    const nav=navigator.userAgent;
    let nb="Outro"; if(nav.includes("Edg")) nb="Edge"; else if(nav.includes("Chrome")) nb="Chrome"; else if(nav.includes("Firefox")) nb="Firefox"; else if(nav.includes("Safari")) nb="Safari";
    const dv=/Android|iPhone|iPad/i.test(nav)?"Celular":"Computador";
    comprovFetch(URL_COMPROV,{method:"POST",body:JSON.stringify({acao:"notificar_acesso",navegador:nb,dispositivo:dv})}).catch(()=>{});
  }catch(e){}
}

function entrarApp(nome,animar){
  $("loginWrap").style.transition="opacity .5s"; $("loginWrap").style.opacity="0";
  setTimeout(()=>{
    $("loginWrap").style.display="none";
    $("appWrap").style.display="flex";
    $("userName").textContent=nome;
    $("userAvatar").textContent=nome.charAt(0).toUpperCase();
    $("userRole").textContent=ROTULO_PAPEL[USUARIO&&USUARIO.papel]||"Liderança";
    $("navEquipe").style.display = SOU_ADMIN() ? "" : "none";
    $("navContas").style.display = SOU_ADMIN() ? "" : "none";
    $("navEnvelopes").style.display = SOU_ADMIN() ? "" : "none";
    visivel = animar ? false : lerVisivelLembrado();   // login novo: sempre oculto; sessão retomada: como estava
    if(animar) lembrarVisivel(false);
    pintarOlho();
    irParaInicio();
  }, animar?500:0);
}

async function sairDoSupabase(){
  try{
    if(SESSAO) await authChamar("/auth/v1/logout", {method:"POST", headers:{Authorization:"Bearer "+SESSAO.access}});
  }catch(e){}
  sessaoGravar(null);
  lembrarVisivel(false);
}
async function fazerLogout(){
  if(!confirm("Deseja sair?")) return;
  await sairDoSupabase();
  location.reload();
}

// ─── ALTERAR SENHA ───
function abrirAlterarSenha(){
  $("senhaModal").style.display="flex";
  $("senhaNova").value=""; $("senhaNova2").value=""; $("senhaMsg").textContent="";
  $("senhaNova").focus();
}
function fecharAlterarSenha(){ $("senhaModal").style.display="none"; }
async function salvarNovaSenha(){
  const a=$("senhaNova").value, b=$("senhaNova2").value, msg=$("senhaMsg");
  msg.style.color="var(--saida)";
  if(a.length<10){ msg.textContent="Use pelo menos 10 caracteres."; return; }
  if(a!==b){ msg.textContent="As duas senhas não são iguais."; return; }
  try{
    const tk = await tokenValido();
    const r = await authChamar("/auth/v1/user", {method:"PUT", headers:{Authorization:"Bearer "+tk}, body:JSON.stringify({password:a})});
    if(!r.ok){
      let m=""; try{ m=(await r.json()).msg||""; }catch(e){}
      msg.textContent = m ? ("Não foi possível: "+m) : "Não foi possível trocar a senha agora."; return;
    }
    msg.style.color="var(--entrada)"; msg.textContent="Senha alterada.";
    setTimeout(fecharAlterarSenha, 1200);
  }catch(e){ msg.textContent="Sem conexão. Tente de novo."; }
}

