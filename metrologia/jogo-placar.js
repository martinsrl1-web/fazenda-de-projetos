/* Placar do Jogo de Metrologia
   - trava as fases: cada fase só abre depois que a anterior foi concluída neste aparelho;
   - quando o aluno conclui uma fase, envia o resultado para a planilha do professor (Google Planilhas, via Apps Script);
   - se estiver sem internet ou sem planilha configurada, guarda o resultado e tenta de novo depois.
   Uso: <script src="jogo-placar.js" data-fase="3"></script>  (no mapa: data-fase="0") */
(function(){
/* Cole aqui o endereço do App da Web do Apps Script (termina em /exec). */
const URL_PLANILHA=window.FP_PLACAR_URL||'https://script.google.com/macros/s/AKfycbymZ-m2aI4IfyuIxxum7M5WGRwg55_xkDy5Ycmm9rh7w1yJAdM4hC_Pt1jpuvt6xakYyA/exec';
/* true = todas as fases liberadas (treino); false = cada fase só abre depois da anterior (competição). */
const LIBERADO=true;
/* na competição (Config!B1 = competicao) as fases ficam em sequência, mesmo com LIBERADO=true */
const emComp=()=>{try{return localStorage.getItem('fp-placar-modo')==='competicao'}catch(e){return false}};

const NK='fp-jogo-nome',FILA='fp-placar-fila',ENV='fp-placar-enviados-v2',DEV='fp-placar-aparelho',MOD='fp-placar-modo';
const st3=ac=>ac>=.9?3:ac>=.7?2:1,seg=s=>Math.max(0,Math.round(((s.tEnd||Date.now())-(s.t0||Date.now()))/1000));
const FASES={
 1:{key:'fp-jogo-f1-v1',nome:'Régua graduada',ok:s=>s.done,est:s=>st3((s.ok!=null?s.ok:12)/12),ac:s=>s.ok!=null?s.ok:12,er:s=>s.errTot!=null?s.errTot:Math.max(0,(s.tries||12)-12)},
 2:{key:'fp-jogo-f2-v1',nome:'Partes do paquímetro',ok:s=>s.done,est:s=>s.tent?(s.tent<=1?3:s.tent===2?2:1):st3(14/(14+(s.err||0))),ac:s=>14,er:s=>s.errTot!=null?s.errTot:(s.err||0)},
 3:{key:'fp-jogo-f3-v1',nome:'Qual parte eu uso',ok:s=>s.done,est:s=>s.ok!=null?st3(s.ok/(s.ord?s.ord.length:20)):st3(20/(20+(s.err||0))),ac:s=>s.ok!=null?s.ok:20,er:s=>s.errTot!=null?s.errTot:(s.err||0)},
 4:{key:'fp-jogo-f4-v2',nome:'Esteira em milímetro',ok:s=>s.done,est:s=>st3((s.acertos||0)/Math.max(1,(s.acertos||0)+(s.err||0))),ac:s=>s.acertos||0,er:s=>s.err||0},
 5:{key:'fp-jogo-f5-v3',nome:'Controle de Qualidade',ok:s=>s.done,est:s=>st3((10-(s.err||0))/10),ac:s=>10-(s.err||0),er:s=>s.errTot!=null?s.errTot:(s.err||0)},
 6:{key:'fp-jogo-f6-sala-v1',nome:'Sala da Polegada Milesimal',ok:s=>s.escaped,est:s=>{const n=(s.prog||[]).length||5;return st3(n/Math.max(s.reads||n,n))},ac:s=>(s.prog||[]).length||5,er:s=>{const n=(s.prog||[]).length||5;return Math.max(0,(s.reads||n)-n)}},
 7:{key:'fp-jogo-f7-v3',nome:'Caça ao Erro',ok:s=>s.done,est:s=>s.tent>2?1:s.tent===2?2:st3((s.ok||0)/(5+(s.err||0))),ac:s=>s.ok||0,er:s=>s.errTot!=null?s.errTot:(s.err||0)}};
const rd=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const wr=(k,v)=>{try{_set.call(localStorage,k,JSON.stringify(v))}catch(e){}};
const _set=Storage.prototype.setItem;
const concluida=n=>{const f=FASES[n],s=f&&rd(f.key);return !!(s&&f.ok(s))};
function aparelho(){let d=null;try{d=localStorage.getItem(DEV)}catch(e){}if(!d){d=Math.random().toString(36).slice(2,8);try{_set.call(localStorage,DEV,d)}catch(e){}}return d}
function modoCache(){try{return localStorage.getItem(MOD)||'pratica'}catch(e){return 'pratica'}}
function buscaModo(){if(!URL_PLANILHA)return Promise.resolve(modoCache());
 return fetch(URL_PLANILHA+'?acao=config',{cache:'no-store'}).then(r=>r.json()).then(j=>{const m=j&&j.modo==='competicao'?'competicao':'pratica';try{_set.call(localStorage,MOD,m)}catch(e){}return m}).catch(()=>modoCache())}
let enviando=false;
function envia(){if(enviando||!URL_PLANILHA||!navigator.onLine)return;const fila=rd(FILA)||[];if(!fila.length)return;enviando=true;
 const item=fila[0];if(!item.id)item.id=aparelho()+':'+item.fase+':'+item.quando;
 /* só tira da fila quando a planilha confirma que gravou; se falhar, tenta de novo depois (a planilha ignora repetidos pelo id) */
 fetch(URL_PLANILHA,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(item)}).then(r=>r.json())
  .then(j=>{enviando=false;if(!j||!j.ok){setTimeout(envia,8000+Math.random()*8000);return}const f=rd(FILA)||[];if(f.length&&f[0].quando===item.quando&&f[0].fase===item.fase)f.shift();wr(FILA,f);if(f.length)setTimeout(envia,400+Math.random()*600)})
  .catch(()=>{enviando=false;setTimeout(envia,10000+Math.random()*10000)})}
/* a competição de 04/12/2026 abriu às 14h37: resultados reenviados de antes disso contam como prática */
const COMP_T=Date.parse('2026-12-04T17:37:00Z');
function registra(n,s){const id=n+':'+(s.t0||0),env=rd(ENV)||[];if(env.includes(id))return;env.push(id);wr(ENV,env);duelo(n,s);
 buscaModo().then(modo=>{const f=FASES[n],fila=rd(FILA)||[];let nome='';try{nome=localStorage.getItem(NK)||s.nome||''}catch(e){}
  const quando=new Date(s.tEnd||Date.now()).toISOString();if(s.tEnd&&s.tEnd<COMP_T)modo='pratica';fila.push({id:aparelho()+':'+n+':'+(s.t0||0),quando,modo,nome,fase:n,faseNome:f.nome,pontos:s.pts||0,estrelas:f.est(s),acertos:f.ac(s),erros:f.er(s),tempo:seg(s),aparelho:aparelho()});wr(FILA,fila);envia()})}
/* observa o salvamento das fases: quando uma fase passa a "concluída", registra o resultado */
Storage.prototype.setItem=function(k,v){_set.call(this,k,v);try{for(const n in FASES){if(FASES[n].key===k){const s=JSON.parse(v);if(s&&FASES[n].ok(s))registra(+n,s)}}}catch(e){}};
const me=document.currentScript,fase=+(me&&me.dataset.fase||0);
/* ---------- Desafio entre colegas (sem internet): cada aluno recebe um código ao entrar; o colega digita o código, escolhe a fase e os dois jogam ---------- */
const CODK='fp-jogo-codigo';
const limpa=n=>String(n||'').trim().split(/\s+/)[0].normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,8)||'ALUNO';
const dig=(nm,r)=>([...nm].reduce((a,c)=>a+c.charCodeAt(0),0)+r*7)%10;
const fmtT=t=>`${Math.floor(t/60)} min ${String(t%60).padStart(2,'0')} s`;
const nomeAtual=()=>{try{return localStorage.getItem(NK)||''}catch(e){return ''}};
function meuCodigo(){const nome=nomeAtual();if(!nome)return '';const c=rd(CODK);if(c&&c.nome===nome&&c.cod)return c.cod;
 const nm=limpa(nome),r=10+Math.floor(Math.random()*90),cod=`${nm}-${r}${dig(nm,r)}`;wr(CODK,{nome,cod});return cod}
