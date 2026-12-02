/* Placar do Jogo de Metrologia
   - trava as fases: cada fase só abre depois que a anterior foi concluída neste aparelho;
   - quando o aluno conclui uma fase, envia o resultado para a planilha do professor (Google Planilhas, via Apps Script);
   - se estiver sem internet ou sem planilha configurada, guarda o resultado e tenta de novo depois.
   Uso: <script src="jogo-placar.js" data-fase="3"></script>  (no mapa: data-fase="0") */
(function(){
/* Cole aqui o endereço do App da Web do Apps Script (termina em /exec). */
const URL_PLANILHA='';
/* true = todas as fases liberadas (treino); false = cada fase só abre depois da anterior (competição). */
const LIBERADO=true;

const NK='fp-jogo-nome',FILA='fp-placar-fila',ENV='fp-placar-enviados',DEV='fp-placar-aparelho',MOD='fp-placar-modo';
const st3=ac=>ac>=.9?3:ac>=.7?2:1,seg=s=>Math.max(0,Math.round(((s.tEnd||Date.now())-(s.t0||Date.now()))/1000));
const FASES={
 1:{key:'fp-jogo-f1-v1',nome:'Régua graduada',ok:s=>s.done,est:s=>st3(12/Math.max(s.tries,12)),ac:s=>12,er:s=>Math.max(0,(s.tries||12)-12)},
 2:{key:'fp-jogo-f2-v1',nome:'Partes do paquímetro',ok:s=>s.done,est:s=>st3(14/(14+(s.err||0))),ac:s=>14,er:s=>s.err||0},
 3:{key:'fp-jogo-f3-v1',nome:'Qual parte eu uso',ok:s=>s.done,est:s=>st3(20/(20+(s.err||0))),ac:s=>20,er:s=>s.err||0},
 4:{key:'fp-jogo-f4-v2',nome:'Esteira em milímetro',ok:s=>s.done,est:s=>st3((s.acertos||0)/Math.max(1,(s.acertos||0)+(s.err||0))),ac:s=>s.acertos||0,er:s=>s.err||0},
 5:{key:'fp-jogo-f5-v3',nome:'Controle de Qualidade',ok:s=>s.done,est:s=>st3((10-(s.err||0))/10),ac:s=>10-(s.err||0),er:s=>s.err||0},
 6:{key:'fp-jogo-f6-sala-v1',nome:'Sala da Polegada Milesimal',ok:s=>s.escaped,est:s=>st3(5/Math.max(s.reads||5,5)),ac:s=>5,er:s=>Math.max(0,(s.reads||5)-5)},
 7:{key:'fp-jogo-f7-v3',nome:'Caça ao Erro',ok:s=>s.done,est:s=>st3((s.ok||0)/5),ac:s=>s.ok||0,er:s=>s.err||0}};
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
 const item=fila[0];fetch(URL_PLANILHA,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(item)})
  .then(()=>{const f=rd(FILA)||[];if(f.length&&f[0].quando===item.quando&&f[0].fase===item.fase)f.shift();wr(FILA,f);enviando=false;if(f.length)setTimeout(envia,300)}).catch(()=>{enviando=false})}
function registra(n,s){const id=n+':'+(s.t0||0),env=rd(ENV)||[];if(env.includes(id))return;env.push(id);wr(ENV,env);duelo(n,s);
 buscaModo().then(modo=>{const f=FASES[n],fila=rd(FILA)||[];let nome='';try{nome=localStorage.getItem(NK)||s.nome||''}catch(e){}
  fila.push({quando:new Date().toISOString(),modo,nome,fase:n,faseNome:f.nome,pontos:s.pts||0,estrelas:f.est(s),acertos:f.ac(s),erros:f.er(s),tempo:seg(s),aparelho:aparelho()});wr(FILA,fila);envia()})}
