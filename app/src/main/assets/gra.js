'use strict';
const $=(s,e=document)=>e.querySelector(s), app=$('#app');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const rnd=n=>Math.floor(Math.random()*n);
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const KOL=['#ff7a66','#3fd6bf','#ffcb47','#bda3ff'], CIEN=['#a83f31','#1c8a79','#a67c12','#6f52bd'];
const col=i=>`--c:${KOL[i]};--s:${CIEN[i]}`;
const pola=n=>n===1?'1 pole':(n%10>1&&n%10<5&&(n%100<10||n%100>20))?n+' pola':n+' pól';

const U=Object.assign({imiona:['',''],plansza:'3x4',czas:45,limit:10,miejsca:'naprz',off:[],dzwiek:true,mecz:1,poziom:'norm',bonusy:true},load('ustawienia',{}));
const dor=id=>id==='dorosli'||id.startsWith('d18_'), DOR=window.DANE.map(c=>c.id).filter(dor);
// 18+ na podłodze trzeba świadomie włączyć; każda nowa taka kategoria startuje wyłączona
U.znane18=U.znane18||(U.v18?['dorosli']:[]);DOR.forEach(id=>{if(!U.znane18.includes(id)){U.znane18.push(id);if(!U.off.includes(id))U.off.push(id)}});
for(const [k,v] of Object.entries({odp:'abc',bot:'sredni',czasSolo:60}))U[k]??=v;
const zapU=()=>save('ustawienia',U);
let G=load('gra',null), D=null, wlasne=[], tok=0;
const zapG=()=>{if(!N?.gosc)save('gra',G)};
// N: połączenie z drugim telefonem (siec.js), null przy grze na jednym
var N=null;
const MIN=8;
const wszystkie=()=>[...window.DANE,...wlasne.filter(t=>t.t.length>=MIN)];
const kat=id=>N?.kat?.[id]||wszystkie().find(c=>c.id===id)||window.DANE[0];
const imionaGry=()=>N?N.im:U.imiona.map((_,i)=>imie(i));
const imie=(i,ps)=>(ps||U.imiona)[i]?.trim()||`Gracz ${i+1}`;

/* ---------- dźwięk ---------- */
let ac;
function ton(f,t=.12,typ='sine',g=.18,d=0){if(!U.dzwiek)return;try{ac=ac||new AudioContext();if(ac.state==='suspended')ac.resume();
  const o=ac.createOscillator(),v=ac.createGain(),s=ac.currentTime+d;o.type=typ;o.frequency.value=f;
  v.gain.setValueAtTime(g,s);v.gain.exponentialRampToValueAtTime(.001,s+t);o.connect(v).connect(ac.destination);o.start(s);o.stop(s+t)}catch{}}
const dz={ok(){ton(660,.1);ton(990,.18,'sine',.18,.08)},pas(){ton(190,.3,'sawtooth',.09)},tik(){ton(1100,.05,'square',.05)},
  koniec(){ton(300,.3,'sawtooth',.12);ton(200,.7,'sawtooth',.12,.25)},pop(){ton(520,.06,'triangle',.12)},
  wygr(){[523,659,784,1047].forEach((f,i)=>ton(f,.3,'triangle',.2,i*.13))}};
const wibr=x=>{try{navigator.vibrate?.(x)}catch{}};

/* ---------- ekrany ---------- */
let wstecz=null;
function ekran(html,back){tok++;app.innerHTML=html;wstecz=back}
const on=(s,f,e=app)=>e.querySelectorAll(s).forEach(b=>b.addEventListener('click',()=>f(b)));
function arkusz(html,zamk){const v=document.createElement('div');v.className='veil';v.innerHTML=`<div class="sheet">${html}</div>`;app.append(v);
  v.zamknij=()=>{v.remove();zamk?.()};if(zamk!==false)v.addEventListener('click',e=>{if(e.target===v)v.zamknij()});return v}
// systemowy przycisk „wstecz”; zwraca false, gdy apka ma się zamknąć
window.naWstecz=()=>{const v=$('.veil');if(v){if(!v.dataset.staly)v.zamknij();return true}if(!wstecz)return false;wstecz();return true};

function start(){
  D=null;
  const l='POD ŁO GA'.replace(/ /g,'').split('');
  const kom=[l[0],l[1],l[2],'',  '',l[3],l[4],'',  '','',l[5],l[6]];
  const kl=['a','a','a','c','c','b','b','c','c','c','a','a'];
  ekran(`<div class="scr home"><div><div class="logo" aria-label="Podłoga">${kom.map((x,i)=>`<i class="${kl[i]}" style="--d:${i*.7}s">${x}</i>`).join('')}</div>
  </div>
  <div class="stack"><div id="nowsza"></div>${G?'<button class="btn main" id="wroc">Wróć do gry</button>':''}
  <button class="btn ${G?'':'main'}" id="nowa">Nowa gra</button><button class="btn" id="szybki">Szybka gra, jedna kategoria</button><button class="btn" id="solo">Gra solo</button><button class="btn" id="dwa">Gra na dwóch telefonach</button>
  <div class="two"><button class="btn" id="talie">Moje talie</button><button class="btn" id="stat">Statystyki</button></div><button class="link" id="jak">Jak grać</button></div></div>`,null);
  on('#solo',ekranSolo);on('#dwa',ekranSieci);on('#stat',statystyki);nowaWersja();
  on('#wroc',podloga);on('#nowa',()=>ustaw(false));on('#szybki',()=>ustaw(true));on('#talie',talie);on('#jak',jak);
}

