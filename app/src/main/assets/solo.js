/* Gra dla jednej osoby: komputer na podłodze, nieskończoność, na czas, trzy życia */
'use strict';
// czas namysłu komputera (ms, średnio) i szansa, że nie zna odpowiedzi
const BOT={slaby:{ms:5200,pas:.32},sredni:{ms:3900,pas:.18},mocny:{ms:2800,pas:.08}};
const mysliBot=()=>BOT[U.bot].ms*(.45+Math.random()*1.1);
const segOdp=()=>`<section><h3>Jak odpowiadasz?</h3>${seg('odp',[['abc','Cztery odpowiedzi'],['sam','Z pamięci']])}<p class="note">„Z pamięci” jest trudniejsze: myślisz, odsłaniasz odpowiedź i sam zaznaczasz, czy było dobrze.</p></section>`;

/* ---------- odpowiadanie ---------- */
function opcje(x,k,pul){
  const zle=new Set(),n=norm(x.a),dodaj=a=>{if(norm(a)!==n&&![...zle].some(z=>norm(z)===norm(a)))zle.add(a)};
  if(/^\d+$/.test(x.a)){ // liczby: podobne wyniki, żeby nie dało się zgadnąć po wyglądzie
    const v=+x.a;for(const d of shuf([-10,10,-1,1,-2,2,-5,5,3,-3,20])){if(zle.size>2)break;if(v+d>=0)dodaj(String(v+d))}
  }else{
    const inne=t=>shuf(t.filter(y=>!/^\d+$/.test(y.a)&&y.x!==x.x||y.i));
    for(const t of [pul.filter(y=>(y.l||2)===(x.l||2)),pul,k.t])for(const y of inne(t)){if(zle.size>2)break;dodaj(y.a)}
  }
  return shuf([x.a,...[...zle].slice(0,3)]);
}
const odpHTML=(x,k,pul)=>U.odp==='abc'?`<div class="abcd">${opcje(x,k,pul).map(a=>`<button data-o="${esc(a)}">${esc(a)}</button>`).join('')}</div>`:'<button class="btn main" data-ods="1">Pokaż odpowiedź</button>';
/* h.odslon() pokazuje odpowiedź, h.wynik(ok) kończy pytanie, h.moze() mówi, czy wolno stukać */
function podepnijOdp(el,x,h){
  let po=false;
  on('[data-o]',b=>{if(po||!h.moze())return;po=true;const ok=b.dataset.o===x.a;b.classList.add(ok?'ok':'zle');
    if(!ok)el.querySelectorAll('[data-o]').forEach(c=>c.dataset.o===x.a&&c.classList.add('ok'));h.wynik(ok)},el);
  on('[data-ods]',()=>{if(!h.moze()||!h.odslon())return;
    el.innerHTML='<div class="two"><button class="btn tak" data-s="1">Było dobrze</button><button class="btn nie" data-s="0">Było źle</button></div>';
    on('[data-s]',b=>{if(po||!h.moze())return;po=true;h.wynik(b.dataset.s==='1')},el)},el);
}

/* ---------- rekordy ---------- */
const rek=()=>load('solo',{r:{},razem:0,bot:[0,0]});
function zapiszBota(wygrana){const r=rek();r.bot[wygrana?0:1]++;save('solo',r)}
const TRYBY={
  inf:{e:'♾️',n:'Nieskończoność',o:'Pytania bez końca i bez zegara. Kończysz, kiedy chcesz.',j:'najdłuższa seria'},
  czas:{e:'⏱️',n:'Na czas',o:'Ile odpowiedzi zdążysz, zanim skończy się zegar?',j:'najwięcej trafień'},
  zycia:{e:'❤️',n:'Trzy życia',o:'Trzy błędy i koniec. Jak daleko dojdziesz?',j:'najwięcej trafień'}};
const kluczRek=(t,id)=>[t,id||'mix',U.poziom,U.odp,t==='czas'?U.czasSolo:''].join('|');