function le(cod){const m=String(cod||'').toUpperCase().replace(/\s+/g,'').match(/^([A-Z]{1,8})-?(\d{2})(\d)$/);if(!m||dig(m[1],+m[2])!==+m[3])return null;return{nome:m[1],cod:`${m[1]}-${m[2]}${m[3]}`}}
function caixa(html,id){const old=document.getElementById(id||'fpDue');old&&old.remove();const d=document.createElement('div');d.id=id||'fpDue';
 d.style.cssText='position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9998;width:min(560px,94vw);max-height:92vh;overflow:auto;background:#14202B;color:#fff;border:4px solid #F2A93B;border-radius:16px;padding:16px 18px;box-shadow:0 18px 40px #000a;font:600 17px/1.35 Barlow,Arial,sans-serif;text-align:center';
 d.innerHTML=html+`<div style="margin-top:12px"><button data-x style="font:700 16px Barlow,Arial;background:#24486E;color:#fff;border:1px solid #4E6E8E;border-radius:8px;padding:10px 18px;cursor:pointer">Fechar</button></div>`;
 d.querySelector('[data-x]').onclick=()=>d.remove();(document.body||document.documentElement).appendChild(d);return d}
const big=t=>`<div style="font:900 clamp(30px,6vw,46px)/1.1 'Big Shoulders Display',Arial,sans-serif;color:#F2A93B;letter-spacing:.04em;margin:6px 0;user-select:all">${t}</div>`;
const tit=(t,c)=>`<div style="font:900 32px/1.05 'Big Shoulders Display',Arial;color:${c||'#F2A93B'}">${t}</div>`;
/* convites pela internet (ntfy.sh): cada aluno escuta o seu código; quem desafia envia o convite para o código do colega */
const NTFY=window.FP_NTFY||'https://ntfy.sh/',TOP=c=>'fazprojetos-metro-ceep-'+String(c).replace(/[^A-Z0-9]/g,'');
const DUE='fp-duelo',VIS='fp-duelo-vistos';
const eu=()=>limpa(nomeAtual());
const faseTxt=f=>f==='T'?'🏁 jogo todo':`Fase ${f} · ${FASES[f].nome}`;
function pub(cod,msg){return fetch(NTFY+TOP(cod),{method:'POST',body:JSON.stringify(msg)}).then(r=>{if(!r.ok)throw new Error('ntfy '+r.status);return true})}
let es=null,escutando='';
function escuta(){const mc=meuCodigo();if(!mc||!window.EventSource||escutando===mc)return;try{es&&es.close()}catch(e){}escutando=mc;
 try{es=new EventSource(NTFY+TOP(mc)+'/sse?since=5m');es.onmessage=e=>{let m;try{const ev=JSON.parse(e.data);if(ev.event&&ev.event!=='message')return;const vis=rd(VIS)||[];if(vis.includes(ev.id))return;vis.push(ev.id);wr(VIS,vis.slice(-100));m=JSON.parse(ev.message);m._t=ev.time||0}catch(x){return}recebe(m)}}catch(e){}}