// dokąd wraca „wstecz”: przy dwóch telefonach do poczekalni
const dom=()=>N?poczekalnia():start();
const seg=(k,opts)=>`<div class="seg" data-k="${k}">${opts.map(([v,n])=>`<button data-v="${v}" class="${String(U[k])===String(v)?'on':''}">${n}</button>`).join('')}</div>`;
const norm=t=>t.toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function siatka(ks,szybki){
  const gr=[['Moje talie',c=>wlasne.includes(c)],['Obrazki',c=>!wlasne.includes(c)&&c.k==='foto'],['Podpowiedzi',c=>!wlasne.includes(c)&&c.k!=='foto'&&!dor(c.id)],['18+',c=>dor(c.id)]];
  return `<input type="text" id="szuk" placeholder="Szukaj kategorii" aria-label="Szukaj kategorii">
  ${gr.map(([n,f])=>[n,ks.filter(f)]).filter(g=>g[1].length).map(([n,k])=>`<div class="grupa"><h4>${n}</h4><div class="cats">${k.map(c=>`<button class="cat ${!szybki&&U.off.includes(c.id)?'off':''}" data-c="${esc(c.id)}"><span>${esc(c.e)}</span>${esc(c.n)}</button>`).join('')}</div></div>`).join('')}
  <p class="note ctr" id="brak" hidden>Nie ma takiej kategorii.</p>`;
}
function szukaj(){$('#szuk').addEventListener('focus',e=>setTimeout(()=>e.target.scrollIntoView({block:'start'}),300));$('#szuk').addEventListener('input',e=>{const q=norm(e.target.value.trim());let ile=0;
  app.querySelectorAll('.grupa').forEach(g=>{let w=0;g.querySelectorAll('.cat').forEach(b=>{const t=norm(b.textContent).includes(q);b.hidden=!t;w+=t});g.hidden=!w;ile+=w});$('#brak').hidden=ile>0})}