function ekranSolo(){
  const r=rek(),naj=t=>Math.max(0,...Object.entries(r.r).filter(([k])=>k.startsWith(t+'|')).map(([,v])=>v));
  const kart=(id,e,n,o,d)=>`<button class="tryb" data-t="${id}"><span>${e}</span><div><b>${n}</b><p>${o}</p>${d?`<small>${d}</small>`:''}</div></button>`;
  ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>Gra solo</h2></div><div class="scroll" style="gap:12px">
  ${kart('bot','🤖','Podłoga z komputerem','Normalna gra o całą podłogę, przeciwnikiem jest komputer.',r.bot[0]+r.bot[1]?`Wygrane: ${r.bot[0]} z ${r.bot[0]+r.bot[1]}`:'')}
  ${Object.entries(TRYBY).map(([id,t])=>kart(id,t.e,t.n,t.o,naj(id)?`Rekord, ${t.j}: ${naj(id)}`:'')).join('')}
  ${r.razem?`<p class="note ctr">Odgadnięte łącznie: ${r.razem}</p>`:''}</div></div>`,start);
  on('#b',start);on('[data-t]',b=>b.dataset.t==='bot'?ustaw(false,false,true):ustawSolo(b.dataset.t));
}
function ustawSolo(t){
  const ks=wszystkie(),T0=TRYBY[t];
  ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>${T0.n}</h2></div><div class="scroll">
  ${t==='czas'?`<section><h3>Czas</h3>${seg('czasSolo',[[60,'1 minuta'],[120,'2 minuty'],[300,'5 minut']])}</section>`:''}
  <section><h3>Poziom</h3>${seg('poziom',[['latwe','Łatwy'],['norm','Normalny'],['trudne','Trudny'],['mix','Mieszany']])}</section>${segOdp()}
  <section><h3>Wybierz kategorię</h3><button class="btn main" id="mix">Wszystko po trochu</button><p class="note" style="margin-bottom:13px">Losuje z kategorii włączonych w „Nowej grze”, domyślnie bez 18+.</p>${siatka(ks,true)}</section></div></div>`,ekranSolo);
  szukaj();on('#b',ekranSolo);
  on('.seg button',b=>{const k=b.parentNode.dataset.k,v=b.dataset.v;U[k]=isNaN(v)?v:+v;zapU();b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))});
  on('#mix',()=>graSolo(t,null));on('.cat',b=>graSolo(t,b.dataset.c));
}

