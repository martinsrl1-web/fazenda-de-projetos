/* Placar do Jogo de Metrologia
   - trava as fases: cada fase só abre depois que a anterior foi concluída neste aparelho;
   - quando o aluno conclui uma fase, envia o resultado para a planilha do professor (Google Planilhas, via Apps Script);
   - se estiver sem internet ou sem planilha configurada, guarda o resultado e tenta de novo depois.
   Uso: <script src="jogo-placar.js" data-fase="3"></script>  (no mapa: data-fase="0") */
(function(){
/* Cole aqui o endereço do App da Web do Apps Script (termina em /exec). */
const URL_PLANILHA='';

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
function registra(n,s){const id=n+':'+(s.t0||0),env=rd(ENV)||[];if(env.includes(id))return;env.push(id);wr(ENV,env);
 buscaModo().then(modo=>{const f=FASES[n],fila=rd(FILA)||[];let nome='';try{nome=localStorage.getItem(NK)||s.nome||''}catch(e){}
  fila.push({quando:new Date().toISOString(),modo,nome,fase:n,faseNome:f.nome,pontos:s.pts||0,estrelas:f.est(s),acertos:f.ac(s),erros:f.er(s),tempo:seg(s),aparelho:aparelho()});wr(FILA,fila);envia()})}
/* observa o salvamento das fases: quando uma fase passa a "concluída", registra o resultado */
Storage.prototype.setItem=function(k,v){_set.call(this,k,v);try{for(const n in FASES){if(FASES[n].key===k){const s=JSON.parse(v);if(s&&FASES[n].ok(s))registra(+n,s)}}}catch(e){}};
/* trava: a fase só abre se a anterior estiver concluída */
const me=document.currentScript,fase=+(me&&me.dataset.fase||0);
if(fase>1&&!concluida(fase-1)){document.documentElement.style.overflow='hidden';
 const bloqueio=()=>{const d=document.createElement('div');d.setAttribute('role','alertdialog');d.style.cssText='position:fixed;inset:0;z-index:9999;background:#14202BF2;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:24px;font:600 20px/1.3 Barlow,Arial,sans-serif';
  d.innerHTML=`<div style="font-size:64px">🔒</div><div style="font:800 34px/1.1 'Big Shoulders Display',Arial,sans-serif;color:#F2A93B">Fase ${fase} trancada</div><div>Termine primeiro a <b>Fase ${fase-1} · ${FASES[fase-1].nome}</b>.</div><a href="jogo-metrologia.html" style="background:#E07B00;color:#fff;text-decoration:none;padding:14px 26px;border-radius:10px;font-weight:800">◂ Voltar ao mapa de fases</a>`;document.body.appendChild(d)};
 if(document.body)bloqueio();else document.addEventListener('DOMContentLoaded',bloqueio)}
window.FPPlacar={url:URL_PLANILHA,FASES,concluida,modo:modoCache,buscaModo,configurado:!!URL_PLANILHA,pendentes:()=>(rd(FILA)||[]).length,envia};
/* tenta mandar o que ficou guardado */
window.addEventListener('online',envia);setTimeout(envia,1500);
/* registra fases já concluídas que ainda não foram enviadas (ex.: concluídas antes do placar existir) */
for(const n in FASES){const s=rd(FASES[n].key);if(s&&FASES[n].ok(s))registra(+n,s)}
})();