function ustaw(szybki,otw,bot){
  const wroc=bot?ekranSolo:dom;
  const n=szybki?2:bot?1:U.imiona.length, ks=wszystkie();if(N)N.wyslij({t:'czekaj'});
  const gracze=`${N?'':`<section><h3>${bot?'Twoje imię':'Gracze'}</h3>${[...Array(n)].map((_,i)=>`<div class="name"><b style="background:${KOL[i]}"></b><input type="text" maxlength="12" data-i="${i}" placeholder="Gracz ${i+1}" value="${esc(U.imiona[i]||'')}">${!szybki&&i>1?`<button class="x" data-u="${i}" aria-label="Usuń gracza">✕</button>`:''}</div>`).join('')}
  ${!szybki&&!bot&&n<4?'<button class="link" id="dod">Dodaj gracza</button>':''}</section>
  ${bot?`<section><h3>Komputer</h3>${seg('bot',[['slaby','Słaby'],['sredni','Średni'],['mocny','Mocny']])}</section>${segOdp()}`:`<section><h3>Jak siedzicie?</h3>${seg('miejsca',[['naprz','Naprzeciwko'],['obok','Obok siebie']])}<p class="note" id="mn"></p></section>`}`}
  <section><h3>Czas na pojedynek</h3>${seg('czas',[[30,'30 s'],[45,'45 s'],[60,'60 s']])}</section>`;
  const trud=`<section><h3>Poziom</h3>${seg('poziom',[['latwe','Łatwy'],['norm','Normalny'],['trudne','Trudny'],['mix','Mieszany']])}</section>`;
  ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>${szybki?'Szybka gra':bot?'Podłoga z komputerem':'Nowa gra'}</h2>
  <button class="ico" id="dz" aria-label="Dźwięk">${U.dzwiek?'🔊':'🔇'}</button></div><div class="scroll">
  ${szybki?`<section><h3>Gramy do</h3>${seg('mecz',[[1,'1 wygranej'],[2,'2 wygranych'],[3,'3 wygranych']])}</section>${trud}
  <details ${otw?'open':''}><summary>${N?'Czas':'Gracze, czas i miejsca'}</summary><div class="srodek">${gracze}</div></details>
  <section><h3>Wybierz kategorię</h3><button class="btn" id="los" style="margin-bottom:13px">Losuj kategorię</button>${siatka(ks,true)}</section>`
  :`${gracze}${trud}<section><h3>Podłoga</h3>${seg('plansza',[['3x3','3 × 3'],['3x4','3 × 4'],['4x4','4 × 4'],['4x5','4 × 5']])}</section>
  <section><h3>Koniec gry</h3>${seg('limit',[[6,'6 pojedynków'],[10,'10'],[16,'16'],[0,'cała podłoga']])}</section>
  <section><h3>Bonusy</h3>${seg('bonusy',[['true','Włączone'],['false','Wyłączone']])}<p class="note">Pola z ⭐ kryją niespodziankę dla atakującego. Trzy wygrane z rzędu dają 5 sekund więcej w następnym pojedynku.</p></section>
  <section><h3>Kategorie</h3><p class="note" style="margin:-4px 0 10px">Stuknij, żeby wyłączyć te, których nie chcecie.</p><div class="two" style="margin-bottom:10px"><button class="maly" id="wsz">Włącz wszystkie</button><button class="maly" id="zad">Wyłącz wszystkie</button></div><button class="maly" id="d18" style="width:100%;margin-bottom:10px">🔞 Włącz lub wyłącz 18+</button>${siatka(ks,false)}</section>`}
  </div>${szybki?'':'<button class="btn main" id="go">Na podłogę</button>'}</div>`,wroc);
  szukaj();
  const opis=()=>{const m=$('#mn');if(m)m.textContent=U.miejsca==='naprz'?'Telefon leży między Wami i sam obraca się do zgadującego. Druga osoba widzi odpowiedź i zatwierdza.':'Patrzycie na jeden ekran. Odpowiedź pokazuje się po przytrzymaniu paska.'};
  opis();on('#b',wroc);on('#dz',b=>{U.dzwiek=!U.dzwiek;b.textContent=U.dzwiek?'🔊':'🔇';zapU();dz.pop()});
  app.querySelectorAll('.name input').forEach(i=>i.addEventListener('input',()=>{U.imiona[+i.dataset.i]=i.value;zapU()}));
  on('.seg button',b=>{const k=b.parentNode.dataset.k,v=b.dataset.v;U[k]=v==='true'?true:v==='false'?false:isNaN(v)?v:+v;zapU();b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));opis()});
  on('#dod',()=>{U.imiona.push('');zapU();ustaw(false)});on('[data-u]',b=>{U.imiona.splice(+b.dataset.u,1);zapU();ustaw(false)});
  if(szybki){const g=id=>zapowiedz({kat:id,p:[0,1],im:N?N.im:[imie(0),imie(1)],szybki:true,wynik:{0:0,1:0}});
    on('.cat',b=>g(b.dataset.c));on('#los',()=>{const l=ks.filter(c=>!dor(c.id));g(l[rnd(l.length)].id)});return}
  on('.cat',b=>{const id=b.dataset.c,i=U.off.indexOf(id);i<0?U.off.push(id):U.off.splice(i,1);b.classList.toggle('off',i<0);zapU();ile()});
  const wsz=off=>{U.off=off?ks.map(c=>c.id):[...DOR];odsw()};
  const odsw=()=>{zapU();app.querySelectorAll('.cat').forEach(b=>b.classList.toggle('off',U.off.includes(b.dataset.c)));ile()};
  on('#d18',()=>{const wl=DOR.some(id=>U.off.includes(id));U.off=U.off.filter(id=>!dor(id));if(!wl)U.off.push(...DOR);odsw()});on('#wsz',()=>wsz(false));on('#zad',()=>wsz(true));
  const ile=()=>{const z=ks.filter(c=>!U.off.includes(c.id)).length;$('#go').disabled=z<4;$('#go').textContent=z<4?'Włącz co najmniej 4 kategorie':'Na podłogę'};ile();
  on('#go',()=>{const f=()=>{nowaGra(bot);podloga(true)};if(!G)return f();
    const v=arkusz('<h2>Zacząć od nowa?</h2><p>Trwająca gra przepadnie.</p><button class="btn main" id="t">Zacznij nową</button><button class="btn" id="n">Zostaw starą</button>');on('#t',f,v);on('#n',v.zamknij,v)});
}

/* ---------- podłoga ---------- */
function nowaKat(){
  const pula=wszystkie().filter(c=>!U.off.includes(c.id)).map(c=>c.id), na=G.pola.map(p=>p.k);
  let w=pula.filter(k=>!na.includes(k)&&!G.byly.includes(k));
  if(!w.length)w=pula.filter(k=>!na.includes(k));if(!w.length)w=pula;
  return w[rnd(w.length)];
}
function nowaGra(bot){
  const [c,r]=U.plansza.split('x').map(Number),im=bot?[U.imiona[0]?.trim()||'Ty','Komputer']:imionaGry(),n=im.length;
  G={im,c,r,pola:[],byly:[],nr:0,limit:U.limit,wygr:Array(n).fill(0),tura:0,bonusy:U.bonusy,plus:Array(n).fill(0),seria:Array(n).fill(0)};
  if(bot)G.bot=1;
  const kol=shuf([...Array(n).keys()]);
  const wl=shuf([...Array(c*r)].map((_,i)=>kol[i%n]));
  for(let i=0;i<c*r;i++)G.pola.push({w:wl[i],k:nowaKat()});
  if(G.bonusy)shuf(G.pola).slice(0,Math.ceil(c*r/5)).forEach(p=>p.g=1);
  G.tura=kol[n-1];zapG(); // zaczyna ten, kto przy nierównym podziale ma mniej pól
}
const ma=i=>G.pola.filter(p=>p.w===i).length;
const sas=i=>{const x=i%G.c,y=Math.floor(i/G.c),o=[];if(x)o.push(i-1);if(x<G.c-1)o.push(i+1);if(y)o.push(i-G.c);if(y<G.r-1)o.push(i+G.c);return o};
const cel=i=>G.pola[i].w!==G.tura&&sas(i).some(j=>G.pola[j].w===G.tura);

async function podloga(losuj,flip){
  losuj=losuj===true;
  if(N&&!N.gosc)N.wyslij({t:'podloga',G,losuj,flip,kat:N.opisy(G.pola.map(p=>p.k))});
  const boci=G.bot===G.tura, moja=!boci&&(!N||G.tura===N.ja), wyjdz=N?pytajRozlacz:start;
  ekran(`<div class="scr floor"><div class="top" style="min-height:0"><div class="scores" style="flex:1">${G.im.map((n,i)=>`<div class="score ${i===G.tura&&!losuj?'on':''} ${ma(i)?'':'dead'}" style="${col(i)}"><span>${esc(n)}</span><b>${ma(i)}</b></div>`).join('')}</div>
  <button class="ico" id="menu" aria-label="Menu">☰</button></div>
  <div class="say" id="say"></div>
  <div class="board c${G.c}" style="grid-template-columns:repeat(${G.c},minmax(0,1fr));grid-template-rows:repeat(${G.r},minmax(0,1fr))">
  ${G.pola.map((p,i)=>{const k=kat(p.k);return `<button class="tile ${p.w===G.tura?'mine':''} ${cel(i)?'cel':''} ${i===flip?'flip':''}" data-i="${i}" style="${col(p.w)}">${p.g?'<i class="gw">⭐</i>':''}<span>${esc(k.e)}</span>${esc(k.n)}</button>`}).join('')}</div>
  <p class="dim ctr" style="font-size:14px;padding-top:4px">${G.limit?`Pojedynek ${Math.min(G.nr+1,G.limit)} z ${G.limit}`:`Pojedynek ${G.nr+1}`}${N?`, grasz jako ${esc(G.im[N.ja])}`:''}</p></div>`,wyjdz);
  on('#menu',()=>{const v=arkusz(`<h2>Przerwa</h2><button class="btn main" id="d">Gramy dalej</button>${N?.gosc?'':'<button class="btn" id="z">Zakończ i policz pola</button>'}<button class="btn" id="m">${N?'Rozłącz telefony':'Wyjdź do menu'}</button><p class="note ctr">Gra się zapisuje, możesz wrócić później.</p>`);
    on('#d',v.zamknij,v);on('#m',()=>{v.remove();wyjdz()},v);on('#z',()=>{G.limit=G.nr;zapG();sprawdz()},v)});
  const t=tok, say=$('#say'), tiles=[...app.querySelectorAll('.tile')];
  if(losuj){say.textContent='Losujemy, kto zaczyna…';
    const moje=G.pola.map((p,i)=>i).filter(i=>G.pola[i].w===G.tura);let last=-1;
    for(let i=0;i<16;i++){let x;do x=i===15?moje[rnd(moje.length)]:rnd(tiles.length);while(x===last&&tiles.length>1&&i<15);
      if(last>=0)tiles[last].classList.remove('flash');tiles[x].classList.add('flash');last=x;dz.pop();await wait(70+i*i*1.6);if(t!==tok)return}
    await wait(500);if(t!==tok)return;tiles[last].classList.remove('flash');app.querySelectorAll('.score')[G.tura].classList.add('on')}
  say.innerHTML=moja?`${esc(G.im[G.tura])}, wybierz pole, które atakujesz`:`${esc(G.im[G.tura])} wybiera pole do ataku`;
  const sr=G.seria?.[G.tura]>=2;if(sr)say.innerHTML+=`<br><small>${G.seria[G.tura]} wygrane z rzędu 🔥</small>`;
  $('.board').classList.add('pick');
  if(boci){await wait(1100);if(t!==tok)return;while($('.veil')){await wait(300);if(t!==tok)return}
    const c=G.pola.map((_,i)=>i).filter(cel),g=c.filter(i=>G.pola[i].g),i=(g.length&&Math.random()<.6?shuf(g):shuf(c))[0];
    tiles[i].classList.add('flash');dz.pop();await wait(500);if(t!==tok)return;while($('.veil')){await wait(300);if(t!==tok)return}
    return zapowiedz({...atak(i),przez:true})}
  on('.tile',b=>{const i=+b.dataset.i;if(!moja)return;
    if(!cel(i)){say.textContent=G.pola[i].w===G.tura?'To Twoje pole. Atakuj sąsiednie pole przeciwnika.':'To pole nie sąsiaduje z Twoim.';return}
    dz.pop();zapowiedz(atak(i))});
}

const atak=i=>({kat:G.pola[i].k,p:[G.tura,G.pola[i].w],im:G.im,pole:i,z:shuf(sas(i).filter(j=>G.pola[j].w===G.tura))[0]});
const plus=(o,i)=>o.szybki?0:G?.plus?.[o.p[i]]||0;
function zapowiedz(o){
  const k=kat(o.kat),[a,b]=o.p;
  const v=arkusz(`<div class="big">${esc(k.e)}</div><h2 class="ctr" style="font-size:36px">${esc(k.n)}</h2><p class="ctr dim">${esc(k.q)}</p>
  <div class="vs"><div style="${col(a)}">${esc(o.im[a])}</div>kontra<div style="${col(b)}">${esc(o.im[b])}</div></div>
  ${[0,1].map(i=>plus(o,i)?`<p class="ctr">🔥 ${esc(o.im[o.p[i]])} ma ${plus(o,i)} s więcej</p>`:'').join('')}${o.pole!=null&&G.pola[o.pole].g?'<p class="ctr">⭐ Wygrany atak odsłoni niespodziankę</p>':''}
  <p class="ctr">${o.przez?'Komputer atakuje i zaczyna.':`Zaczyna ${esc(o.im[a])}.`} ${N||(G?.bot!=null&&!o.szybki)?'':U.miejsca==='naprz'?`${o.p[0]<o.p[1]||o.im.length>2?esc(o.im[a]):esc(o.im[b])} siedzi przy dolnej krawędzi telefonu.`:'Połóżcie telefon tak, żebyście oboje widzieli.'}</p>
  <button class="btn main" id="s">Start</button>${o.final?'':o.przez?'<button class="btn" id="m">Wyjdź do menu</button>':'<button class="btn" id="n">Inny wybór</button>'}`,o.final||o.przez?false:undefined);
  if(o.final||o.przez)v.dataset.staly=1;on('#m',start,v);
  on('#s',()=>pojedynek(o),v);on('#n',v.zamknij,v);
}

/* ---------- pojedynek ---------- */
function pula(k){ // hasła na wybranym poziomie; gdy jest ich mało, dobieramy z sąsiedniego
  if(U.poziom==='mix'||wlasne.includes(k))return k.t;
  const kol={latwe:[1,2,3],norm:[1,2,3],trudne:[3,2,1]}[U.poziom]||[1,2,3], ile=U.poziom==='norm'?2:1;
  let t=[];kol.forEach((l,i)=>{if(i<ile||t.length<25)t=t.concat(k.t.filter(x=>(x.l||2)===l))});return t;
}
function kolejka(k,pul){ // najpierw to, czego dawno nie było
  const w=load('widziane',{})[k.id]||[];
  const klucz=x=>x.a+(x.x||x.i||''), poz=new Map(w.map((x,i)=>[x,i]));
  const nowe=shuf(pul.filter(x=>!poz.has(klucz(x))));
  const stare=pul.filter(x=>poz.has(klucz(x))).sort((a,b)=>poz.get(klucz(a))-poz.get(klucz(b)));
  const pol=Math.ceil(stare.length/2);
  return [...nowe,...shuf(stare.slice(0,pol)),...shuf(stare.slice(pol))];
}
function widziane(k,x){const w=load('widziane',{}),q=x.a+(x.x||x.i||'');if(x.wl)return;w[k.id]=[...(w[k.id]||[]).filter(y=>y!==q),q];save('widziane',w)}

const naprzec=()=>!N&&!(D?.b>=0)&&U.miejsca==='naprz';
function ekranDuel(){
  const naprz=naprzec(),{o,k}=D;
  ekran(`<div id="duel" class="${naprz?'naprz':'obok'}"><div class="stage"></div><div class="odl"><div><p>${esc(k.e)} ${esc(k.n)}</p><b></b><p>Zaczyna ${esc(o.im[o.p[0]])}</p></div></div></div>`,pauza);
  const dolny=o.im.length>2?o.p[0]:Math.min(...o.p);
  D.obr=()=>naprz&&o.p[D.akt]!==dolny;
  if(D.obr())$('.odl').style.transform='rotate(180deg)';
}
async function odliczaj(t){for(const n of [3,2,1]){const b=$('.odl b');if(!b)return;b.outerHTML=`<b>${n}</b>`;dz.tik();await wait(850);if(t!==tok)return}}
async function pojedynek(o){
  if(N?.gosc)return N.wyslij({t:'atak',pole:o.pole});
  const k=kat(o.kat),pul=pula(k);let q=kolejka(k,pul);
  if(N){q=q.slice(0,N.maks(k,q));await N.obrazy(q)}
  D={o,k,pula:N?q:pul,q,i:0,nr:0,czas:[0,1].map(i=>(U.czas+plus(o,i))*1000),akt:0,f:'odl',ok:[0,0],pas:[0,0],zuz:[0,0],cofka:null,pasek:null,b:G?.bot!=null&&!o.szybki?o.p.indexOf(G.bot):-1};
  const d=D;if(N)N.wyslij({t:'start',o,k:{id:k.id,n:k.n,e:k.e,q:k.q,k:k.k},czas:D.czas});
  ekranDuel();const t=tok;rysuj();await odliczaj(t);if(t!==tok||d!==D)return;
  $('.odl').remove();widziane(k,D.q[0]);D.f='gra';D.ost=performance.now();stan();petla(t);
}
// wysyła drugiemu telefonowi aktualny stan pojedynku
function stan(){if(N&&!N.gosc&&D)N.wyslij({t:'stan',nr:D.nr,czas:D.czas,akt:D.akt,f:D.f,ok:D.ok,pasek:D.pasek,cof:!!D.cofka,q:[0,1,2,3].map(j=>{const x=D.q[(D.i+j)%D.q.length];return {a:x.a,x:x.x,i:x.i}})})}
const zrodlo=x=>N?.obr?.get(x.i)||x.i;
const fmt=ms=>ms>=10000?String(Math.ceil(ms/1000)):Math.max(0,ms/1000).toFixed(1).replace('.',',');
const gotowy=x=>{const im=new Image();im.src=zrodlo(x);return im};
function rysuj(){
  const {o,k}=D,x=D.q[D.i],a=D.akt,b=1-a,naprz=naprzec();D.pasek=null;D.nr++;
  // przy zmianie strony hasło i odpowiedź są zakryte, aż ekran skończy się obracać; zegar wtedy stoi
  const du=$('#duel'),obr=!!D.obr(),zm=D.f!=='odl'&&du.classList.contains('obr')!==obr;du.classList.toggle('obr',obr);
  if(zm){const d=D;clearTimeout(d.kryj);du.classList.add('kryj');d.kryj=setTimeout(()=>{d.kryj=0;if(d===D)du.classList.remove('kryj')},430)}
  const tr=x.i?`<img src="${esc(zrodlo(x))}" alt="" draggable="false">`:`<div class="t ${k.k==='emoji'?'em':x.x.length<9?'l':x.x.length<32?'m':''}">${esc(x.x)}</div>`;
  const pic=`<div class="pic ${/^(flagi|mapy)/.test(x.i||'')?'kraj':''}">${tr}<button class="pauza" aria-label="Pauza">❚❚</button></div>`;
  const pas='<button class="pas">Pas<small>−3 s</small></button>', dob='<button class="dob">Dobrze</button>';
  const zeg=(i,on)=>`<div class="ja ${on?'on':''}" data-z="${i}" style="${col(o.p[i])}"><span>${esc(o.im[o.p[i]])}</span><span class="clk"></span></div>`;
  $('.stage').innerHTML=naprz
   ?`<div class="sad" style="${col(o.p[b])}"><div class="info"><b>${esc(x.a)}</b><span>${esc(o.im[o.p[b]])} <i style="font-style:normal" data-z="${b}"><span class="clk" style="font:inherit"></span></i> s</span></div>${dob}</div>${pic}<div class="bar">${zeg(a,1)}${pas}</div>`
   :`<div class="clocks">${zeg(0,a===0)}${zeg(1,a===1)}</div>${pic}${D.b===a?'<div class="peek mysli">Komputer myśli…</div>':D.b>=0?`<div class="odpb">${odpHTML(x,k,D.pula)}</div><div class="sad">${pas}</div>`:!N?`<div class="peek">Przytrzymaj, żeby sprawdzić odpowiedź</div><div class="sad">${pas}${dob}</div>`
   :o.p[a]===N.ja?`<div class="peek">Mów na głos, zatwierdza ${esc(o.im[o.p[b]])}</div><div class="sad">${pas}</div>`:`<div class="peek show odpw">${esc(x.a)}</div><div class="sad">${dob}</div>`}`;
  const klik=(s,f,m)=>{const e=$(s);if(e)e.onclick=()=>N?.gosc?N.wyslij({t:m,nr:D.nr}):f()};
  $('.pauza').onclick=pauza;klik('.pas',()=>pasuj(),'pas');klik('.dob',dobrze,'dobrze');
  if(D.b===a)D.botMs=mysliBot();else if(D.b>=0)podepnijOdp($('.odpb'),x,{odslon(){if(D.f!=='gra')return false;D.f='ocena';pasek(x.a);return true},wynik(ok){if(D.f==='ocena')D.f='gra';ok?dobrze():pasuj('Źle, 3 sekundy straty')},moze:()=>D.f==='gra'||D.f==='ocena'});
  const p=$('.peek');if(p&&!N&&D.b<0){p.onpointerdown=()=>{p.textContent=x.a;p.classList.add('show')};p.onpointerup=p.onpointerleave=p.onpointercancel=()=>{p.textContent='Przytrzymaj, żeby sprawdzić odpowiedź';p.classList.remove('show')}}
  for(let j=1;j<4;j++){const n=D.q[(D.i+j)%D.q.length];if(n.i&&!n.im)n.im=gotowy(n)}
  zegary();stan();
}
function zegary(){for(const i of [0,1]){const z=$(`#duel [data-z="${i}"]`);if(z){$('.clk',z).textContent=fmt(D.czas[i]);z.classList.toggle('mało',D.czas[i]<10000&&i===D.akt)}}}
function petla(t){
  if(t!==tok||!D)return;const n=performance.now();
  if(!D.kryj&&(D.f==='gra'||D.f==='pas')){const przed=D.czas[D.akt],dt=Math.min(n-D.ost,1000);D.czas[D.akt]-=dt;if(D.zuz)D.zuz[D.akt]+=dt;const po=D.czas[D.akt];
    if(po<5000&&Math.ceil(przed/1000)!==Math.ceil(po/1000)&&po>0)dz.tik();
    if(po<=0){D.czas[D.akt]=0;zegary();if(!N?.gosc)return koniec()}
    else if(D.f==='pas'&&N?.gosc)zegary();
    else if(D.f==='pas'&&(D.pasMs-=n-D.ost)<=0){D.f='gra';D.pasMs=0;nast();rysuj()}
    else zegary();
    if(D.f==='gra'&&D.b===D.akt&&(D.botMs-=dt)<=0)Math.random()<BOT[U.bot].pas?pasuj('Komputer nie wie, 3 sekundy straty'):dobrze()}
  D.ost=n;requestAnimationFrame(()=>petla(t));
}
function nast(){D.i++;if(D.i>=D.q.length){const os=D.q[D.i-1];D.q=shuf(D.pula);if(D.q[0]===os)D.q.push(D.q.shift());D.i=0}widziane(D.k,D.q[D.i])}
const pasek=(x,kl='',s='')=>{D.pasek=[x,kl,s];stan();const e=document.createElement('div');e.className='odp '+kl;e.innerHTML=(s?`<small>${esc(s)}</small>`:'')+esc(x);$('.pic .odp')?.remove();$('.pic').append(e)};
const zapamietaj=()=>D.cofka={czas:[...D.czas],akt:D.akt,x:D.q[D.i],ok:[...D.ok],pas:[...D.pas]};
async function dobrze(){
  if(D.f!=='gra'||D.kryj)return;zapamietaj();D.f='zmiana';D.ok[D.akt]++;dz.ok();wibr(30);pasek(D.q[D.i].a);
  const t=tok,d=D;await wait(650);if(t!==tok||d!==D)return;
  D.akt=1-D.akt;nast();rysuj();
  if(D.f==='zmiana')D.f='gra';else D.poPauzie='gra';stan();
}
function pasuj(op='Pas, 3 sekundy straty'){if(D.f!=='gra'||D.kryj)return;zapamietaj();D.pas[D.akt]++;D.f='pas';D.pasMs=3000;dz.pas();wibr([20,40,20]);pasek(D.q[D.i].a,'zle',op)}
function pauza(){
  if(!D||D.f==='odl'||D.f==='koniec'||D.f==='pauza')return;
  if(N?.gosc)return N.wyslij({t:'pauza'});
  D.poPauzie=D.f==='zmiana'?'gra':D.f;D.f='pauza';pokazPauze(!!D.cofka);stan();
}
function pokazPauze(cof){
  if($('.veil.pz'))return;
  const v=arkusz(`<h2>Pauza</h2><button class="btn main" data-p="d">Gramy dalej</button>${cof?'<button class="btn" data-p="c">Cofnij ostatnie stuknięcie</button>':''}<button class="btn" data-p="w">Przerwij pojedynek</button>`);
  v.classList.add('pz');v.style.background='var(--bg)';v.zamknij=()=>poPauzie('d');on('[data-p]',b=>poPauzie(b.dataset.p),v);
}
function poPauzie(a){
  if(N?.gosc)return N.wyslij({t:'popauzie',a});
  if(D?.f!=='pauza')return;$('.veil.pz')?.remove();
  if(a==='w'){const o=D.o;D=null;return o.szybki?ustaw(true):o.final?dogrywka():podloga()}
  if(a==='c'&&D.cofka){const c=D.cofka;D.czas=c.czas;D.akt=c.akt;D.ok=c.ok;D.pas=c.pas;D.cofka=null;D.f='gra';D.q.splice(D.i,0,c.x);D.ost=performance.now();return rysuj()}
  D.f=D.poPauzie;D.ost=performance.now();stan();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauza()});