/* ---------- pytania ---------- */
let Q=null;
function graSolo(tryb,id){
  let ks=id?[kat(id)]:wszystkie().filter(c=>!U.off.includes(c.id));if(!ks.length)ks=window.DANE.filter(c=>!dor(c.id));
  Q={tryb,id,ks,kol:new Map(),ok:0,zle:0,seria:0,naj:0,zycia:3,ms:tryb==='czas'?U.czasSolo*1000:0,nast:null,ost:'',stop:false};
  Q.nast=losujPyt();
  ekran(`<div class="solo"><div class="pasekq"><button class="ico" id="k" aria-label="Zakończ">✕</button><div id="stanq"></div></div><div id="pyt"></div></div>`,pytajKoniec);
  on('#k',pytajKoniec);pytanie();if(tryb==='czas'){Q.ts=performance.now();zegarSolo(tok,Q)}
}
function losujPyt(){
  const k=Q.ks.length>1?shuf(Q.ks.filter(c=>c.id!==Q.ost))[0]:Q.ks[0],pul=pula(k);Q.ost=k.id;
  let q=Q.kol.get(k.id);if(!q?.length){q=kolejka(k,pul);if(q.length>1&&q[0]===Q.x)q.push(q.shift());Q.kol.set(k.id,q)}
  const x=q.shift();if(x.i&&!x.im)x.im=gotowy(x);return {k,pul,x};
}
function stanSolo(){
  const e=$('#stanq');if(!e)return;
  e.innerHTML=`<b>✓ ${Q.ok}</b>${Q.tryb==='zycia'?`<b>${'❤️'.repeat(Q.zycia)}${'🖤'.repeat(3-Q.zycia)}</b>`:Q.tryb==='czas'?`<b class="clk" id="zegq">${fmt(Q.ms)}</b>`:`<b>✗ ${Q.zle}</b>`}<b>🔥 ${Q.seria}</b>`;
}
function pytanie(){
  const {k,pul,x}=Q.nast;Q.x=x;Q.f='pyt';widziane(k,x);Q.nast=losujPyt();
  const tr=x.i?`<img src="${esc(x.i)}" alt="" draggable="false">`:`<div class="t ${k.k==='emoji'?'em':x.x.length<9?'l':x.x.length<32?'m':''}">${esc(x.x)}</div>`;
  $('#pyt').innerHTML=`<p class="katq">${esc(k.e)} ${esc(k.n)}: ${esc(k.q)}</p><div class="pic ${/^(flagi|mapy)/.test(x.i||'')?'kraj':''}">${tr}</div><div class="odpb">${odpHTML(x,k,pul)}</div>`;
  stanSolo();
  const pokaz=(kl)=>{const e=document.createElement('div');e.className='odp '+kl;e.textContent=x.a;$('#pyt .odp')?.remove();$('#pyt .pic').append(e)};
  podepnijOdp($('#pyt .odpb'),x,{moze:()=>Q&&(Q.f==='pyt'||Q.f==='ocena'),odslon(){Q.f='ocena';pokaz('');return true},wynik:ok=>ocen(ok,()=>pokaz(ok?'':'zle'))});
}
async function ocen(ok,pokaz){
  const t=tok,q=Q;Q.f='po';pokaz();
  if(ok){Q.ok++;Q.seria++;Q.naj=Math.max(Q.naj,Q.seria);dz.ok();wibr(25);const r=rek();r.razem++;save('solo',r)}
  else{Q.zle++;Q.seria=0;if(Q.tryb==='zycia')Q.zycia--;dz.pas();wibr([20,40,20])}
  stanSolo();
  const dalej=()=>{if(t!==tok||q!==Q||Q.f!=='po')return;Q.tryb==='zycia'&&Q.zycia<=0?koniecSolo():pytanie()};
  if(ok||Q.tryb==='czas'||U.odp==='sam'){await wait(ok?750:Q.tryb==='czas'?1300:1000);while($('.veil')&&t===tok)await wait(200);return dalej()}
  const e=$('#pyt .odpb'),b=document.createElement('button');b.className='btn main';b.textContent='Dalej';b.style.marginTop='12px';b.onclick=dalej;e.append(b);b.scrollIntoView({block:'end'});
}
function zegarSolo(t,q){
  if(t!==tok||q!==Q)return;const n=performance.now();
  if(!$('.veil')){const przed=q.ms;q.ms-=Math.min(n-q.ts,1000);
    if(q.ms<5000&&Math.ceil(przed/1000)!==Math.ceil(q.ms/1000)&&q.ms>0)dz.tik();
    if(q.ms<=0){q.ms=0;dz.koniec();return koniecSolo()}
    const z=$('#zegq');if(z)z.textContent=fmt(q.ms)}
  q.ts=n;requestAnimationFrame(()=>zegarSolo(t,q));
}
function pytajKoniec(){
  if($('.veil')||!Q)return;if(!Q.ok&&!Q.zle){const t=Q.tryb;Q=null;return ustawSolo(t)}
  const v=arkusz(`<h2>Przerwa</h2><button class="btn main" id="n">Gram dalej</button><button class="btn" id="t">Zakończ i pokaż wynik</button>`);on('#n',v.zamknij,v);on('#t',koniecSolo,v);
}
function koniecSolo(){
  const q=Q;Q=null;const T0=TRYBY[q.tryb],w=q.tryb==='inf'?q.naj:q.ok,r=rek(),kl=kluczRek(q.tryb,q.id),stary=r.r[kl]||0,nowy=w>stary;
  if(nowy){r.r[kl]=w;save('solo',r)}dz.wygr();
  const razem=q.ok+q.zle;
  ekran(`<div class="scr win" style="${col(nowy?2:1)}"><div style="margin-top:6vh"><p style="font-size:20px">${T0.n}, ${q.id?esc(q.ks[0].n):'wszystko po trochu'}</p><h1>${q.ok}</h1><p style="font-size:20px">${nowy&&stary?'Nowy rekord! ':''}${razem?`Trafione: ${q.ok} z ${razem} (${proc(q.ok,razem)})`:'Bez odpowiedzi'}</p></div>
  <div class="stack"><p style="font-size:18px">Najdłuższa seria: ${q.naj}<br>Rekord tutaj, ${T0.j}: ${Math.max(w,stary)}</p><button class="btn main" id="r">Jeszcze raz</button><button class="btn" id="m">Inny tryb</button></div></div>`,ekranSolo);
  on('#r',()=>graSolo(q.tryb,q.id));on('#m',ekranSolo);
}