const btn=(t,c,a)=>`<button ${a} style="font:800 18px Barlow,Arial;background:${c};color:#fff;border:0;border-radius:10px;padding:12px 20px;margin:4px;cursor:pointer">${t}</button>`;
function recebe(m){const d=rd(DUE),mc=meuCodigo();
 if(m.tipo==='convite'){if(m._t&&Date.now()/1000-m._t>300)return;if(d&&d.status==='jogando'&&!d.meu)return;
  try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}
  const box=caixa(tit('⚔️ Desafio!')+`<div style="font-size:20px;margin:6px 0"><b>${m.de}</b> te desafiou na</div>${big(faseTxt(m.fase))}<div style="margin:4px 0 8px">Quem terminar em menos tempo vence.</div>${btn('Aceitar ▸','#1E7A44','data-a')}${btn('Recusar','#7A1E14','data-r')}`);
  box.querySelector('[data-a]').onclick=()=>{pub(m.deCod,{tipo:'aceito',id:m.id,de:eu(),deCod:mc}).catch(()=>{});comeca({id:m.id,contra:m.de,contraCod:m.deCod,fase:m.fase})};
  box.querySelector('[data-r]').onclick=()=>{pub(m.deCod,{tipo:'recusado',id:m.id,de:eu()}).catch(()=>{});box.remove()};return}
 if(!d||d.id!==m.id)return;
 if(m.tipo==='aceito'&&d.status==='esperando'){caixa(tit('✅ '+d.contra+' aceitou!','#3DDC84')+`<div>Valendo: ${faseTxt(d.fase)}</div>`);setTimeout(()=>comeca(d),1300)}
 else if(m.tipo==='recusado'&&d.status==='esperando'){try{localStorage.removeItem(DUE)}catch(e){}caixa(tit(d.contra+' recusou o desafio','#FF6B60'))}
 else if(m.tipo==='resultado'){d.dele={t:m.t,p:m.p};wr(DUE,d);if(d.meu)final(d);else{faixaDesafio();caixa(tit('⏱️ '+d.contra+' já terminou!','#FF6B60')+`<div>Tempo de ${d.contra}: <b>${fmtT(m.t)}</b>. Corra!</div>`,'fpAviso')}}}