/* observa o salvamento das fases: quando uma fase passa a "concluída", registra o resultado */
Storage.prototype.setItem=function(k,v){_set.call(this,k,v);try{for(const n in FASES){if(FASES[n].key===k){const s=JSON.parse(v);if(s&&FASES[n].ok(s))registra(+n,s)}}}catch(e){}};
const me=document.currentScript,fase=+(me&&me.dataset.fase||0);
/* ---------- Desafio entre colegas (sem internet): cada aluno recebe um código ao entrar; o colega digita o código, escolhe a fase e os dois jogam ---------- */
const DUE='fp-desafio',TOT='fp-desafio-total',CODK='fp-jogo-codigo';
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
function duelo(n,s){const f=FASES[n],t=seg(s),p=s.pts||0,eu=limpa(nomeAtual()),d=rd(DUE),tt=rd(TOT);let h='';
 if(d&&d.fase===n){h=tit('⚔️ '+eu+' × '+d.nome)+`<div>${f.nome} concluída em</div>${big(fmtT(t))}<div>${p} pontos</div><div style="margin-top:8px;color:#3DDC84">Comparem as telas: quem fez em <b>menos tempo</b> vence. Empate: vence quem fez mais pontos.</div>`;try{localStorage.removeItem(DUE)}catch(e){}}
 else if(tt&&tt.contra){tt.f=tt.f||{};tt.f[n]={t,p};wr(TOT,tt);const k=Object.keys(tt.f).length;
  if(k>=7){const T=Object.values(tt.f).reduce((a,x)=>a+x.t,0),P=Object.values(tt.f).reduce((a,x)=>a+x.p,0);
   h=tit('🏁 '+eu+' × '+tt.contra)+`<div>Jogo todo concluído em</div>${big(fmtT(T))}<div>${P} pontos</div><div style="margin-top:8px;color:#3DDC84">Comparem as telas: quem fez em <b>menos tempo</b> vence. Empate: vence quem fez mais pontos.</div>`;try{localStorage.removeItem(TOT)}catch(e){}}
  else h=tit('⚔️ Duelo contra '+tt.contra)+`<div>Fase ${n} feita em <b>${fmtT(t)}</b>. Fases do duelo: <b>${k}/7</b>. Siga para a próxima fase!</div>`}
 else{const mc=meuCodigo();h=tit('Fase '+n+' concluída')+`<div>${f.nome} em <b>${fmtT(t)}</b> · ${p} pontos</div>`+(mc?`<div style="margin-top:8px">⚔️ Desafie um colega com o seu código:</div>${big(mc)}`:'')}
 setTimeout(()=>caixa(h),1800)}
const URLF=['','jogo-f1-regua.html','jogo-f2-partes.html','jogo-f3-medicao.html','jogo-f4-esteira.html','jogo-f5-qualidade.html','jogo-f6-sala.html','jogo-f7-fracionaria.html'];
function aceitar(){const opt=(v,t)=>`<button data-f="${v}" style="font:800 16px Barlow,Arial;background:#24486E;color:#fff;border:2px solid #4E6E8E;border-radius:10px;padding:10px 6px;cursor:pointer">${t}</button>`;
 const box=caixa(tit('⚔️ Desafiar colega')+`<div style="margin:8px 0">1. Digite o código do colega (ex.: ANA-483):</div><input id="fpCod" autocomplete="off" autocapitalize="characters" style="font:800 26px 'Big Shoulders Display',Arial;text-transform:uppercase;width:100%;padding:10px;border-radius:8px;border:2px solid #F2A93B;text-align:center;box-sizing:border-box"><div id="fpMsg" style="min-height:22px;margin-top:6px;color:#FF6B60"></div><div style="margin:4px 0 8px">2. Escolham a mesma fase:</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${[1,2,3,4,5,6,7].map(n=>opt(n,'Fase '+n)).join('')}${opt('T','🏁 Jogo todo')}</div>`);
 let fsel=null;box.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{fsel=b.dataset.f;box.querySelectorAll('[data-f]').forEach(x=>{x.style.background=x===b?'#E07B00':'#24486E';x.style.borderColor=x===b?'#F2A93B':'#4E6E8E'});go()});
 const go=()=>{const d=le(box.querySelector('#fpCod').value),msg=box.querySelector('#fpMsg');if(!d){msg.textContent='Código inválido. Confira as letras e os números.';return}
  if(d.cod===meuCodigo()){msg.textContent='Esse é o seu próprio código. Digite o código do colega.';return}if(!fsel){msg.style.color='#F2A93B';msg.textContent='Agora toque na fase do duelo.';return}
  if(fsel==='T'){[1,2,3,4,5,6,7].forEach(n=>{try{localStorage.removeItem(FASES[n].key)}catch(e){}});wr(TOT,{contra:d.nome,f:{}});try{localStorage.removeItem(DUE)}catch(e){}location.href=URLF[1]+'?v=duelo'}
  else{const n=+fsel;try{localStorage.removeItem(FASES[n].key);localStorage.removeItem(TOT)}catch(e){}wr(DUE,{nome:d.nome,fase:n});location.href=URLF[n]+'?v=duelo'}};
 box.querySelector('#fpCod').oninput=()=>{const m=box.querySelector('#fpMsg');m.textContent='';m.style.color='#FF6B60'};box.querySelector('#fpCod').onkeydown=e=>{if(e.key==='Enter')go()};setTimeout(()=>box.querySelector('#fpCod').focus(),50)}
