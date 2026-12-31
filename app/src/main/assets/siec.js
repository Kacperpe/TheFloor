/* Gra na dwóch telefonach. Gospodarz liczy całą grę, gość dostaje gotowy stan i odsyła stuknięcia. */
'use strict';
const S=window.Siec, WERSJA=window.Telefon?window.Telefon.wersja():'test';
const nazwaMoja=()=>(U.ja||U.imiona[0]||'').trim()||'Gracz';
let naSieci=null;
window.naSiec=(typ,dane)=>naSieci?.(typ,dane);

function ekranSieci(){
  N?.koniec();S?.zamknij();naSieci=null;
  ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>Dwa telefony</h2></div><div class="scroll">
  <p>Oba telefony muszą być w tej samej sieci Wi-Fi. Bez Wi-Fi włącz hotspot na jednym telefonie i połącz z nim drugi. Internet nie jest potrzebny.</p>
  <section><h3>Twoje imię</h3><input type="text" id="ja" maxlength="12" placeholder="Gracz" value="${esc(U.ja||U.imiona[0]||'')}"></section>
  <div class="stack"><button class="btn main" id="z">Załóż grę</button><button class="btn" id="d">Dołącz do gry</button></div>
  <p class="note">Jedna osoba zakłada grę i ją ustawia, druga dołącza. Na obu telefonach musi być ta sama wersja aplikacji.</p></div></div>`,start);
  on('#b',start);$('#ja').addEventListener('input',e=>{U.ja=e.target.value;zapU()});
  if(!S){app.querySelectorAll('.stack .btn').forEach(b=>b.disabled=true);return}
  on('#z',zalozSiec);on('#d',dolaczSiec);
}
const ekranCzekania=(tyt,html)=>{ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>${tyt}</h2></div><div class="scroll" style="gap:14px">${html}</div></div>`,ekranSieci);on('#b',ekranSieci)};
function zalozSiec(){
  ekranCzekania('Czekam na drugi telefon','<p>Na drugim telefonie wybierz „Gra na dwóch telefonach”, a potem „Dołącz do gry”.</p><p class="dim" id="adr"></p>');
  naSieci=(typ,d)=>{if(typ==='czekam')$('#adr').textContent=d?`Adres tego telefonu: ${d}`:'Ten telefon nie jest w żadnej sieci. Włącz Wi-Fi albo hotspot i załóż grę jeszcze raz.';
    else if(typ==='polaczono')polaczono(false);else if(typ==='blad'){ekranSieci();komunikat(d)}};
  S.zaloz(nazwaMoja());
}
function dolaczSiec(){
  ekranCzekania('Szukam gry','<div id="gry" class="stack"><p class="dim">Szukam w sieci. To potrwa kilka sekund.</p></div><details><summary>Nie widać gry? Wpisz adres</summary><div class="srodek"><input type="text" id="ip" inputmode="decimal" placeholder="np. 192.168.1.20"><button class="btn main" id="pol">Połącz</button></div></details>');
  const zn=new Map(),lacz=ip=>{const g=$('#gry');if(g)g.innerHTML='<p class="dim">Łączę…</p>';S.dolacz(ip)};
  on('#pol',()=>{const ip=$('#ip').value.trim();if(ip)lacz(ip)});
  naSieci=(typ,d)=>{if(typ==='znaleziono'){const i=d.indexOf('|'),ip=d.slice(0,i);if(zn.has(ip))return;zn.set(ip,d.slice(i+1));
      $('#gry').innerHTML=[...zn].map(([a,n])=>`<button class="btn main" data-ip="${esc(a)}">Dołącz: ${esc(n)}</button>`).join('');on('[data-ip]',b=>lacz(b.dataset.ip))}
    else if(typ==='polaczono')polaczono(true);else if(typ==='blad'){ekranSieci();komunikat(d)}};
  S.szukaj();
}