function comeca(d){d.status='jogando';delete d.meu;delete d.dele;d.f={};wr(DUE,d);
 const ks=d.fase==='T'?[1,2,3,4,5,6,7]:[d.fase];ks.forEach(n=>{try{localStorage.removeItem(FASES[n].key)}catch(e){}});location.href=URLF[d.fase==='T'?1:d.fase]+'?v=duelo'}
function final(d){const a=d.meu,b=d.dele;let h=tit('⚔️ '+eu()+' × '+d.contra)+`<div>${faseTxt(d.fase)}</div>`;
 if(b){const v=a.t<b.t||(a.t===b.t&&a.p>b.p),emp=a.t===b.t&&a.p===b.p;
  h=`<div style="font:900 40px/1.05 'Big Shoulders Display',Arial;color:${emp?'#F2A93B':v?'#3DDC84':'#FF6B60'}">${emp?'🤝 EMPATE!':v?'🏆 VOCÊ VENCEU!':'⚔️ '+d.contra+' VENCEU'}</div>`+h+`<div style="margin-top:8px">Você: <b>${fmtT(a.t)}</b> (${a.p} pts) · ${d.contra}: <b>${fmtT(b.t)}</b> (${b.p} pts)</div>`;try{localStorage.removeItem(DUE)}catch(e){}const f=document.getElementById('fpFaixa');f&&f.remove()}
 else h+=`<div>Você terminou em</div>${big(fmtT(a.t))}<div>Esperando <b>${d.contra}</b> terminar… o resultado aparece aqui sozinho.</div>`;
 caixa(h)}
function duelo(n,s){const f=FASES[n],t=seg(s),p=s.pts||0,d=rd(DUE);
 if(d&&d.status==='jogando'&&!d.meu&&(d.fase===n||d.fase==='T')){
  if(d.fase==='T'){d.f=d.f||{};d.f[n]={t,p};const k=Object.keys(d.f).length;
   if(k<7){wr(DUE,d);setTimeout(()=>caixa(tit('🏁 Duelo contra '+d.contra)+`<div>Fase ${n} feita em <b>${fmtT(t)}</b>. Fases do duelo: <b>${k}/7</b>. Siga para a próxima fase!</div>`),1800);return}
   d.meu={t:Object.values(d.f).reduce((a,x)=>a+x.t,0),p:Object.values(d.f).reduce((a,x)=>a+x.p,0)}}
  else d.meu={t,p};
  wr(DUE,d);pub(d.contraCod,{tipo:'resultado',id:d.id,de:eu(),t:d.meu.t,p:d.meu.p}).catch(()=>{});setTimeout(()=>final(rd(DUE)||d),1800);return}
 const mc=meuCodigo();setTimeout(()=>caixa(tit('Fase '+n+' concluída')+`<div>${f.nome} em <b>${fmtT(t)}</b> · ${p} pontos</div>`+(mc?`<div style="margin-top:8px">⚔️ Desafie um colega! Seu código:</div>${big(mc)}`:'')),1800)}
const URLF=['','jogo-f1-regua.html','jogo-f2-partes.html','jogo-f3-medicao.html','jogo-f4-esteira.html','jogo-f5-qualidade.html','jogo-f6-sala.html','jogo-f7-fracionaria.html'];
function esperando(d){const box=caixa(tit('📨 Convite enviado!')+`<div>Esperando <b>${d.contra}</b> aceitar o desafio na ${faseTxt(d.fase)}…</div><div id="fpDemora" style="margin-top:8px;font-size:15px;opacity:.85"></div>${btn('Cancelar','#7A1E14','data-c')}`);
 box.querySelector('[data-x]').parentNode.remove();
 box.querySelector('[data-c]').onclick=()=>{try{localStorage.removeItem(DUE)}catch(e){}box.remove()};
 setTimeout(()=>{const x=document.getElementById('fpDemora'),dd=rd(DUE);if(!x||!dd||dd.status!=='esperando')return;
  x.innerHTML=`Está demorando? Confira se ${d.contra} está com o jogo aberto.<br>`+btn('Jogar mesmo assim','#E07B00','data-j');x.querySelector('[data-j]').onclick=()=>comeca(dd)},40000)}