function faixaDesafio(){const d=rd(DUE),tt=rd(TOT),eu=limpa(nomeAtual());let txt='';
 if(d&&FASES[d.fase])txt=`⚔️ Duelo <b>${eu} × ${d.nome}</b> · Fase ${d.fase} · ${FASES[d.fase].nome}. Quem terminar em menos tempo vence!`;
 else if(tt&&tt.contra)txt=`🏁 Duelo no jogo todo <b>${eu} × ${tt.contra}</b>. Fases feitas: ${Object.keys(tt.f||{}).length}/7.`;
 if(!txt)return;const b=document.createElement('div');b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:9997;background:#7A1E14;color:#fff;text-align:center;font:700 16px/1.3 Barlow,Arial,sans-serif;padding:8px 40px 8px 12px';
 b.innerHTML=txt+'<button style="position:absolute;right:8px;top:4px;background:none;border:0;color:#fff;font-size:22px;cursor:pointer" aria-label="Desistir do duelo" title="Desistir do duelo">✕</button>';
 b.querySelector('button').onclick=()=>{try{localStorage.removeItem(DUE);localStorage.removeItem(TOT)}catch(e){}b.remove()};document.body.appendChild(b)}
function botaoMapa(){const b=document.createElement('button');b.textContent='⚔️ Desafiar colega';b.style.cssText='position:fixed;right:16px;bottom:16px;z-index:9996;font:800 18px Barlow,Arial,sans-serif;background:#B3261E;color:#fff;border:3px solid #FF9C93;border-radius:12px;padding:14px 20px;cursor:pointer;box-shadow:0 10px 24px #0007';b.onclick=aceitar;document.body.appendChild(b)}
/* trava: a fase só abre se a anterior estiver concluída */
if(!LIBERADO&&fase>1&&!concluida(fase-1)){document.documentElement.style.overflow='hidden';
 const bloqueio=()=>{const d=document.createElement('div');d.setAttribute('role','alertdialog');d.style.cssText='position:fixed;inset:0;z-index:9999;background:#14202BF2;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:24px;font:600 20px/1.3 Barlow,Arial,sans-serif';
  d.innerHTML=`<div style="font-size:64px">🔒</div><div style="font:800 34px/1.1 'Big Shoulders Display',Arial,sans-serif;color:#F2A93B">Fase ${fase} trancada</div><div>Termine primeiro a <b>Fase ${fase-1} · ${FASES[fase-1].nome}</b>.</div><a href="jogo-metrologia.html" style="background:#E07B00;color:#fff;text-decoration:none;padding:14px 26px;border-radius:10px;font-weight:800">◂ Voltar ao mapa de fases</a>`;document.body.appendChild(d)};
 if(document.body)bloqueio();else document.addEventListener('DOMContentLoaded',bloqueio)}
window.FPPlacar={liberado:LIBERADO,meuCodigo,desafiar:aceitar,url:URL_PLANILHA,FASES,concluida,modo:modoCache,buscaModo,configurado:!!URL_PLANILHA,pendentes:()=>(rd(FILA)||[]).length,envia};
/* tenta mandar o que ficou guardado */
window.addEventListener('online',envia);
const pronto=()=>{faixaDesafio();if(fase===0)botaoMapa()};if(document.body)pronto();else document.addEventListener('DOMContentLoaded',pronto);setTimeout(envia,1500);
/* registra fases já concluídas que ainda não foram enviadas (ex.: concluídas antes do placar existir) */
for(const n in FASES){const s=rd(FASES[n].key);if(s&&FASES[n].ok(s))registra(+n,s)}
})();