const NIESP=[
  ['⏱️ Dodatkowe 5 sekund w następnym pojedynku.',g=>{G.plus[g]+=5}],
  ['⚡ Jeszcze jeden ruch!',()=>'ruch'],
  ['🧨 Drugie pole gratis!',(g,o)=>{const c=shuf(G.pola.map((_,i)=>i).filter(i=>G.pola[i].w===o.p[1]&&sas(i).some(j=>G.pola[j].w===g)))[0];if(c==null){G.plus[g]+=5;return}G.pola[c].w=g}]];
let poWyniku=null;
async function koniec(){
  const d=D,{o,k}=D,pr=D.akt,wy=1-pr,x=D.q[D.i],zost=D.czas[wy];D.f='koniec';dz.koniec();wibr(400);
  $('.pauza')?.remove();if(!D.pasek)pasek(x.a,'zle','Koniec czasu');else stan();
  const t=tok;await wait(1700);if(t!==tok||d!==D)return;
  const W=o.p[wy],P=o.p[pr],teksty=[];let flip,mecz=false;
  if(o.szybki){o.wynik[W]++;mecz=o.wynik[W]>=U.mecz}
  if(!o.szybki&&!o.final){ // wynik zapisujemy od razu, żeby zamknięcie apki nic nie zepsuło
    G.nr++;G.wygr[W]++;G.byly=[...G.byly,o.kat].slice(-12);
    flip=wy===0?o.pole:o.z;const stara=kat(G.pola[flip].k).n;
    G.pola[o.pole].k=nowaKat();G.pola[flip].w=W;
    teksty.push(wy===0?`Przejmuje pole „${k.n}”.`:`Obrona udana. Zabiera pole „${stara}”.`);
    let ruch;
    if(G.bonusy){
      G.plus[W]=0;G.plus[P]=0;G.seria[W]++;G.seria[P]=0;
      if(wy===0&&G.pola[o.pole].g){delete G.pola[o.pole].g;const n=NIESP[rnd(NIESP.length)];ruch=n[1](W,o);teksty.push(`⭐ Niespodzianka! ${n[0]}`)}
      if(G.seria[W]%3===0){G.plus[W]+=5;teksty.push(`🔥 ${G.seria[W]} wygrane z rzędu: 5 s więcej w następnym pojedynku.`)}
    }
    if(ruch!=='ruch')kolejny();zapG();
  }
  const w={W,P,im:o.im,ok:[d.ok[wy],d.ok[pr]],zost,teksty,mecz,szybki:!!o.szybki,mdo:U.mecz,wynik:o.wynik,
    rec:d.b>=0?null:{k:k.id,n:k.n,g:[wy,pr].map((i,j)=>({im:o.im[o.p[i]],w:!j,ok:d.ok[i],pas:d.pas[i],ms:Math.round(d.zuz[i])}))}};
  poWyniku=a=>{
    if(o.szybki)return a==='i'?ustaw(true):pojedynek({...o,p:[P,W],wynik:mecz?{0:0,1:0}:o.wynik});
    o.final?wygrana(W):sprawdz(flip)};
  D=null;if(N)N.wyslij({t:'wynik',w});pokazWynik(w);
}
function pokazWynik(w){
  zapiszPojedynek(w.rec);const {W,P}=w;
  const v=arkusz(`<h2 class="ctr" style="font-size:44px;color:${KOL[W]}">${w.mecz&&w.mdo>1?'Mecz wygrywa':'Wygrywa'} ${esc(w.im[W])}</h2>
  ${w.szybki&&w.mdo>1?`<p class="ctr bc" style="font-size:30px">${esc(w.im[W])} ${esc(w.wynik[W])} : ${esc(w.wynik[P])} ${esc(w.im[P])}</p>`:''}
  ${w.teksty.map(t=>`<p class="ctr" style="font-size:18px">${esc(t)}</p>`).join('')}
  <div class="vs"><div style="${col(W)}">${esc(w.ok[0])}</div>trafień<div style="${col(P)}">${esc(w.ok[1])}</div></div>
  <p class="ctr dim">W zapasie zostało ${fmt(w.zost)} s</p>
  <button class="btn main" data-w="d">${w.szybki?(w.mecz?'Rewanż':'Następna runda'):'Dalej'}</button>${w.szybki?`<button class="btn" data-w="i">${w.mecz?'Inna kategoria':'Zakończ mecz'}</button>`:''}`,false);
  v.dataset.staly=1;dz.wygr();on('[data-w]',b=>wynikDalej(b.dataset.w),v);
  if(w.szybki){delete v.dataset.staly;v.zamknij=()=>wynikDalej('i')}
}
function wynikDalej(a){if(N?.gosc)return N.wyslij({t:'dalej',a});const f=poWyniku;poWyniku=null;f?.(a)}
function kolejny(){const n=G.im.length;for(let i=1;i<=n;i++){const j=(G.tura+i)%n;if(ma(j)){G.tura=j;return}}}
const lider=()=>{const m=Math.max(...G.im.map((_,i)=>ma(i)));return G.im.map((_,i)=>i).filter(i=>ma(i)===m)};
function sprawdz(flip){
  const zywi=G.im.filter((_,i)=>ma(i)).length;
  if(zywi>1&&!(G.limit!==0&&G.nr>=G.limit)&&!G.stop)return podloga(false,flip);
  const l=lider();l.length>1?dogrywka():wygrana(l[0]);
}
function dogrywka(){
  const [a,b]=shuf(lider()).slice(0,2);G.stop=true;zapG();
  if(N)N.wyslij({t:'remis'});ekranRemisu();
  zapowiedz({kat:nowaKat(),p:[a,b],im:G.im,final:true});
}
const ekranRemisu=()=>ekran(`<div class="scr"><h1 style="font-size:60px;margin-top:8vh">Remis.<br>Dogrywka.</h1><p>Jeden pojedynek o całą podłogę.</p></div>`,N?pytajRozlacz:start);
function wygrana(w){const g=G;G=null;zapG();if(N)N.wyslij({t:'wygrana',g,w});pokazWygrana(g,w)}
function pokazWygrana(g,w){
  g.bot!=null?zapiszBota(w!==g.bot):zapiszGre(g.im,w);const m=g.pola.filter(p=>p.w===w).length;dz.wygr();wibr([80,60,80,60,200]);
  ekran(`<div class="scr win" style="${col(w)}"><div style="margin-top:6vh"><p style="font-size:20px">Podłoga należy do</p><h1>${esc(g.im[w])}</h1></div>
  <div class="stack"><p style="font-size:19px">${g.im.map((n,i)=>`${esc(n)}: ${pola(g.pola.filter(p=>p.w===i).length)}, wygrane pojedynki: ${esc(g.wygr[i])}`).join('<br>')}</p>
  <button class="btn main" id="r">Jeszcze raz</button><button class="btn" id="m">Menu</button></div></div>`,dom);
  on('#r',()=>N?.gosc?N.wyslij({t:'jeszcze'}):(nowaGra(g.bot!=null),podloga(true)));on('#m',dom);
}