function aceitar(){const opt=(v,t)=>`<button data-f="${v}" style="font:800 16px Barlow,Arial;background:#24486E;color:#fff;border:2px solid #4E6E8E;border-radius:10px;padding:10px 6px;cursor:pointer">${t}</button>`;
 const box=caixa(tit('⚔️ Desafiar colega')+`<div style="margin:8px 0">1. Digite o código do colega (ex.: ANA-483):</div><input id="fpCod" autocomplete="off" autocapitalize="characters" style="font:800 26px 'Big Shoulders Display',Arial;text-transform:uppercase;width:100%;padding:10px;border-radius:8px;border:2px solid #F2A93B;text-align:center;box-sizing:border-box"><div id="fpMsg" style="min-height:22px;margin-top:6px;color:#FF6B60"></div><div style="margin:4px 0 8px">2. Toque na fase do desafio:</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${[1,2,3,4,5,6,7].map(n=>opt(n,'Fase '+n)).join('')}${opt('T','🏁 Jogo todo')}</div>`);
 let fsel=null,ocup=false;const msg=box.querySelector('#fpMsg');
 box.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{fsel=b.dataset.f==='T'?'T':+b.dataset.f;box.querySelectorAll('[data-f]').forEach(x=>{x.style.background=x===b?'#E07B00':'#24486E';x.style.borderColor=x===b?'#F2A93B':'#4E6E8E'});go()});
 const go=()=>{if(ocup)return;const d=le(box.querySelector('#fpCod').value),mc=meuCodigo();if(!mc){msg.textContent='Entre com o seu nome primeiro.';return}
  if(!d){msg.textContent='Código inválido. Confira as letras e os números.';return}
  if(d.cod===mc){msg.textContent='Esse é o seu próprio código. Digite o código do colega.';return}if(!fsel){msg.style.color='#F2A93B';msg.textContent='Agora toque na fase do desafio.';return}
  const du={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),contra:d.nome,contraCod:d.cod,fase:fsel,status:'esperando'};ocup=true;msg.style.color='#F2A93B';msg.textContent='Enviando convite…';
  pub(d.cod,{tipo:'convite',id:du.id,de:eu(),deCod:mc,fase:fsel}).then(()=>{wr(DUE,du);esperando(du)}).catch(()=>{ocup=false;msg.style.color='#FF6B60';
   msg.innerHTML=`Não consegui enviar o convite (sem internet ou rede bloqueada).<br>`+btn('Jogar mesmo assim','#E07B00','data-j');msg.querySelector('[data-j]').onclick=()=>comeca(du)})};
 box.querySelector('#fpCod').oninput=()=>{msg.textContent='';msg.style.color='#FF6B60'};box.querySelector('#fpCod').onkeydown=e=>{if(e.key==='Enter')go()};setTimeout(()=>box.querySelector('#fpCod').focus(),50)}
function faixaDesafio(){const old=document.getElementById('fpFaixa');old&&old.remove();const d=rd(DUE);if(!d)return;
 if(d.status==='esperando'){if(fase===0)esperando(d);return}
 let txt=`⚔️ Duelo <b>${eu()} × ${d.contra}</b> · ${faseTxt(d.fase)}`+(d.fase==='T'?` · fases ${Object.keys(d.f||{}).length}/7`:'')+(d.dele?` · <b>${d.contra} já terminou em ${fmtT(d.dele.t)}!</b>`:' · quem terminar em menos tempo vence!');
 const b=document.createElement('div');b.id='fpFaixa';b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:9997;background:#7A1E14;color:#fff;text-align:center;font:700 16px/1.3 Barlow,Arial,sans-serif;padding:8px 40px 8px 12px';
 b.innerHTML=txt+'<button style="position:absolute;right:8px;top:4px;background:none;border:0;color:#fff;font-size:22px;cursor:pointer" aria-label="Desistir do duelo" title="Desistir do duelo">✕</button>';
 b.querySelector('button').onclick=()=>{try{localStorage.removeItem(DUE)}catch(e){}b.remove()};document.body.appendChild(b);
 if(d.meu&&!d.dele&&fase===0)final(d)}