function polaczono(gosc){
  N={gosc,ja:gosc?1:0,im:null,kat:{},obr:new Map(),
    wyslij(m){S.wyslij(JSON.stringify(m))},
    opisy(ids){const o={};for(const id of ids){const k=wlasne.find(c=>c.id===id);if(k)o[id]={id,n:k.n,e:k.e,q:k.q,k:k.k}}return o},
    maks:(k,q)=>wlasne.includes(k)?40:q.length,
    async obrazy(q){for(const x of q)if(x.wl&&x.i&&!this.obr.has(x.i)){const d=await naDane(await (await fetch(x.i)).blob());this.obr.set(x.i,d);this.wyslij({t:'obraz',i:x.i,d})}},
    koniec(){N=null;naSieci=null;D=null;S.zamknij();if(gosc)G=load('gra',null)}};
  naSieci=(typ,d)=>{
    if(typ==='rozlaczono'||typ==='blad'){const byla=!gosc&&G&&G.bot==null;N?.koniec();start();return komunikat(byla?'Połączenie zerwane. Gra jest zapisana, możecie dokończyć ją na tym telefonie albo połączyć się znowu.':'Połączenie z drugim telefonem zerwane.')}
    if(typ!=='msg')return;let m;try{m=JSON.parse(d)}catch{return}
    if(m.t==='hej')return hej(m);if(!N?.im)return;(gosc?odGospodarza:odGoscia)(m)};
  N.wyslij({t:'hej',im:nazwaMoja(),v:WERSJA});
}
function hej(m){
  if(String(m.v)!==WERSJA){const w=String(m.v);N.wyslij({t:'hej',im:nazwaMoja(),v:WERSJA});const n=N;return setTimeout(()=>{if(N===n)N.koniec();start();komunikat(`Na telefonach są różne wersje gry (tu ${WERSJA}, na drugim ${w}). Zainstalujcie tę samą na obu.`)},400)}
  let on=String(m.im).slice(0,12),ja=nazwaMoja();if(on===ja)on+=' 2';if(N.im)return;
  N.im=N.gosc?[String(m.im).slice(0,12),ja===m.im?ja+' 2':ja]:[ja,on];poczekalnia();
}
function pytajRozlacz(){if($('.veil'))return;const v=arkusz('<h2>Rozłączyć telefony?</h2><button class="btn main" id="n">Gramy dalej</button><button class="btn" id="t">Rozłącz</button>');
  on('#n',v.zamknij,v);on('#t',()=>{N?.koniec();start()},v)}
function poczekalnia(){
  D=null;const on2=N.im[1-N.ja];
  if(N.gosc){ekran(`<div class="scr"><div class="top"><h2>Połączono</h2></div><h1 style="font-size:54px;margin-top:10vh">${esc(on2)} ustawia grę</h1><p class="dim">Zostaw ten ekran włączony. Gra pojawi się sama.</p></div>`,pytajRozlacz);return}
  N.wyslij({t:'czekaj'});const zap=G?.im.length===2&&G.bot==null;
  ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Rozłącz">←</button><h2>Połączono</h2></div><h1 style="font-size:54px;margin-top:8vh">Grasz z: ${esc(on2)}</h1><p class="dim">Ty ustawiasz grę na obu telefonach.</p>
  <div class="stack" style="margin-top:auto">${zap?'<button class="btn main" id="w">Dokończ zapisaną grę</button>':''}<button class="btn ${zap?'':'main'}" id="n">Nowa gra</button><button class="btn" id="s">Szybka gra, jedna kategoria</button></div></div>`,pytajRozlacz);
  on('#b',pytajRozlacz);on('#w',()=>{G.im=N.im;zapG();sprawdz()});on('#n',()=>ustaw(false));on('#s',()=>ustaw(true));
}

/* ---------- gospodarz: stuknięcia gościa ---------- */
function odGoscia(m){
  const jego=1;
  if(m.t==='atak'){const i=+m.pole;if(D||!G||G.tura!==jego||!$('.board.pick')||!G.pola[i]||!cel(i))return;pojedynek(atak(i))}
  else if(m.t==='dobrze'){if(D&&m.nr===D.nr&&D.o.p[D.akt]!==jego)dobrze()}
  else if(m.t==='pas'){if(D&&m.nr===D.nr&&D.o.p[D.akt]===jego)pasuj()}
  else if(m.t==='pauza')pauza();
  else if(m.t==='popauzie')poPauzie(m.a);
  else if(m.t==='dalej')wynikDalej(m.a);
  else if(m.t==='jeszcze'){if($('.scr.win')){nowaGra();podloga(true)}}
}
/* ---------- gość: ekrany od gospodarza ---------- */
function odGospodarza(m){
  if(m.t==='obraz'){if(/^data:image\/(jpeg|png|webp);base64,/.test(m.d))N.obr.set(m.i,m.d)}
  else if(m.t==='czekaj')poczekalnia();
  else if(m.t==='podloga'){D=null;G=m.G;Object.assign(N.kat,m.kat);podloga(m.losuj,m.flip)}
  else if(m.t==='start'){
    D={o:m.o,k:m.k,q:[{a:'',x:''}],i:0,nr:-1,czas:m.czas,akt:0,f:'odl',ok:[0,0],pasek:null};ekranDuel();const t=tok;D.ost=performance.now();odliczaj(t);petla(t)}
  else if(m.t==='stan'){
    if(!D)return;const nowy=m.nr!==D.nr;D.czas=m.czas;D.akt=m.akt;D.f=m.f;D.ok=m.ok;D.ost=performance.now();
    if(nowy){D.q=m.q;D.i=0;rysuj();D.nr=m.nr}
    if(m.f!=='odl')$('.odl')?.remove();
    if(m.pasek&&!$('.pic .odp')){pasek(...m.pasek);m.f==='pas'?dz.pas():m.f==='koniec'?dz.koniec():dz.ok()}
    if(m.f==='pauza')pokazPauze(m.cof);else $('.veil.pz')?.remove();
    zegary()}
  else if(m.t==='wynik'){D=null;pokazWynik(m.w)}
  else if(m.t==='remis'){D=null;ekranRemisu()}
  else if(m.t==='wygrana'){D=null;pokazWygrana(m.g,m.w)}
}
wczytaj().finally(start);