/* ---------- jak grać ---------- */
function jak(){
  ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>Jak grać</h2></div><div class="scroll">
  <ol><li>Każde pole na podłodze to jedna kategoria. Na start dzielicie je po równo.</li>
  <li>W swojej turze atakujesz pole przeciwnika, które sąsiaduje z Twoim. Gracie w kategorii z atakowanego pola.</li>
  <li>Każdy ma swój zegar. Mówisz na głos, co widzisz. Dobra odpowiedź zatrzymuje Twój czas i uruchamia czas przeciwnika.</li>
  <li>Poprawność zatwierdza przeciwnik przyciskiem „Dobrze”. Zła odpowiedź nic nie kosztuje, próbuj dalej.</li>
  <li>Nie wiesz? „Pas” pokazuje odpowiedź, zabiera 3 sekundy i daje kolejne zadanie.</li>
  <li>Komu skończy się czas, ten przegrywa. Wygrany atak zabiera atakowane pole, wygrana obrona zabiera pole, z którego atakowano.</li>
  <li>Wygrywa ten, kto przejmie całą podłogę albo ma najwięcej pól po ostatnim pojedynku.</li>
  <li>Pole z ⭐ daje atakującemu niespodziankę: 5 sekund, dodatkowy ruch albo drugie pole. Trzy wygrane z rzędu to 5 sekund więcej w następnym pojedynku.</li>
  <li>Na dwóch telefonach każdy ma swój ekran: zgadujący widzi zdjęcie, a przeciwnik odpowiedź.</li></ol>
  <button class="link" id="z" style="text-align:left">Autorzy zdjęć i licencje</button></div></div>`,start);
  on('#b',start);on('#z',()=>{ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>Autorzy zdjęć</h2></div><div class="scroll" style="gap:0"><p class="cred">Zdjęcia: Wikimedia Commons, zmniejszone. Flagi: flag-icons (MIT). Mapy: Natural Earth. Kroje: Barlow (OFL).<br><br>${window.AUTORZY.map(a=>`${esc(a[3]||a[0])}: ${esc(a[1]||'autor nieznany')}, ${esc(a[2]||'bez informacji')}`).join('<br>')}</p></div></div>`,jak);on('#b',jak)});
}