function botaoMapa(){const b=document.createElement('button');b.textContent='⚔️ Desafiar colega';b.style.cssText='position:fixed;right:16px;bottom:16px;z-index:9996;font:800 18px Barlow,Arial,sans-serif;background:#B3261E;color:#fff;border:3px solid #FF9C93;border-radius:12px;padding:14px 20px;cursor:pointer;box-shadow:0 10px 24px #0007';b.onclick=aceitar;document.body.appendChild(b)}
/* trava: a fase só abre se a anterior estiver concluída */
if((!LIBERADO||emComp())&&fase>1&&!concluida(fase-1)){document.documentElement.style.overflow='hidden';
 const bloqueio=()=>{const d=document.createElement('div');d.setAttribute('role','alertdialog');d.style.cssText='position:fixed;inset:0;z-index:9999;background:#14202BF2;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:24px;font:600 20px/1.3 Barlow,Arial,sans-serif';
  d.innerHTML=`<div style="font-size:64px">🔒</div><div style="font:800 34px/1.1 'Big Shoulders Display',Arial,sans-serif;color:#F2A93B">Fase ${fase} trancada</div><div>Termine primeiro a <b>Fase ${fase-1} · ${FASES[fase-1].nome}</b>.</div><a href="jogo-metrologia.html" style="background:#E07B00;color:#fff;text-decoration:none;padding:14px 26px;border-radius:10px;font-weight:800">◂ Voltar ao mapa de fases</a>`;document.body.appendChild(d)};
 if(document.body)bloqueio();else document.addEventListener('DOMContentLoaded',bloqueio)}
/* competição: fase concluída não pode ser jogada de novo; o aluno segue para a próxima */
const URLS=['jogo-metrologia.html','jogo-f1-regua.html','jogo-f2-partes.html','jogo-f3-medicao.html','jogo-f4-esteira.html','jogo-f5-qualidade.html','jogo-f6-sala.html','jogo-f7-fracionaria.html'];
if(emComp()){const st=document.createElement('style');st.textContent='[data-act="again"],#again{display:none!important}';(document.head||document.documentElement).appendChild(st);
 if(fase>0&&concluida(fase)){document.documentElement.style.overflow='hidden';
  const fecha=()=>{const d=document.createElement('div');d.setAttribute('role','alertdialog');d.style.cssText='position:fixed;inset:0;z-index:9999;background:#14202BF2;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:24px;font:600 20px/1.3 Barlow,Arial,sans-serif';
   const prox=fase<7?`<a href="${URLS[fase+1]}" style="background:#E07B00;color:#fff;text-decoration:none;padding:14px 26px;border-radius:10px;font-weight:800">Ir para a Fase ${fase+1} ▸</a>`:'';
   d.innerHTML=`<div style="font-size:64px">✅</div><div style="font:800 34px/1.1 'Big Shoulders Display',Arial,sans-serif;color:#F2A93B">Fase ${fase} concluída</div><div>Na competição cada fase vale uma vez só: não dá para jogar de novo.${fase<7?' Siga para a próxima fase.':''}</div>${prox}<a href="jogo-metrologia.html" style="color:#BFD3E6">◂ Mapa de fases</a>`;document.body.appendChild(d)};
  if(document.body)fecha();else document.addEventListener('DOMContentLoaded',fecha)}}
window.FPPlacar={get liberado(){return LIBERADO&&!emComp()},get competicao(){return emComp()},meuCodigo,desafiar:aceitar,escuta,url:URL_PLANILHA,FASES,concluida,modo:modoCache,buscaModo,configurado:!!URL_PLANILHA,pendentes:()=>(rd(FILA)||[]).length,envia};
/* início da competição: na 1ª vez que o aparelho vê o modo competição no dia, zera o progresso das fases (o nome fica) */
if(fase>=0)buscaModo().then(m=>{if(m!=='competicao'){try{localStorage.removeItem('fp-comp')}catch(e){}if(m==='pratica'&&fase===0&&document.querySelector('#trail .st.lock'))location.reload();return}const id='comp-'+new Date().toDateString();let v='';try{v=localStorage.getItem('fp-comp')||''}catch(e){}
 if(v===id)return;try{for(const n in FASES)localStorage.removeItem(FASES[n].key);['fp-placar-enviados','fp-duelo'].forEach(k=>localStorage.removeItem(k));_set.call(localStorage,'fp-comp',id)}catch(e){}
 location.href='jogo-metrologia.html?comp='+Date.now()});
/* tenta mandar o que ficou guardado */
window.addEventListener('online',envia);
const pronto=()=>{if(emComp())return;faixaDesafio();if(fase===0)botaoMapa();escuta()};if(document.body)pronto();else document.addEventListener('DOMContentLoaded',pronto);setTimeout(envia,1500);setInterval(envia,30000);
/* registra fases já concluídas que ainda não foram enviadas (ex.: concluídas antes do placar existir) */
for(const n in FASES){const s=rd(FASES[n].key);if(s&&FASES[n].ok(s))registra(+n,s)}
})();