/* ---------- własne talie (IndexedDB) ---------- */
const db=new Promise((ok,zle)=>{const r=indexedDB.open('podloga',1);r.onupgradeneeded=()=>r.result.createObjectStore('talie',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>zle(r.error)});
const tx=async(m,f)=>{const d=await db;return new Promise((ok,zle)=>{const q=f(d.transaction('talie',m).objectStore('talie'));q.onsuccess=()=>ok(q.result);q.onerror=()=>zle(q.error)})};
async function wczytaj(){try{const r=await tx('readonly',s=>s.getAll());
  wlasne.forEach(c=>c.t.forEach(x=>x.i&&URL.revokeObjectURL(x.i)));
  wlasne=r.map(t=>({id:t.id,n:t.n||'Bez nazwy',e:t.e||'❤️',q:t.q||'Co to?',k:'foto',t:t.poz.filter(p=>p.a?.trim()&&(p.b||p.x?.trim())).map(p=>({a:p.a,wl:1,...(p.b?{i:URL.createObjectURL(p.b)}:{x:p.x})}))}))}catch(e){console.warn(e)}}
async function talie(){
  await wczytaj();
  ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>Moje talie</h2></div><div class="scroll" style="gap:10px">
  <p class="dim">Zrób kategorię z własnych zdjęć albo pytań, na przykład „Nasze wakacje” lub „Znajomi”. Zdjęcia zostają w telefonie.</p>
  ${wlasne.map(t=>`<button class="row" data-t="${esc(t.id)}"><span class="th">${esc(t.e)}</span><span class="grow"><b>${esc(t.n)}</b><span class="dim" style="font-size:14px">${t.t.length<MIN?`${t.t.length} z ${MIN} potrzebnych do gry`:`${t.t.length} haseł, gotowa`}</span></span></button>`).join('')}
  </div><div class="two"><button class="btn main" id="n">Nowa talia</button><button class="btn" id="wcz">Wczytaj z pliku</button></div><input type="file" id="tpl" accept="application/json" hidden></div>`,start);
  on('#wcz',()=>$('#tpl').click());$('#tpl').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const n=await wczytajTalie(f);await talie();komunikat(`Dodano talię „${n}”.`)}catch(x){komunikat('To nie jest plik talii z tej gry albo jest uszkodzony.')}};
  on('#b',start);on('#n',()=>edytor({id:'w'+Date.now(),n:'',e:'❤️',q:'Co to?',poz:[]}));
  on('[data-t]',async b=>edytor(await tx('readonly',s=>s.get(b.dataset.t))));
}
async function zmniejsz(f){const b=await createImageBitmap(f,{imageOrientation:'from-image'}),s=Math.min(1,1000/Math.max(b.width,b.height)),c=document.createElement('canvas');
  c.width=Math.round(b.width*s);c.height=Math.round(b.height*s);c.getContext('2d').drawImage(b,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.82))}
function edytor(t){
  let zap;const zapisz=()=>{clearTimeout(zap);zap=null;return tx('readwrite',s=>s.put(t)).catch(()=>alert('Nie udało się zapisać talii. Sprawdź wolne miejsce w telefonie.'))};
  const pozniej=()=>{clearTimeout(zap);zap=setTimeout(zapisz,300)};
  const wyjdz=async()=>{if(t.n||t.poz.length)await zapisz();talie()};
  const url=[];
  const r=()=>{const st=$('.scroll')?.scrollTop||0;url.splice(0).forEach(u=>URL.revokeObjectURL(u));
  ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>Talia</h2><button class="ico" id="wy" aria-label="Wyślij talię">📤</button><button class="ico" id="us" aria-label="Usuń talię">🗑</button></div>
  <div class="scroll" style="gap:10px"><div style="display:flex;gap:9px"><input type="text" id="e" maxlength="4" value="${esc(t.e)}" aria-label="Ikona" style="width:62px;flex:none;text-align:center"><input type="text" id="na" maxlength="24" placeholder="Nazwa talii" value="${esc(t.n)}"></div>
  <input type="text" id="q" maxlength="40" placeholder="Pytanie, np. Kto to?" value="${esc(t.q)}">
  ${t.poz.map((p,i)=>{let u='';if(p.b){u=URL.createObjectURL(p.b);url.push(u)}return `<div class="row">${p.b?`<img src="${u}" alt="">`:''}<div class="grow">${p.b?'':`<input type="text" data-x="${i}" placeholder="Podpowiedź" value="${esc(p.x||'')}">`}<input type="text" data-a="${i}" placeholder="Odpowiedź" value="${esc(p.a||'')}"></div><button class="x" data-d="${i}" aria-label="Usuń hasło">✕</button></div>`}).join('')}
  <p class="note ctr">Potrzeba co najmniej ${MIN} haseł, najlepiej 20 i więcej.</p></div>
  <div class="two"><button class="btn main" id="f">Dodaj zdjęcia</button><button class="btn" id="p">Dodaj pytanie</button></div><input type="file" id="plik" accept="image/*" multiple hidden></div>`,wyjdz);
  $('.scroll').scrollTop=st;on('#b',wyjdz);
  const pole=(s,f)=>app.querySelectorAll(s).forEach(i=>i.addEventListener('input',()=>{f(i);pozniej()}));
  pole('#e',i=>t.e=i.value);pole('#na',i=>t.n=i.value);pole('#q',i=>t.q=i.value);
  pole('[data-a]',i=>t.poz[+i.dataset.a].a=i.value);pole('[data-x]',i=>t.poz[+i.dataset.x].x=i.value);
  on('[data-d]',b=>{t.poz.splice(+b.dataset.d,1);zapisz();r()});
  on('#p',()=>{t.poz.push({x:'',a:''});r();$('.scroll').scrollTop=1e9;$(`[data-x="${t.poz.length-1}"]`).focus()});
  on('#f',()=>$('#plik').click());
  $('#plik').onchange=async e=>{const fs=[...e.target.files];$('#f').disabled=true;$('#f').textContent='Dodaję…';let zle=0;
    for(const f of fs)try{t.poz.push({b:await zmniejsz(f),a:''})}catch{zle++}
    await zapisz();r();$('.scroll').scrollTop=1e9;if(zle)alert(`Nie udało się wczytać zdjęć: ${zle}`)};
  on('#wy',async()=>{if(!t.poz.length)return komunikat('Najpierw dodaj hasła.');await zapisz();try{await wyslijTalie(t)}catch(e){komunikat('Nie udało się przygotować pliku.')}});
  on('#us',()=>{const v=arkusz('<h2>Usunąć tę talię?</h2><p>Nie da się tego cofnąć.</p><button class="btn main" id="t">Usuń</button><button class="btn" id="n">Zostaw</button>');
    on('#t',async()=>{clearTimeout(zap);await tx('readwrite',s=>s.delete(t.id));if(G?.pola.some(p=>p.k===t.id)){G.pola.forEach(p=>{if(p.k===t.id)p.k=window.DANE[rnd(window.DANE.length)].id});zapG()}talie()},v);on('#n',v.zamknij,v)})};
  r();
}
const komunikat=t=>{const v=arkusz(`<p style="font-size:18px">${esc(t)}</p><button class="btn main" id="ok">OK</button>`);on('#ok',v.zamknij,v)};
