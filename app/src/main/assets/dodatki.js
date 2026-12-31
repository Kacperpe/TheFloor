/* Statystyki, pliki talii, sprawdzanie nowej wersji */
'use strict';
const T=window.Telefon; // most do Androida, brak w przeglądarce

/* ---------- statystyki ---------- */
const staty=()=>load('staty',{});
function gracz(s,im){return s[im]=s[im]||{gry:0,wgry:0,poj:0,wpoj:0,ok:0,pas:0,ms:0,kat:{}}}
function zapiszPojedynek(r){
  if(!r)return;const s=staty();
  for(const g of r.g){const x=gracz(s,String(g.im)),k=x.kat[r.k]=x.kat[r.k]||{n:r.n,p:0,w:0,ok:0};
    x.poj++;k.p++;if(g.w){x.wpoj++;k.w++}x.ok+=+g.ok||0;k.ok+=+g.ok||0;x.pas+=+g.pas||0;x.ms+=+g.ms||0}
  save('staty',s);
}
function zapiszGre(im,w){const s=staty();im.forEach((n,i)=>{const x=gracz(s,String(n));x.gry++;if(i===w)x.wgry++});save('staty',s)}
const proc=(a,b)=>b?Math.round(a/b*100)+'%':'–';
function statystyki(){
  const s=staty(),l=Object.entries(s).sort((a,b)=>b[1].wpoj-a[1].wpoj);
  const kart=([im,x])=>{
    const k=Object.values(x.kat).filter(k=>k.p>=2).sort((a,b)=>b.w/b.p-a.w/a.p||b.ok/b.p-a.ok/a.p);
    const naj=k.filter(c=>c.w/c.p>=.5).slice(0,3),sl=k.filter(c=>c.w/c.p<.5).slice(-3).reverse();
    const w=(n,v)=>`<div><b>${v}</b><span>${n}</span></div>`;
    return `<section class="karta"><h3>${esc(im)}</h3><div class="licz">${w('wygrane pojedynki',`${x.wpoj} z ${x.poj}`)}${w('skuteczność',proc(x.wpoj,x.poj))}${w('wygrane gry',`${x.wgry} z ${x.gry}`)}${w('trafienia',x.ok)}${w('pasy',x.pas)}${w('średnio na odpowiedź',x.ok?(x.ms/x.ok/1000).toFixed(1).replace('.',',')+' s':'–')}</div>
    ${naj.length?`<p><span class="dim">Najmocniejsze:</span> ${naj.map(c=>`${esc(c.n)} (${proc(c.w,c.p)})`).join(', ')}</p>`:''}${sl.length?`<p><span class="dim">Do poćwiczenia:</span> ${sl.map(c=>`${esc(c.n)} (${proc(c.w,c.p)})`).join(', ')}</p>`:''}
    ${k.length?'':'<p class="dim">Mocne strony pokażą się, gdy zagrasz w jakiejś kategorii dwa razy.</p>'}</section>`};
  ekran(`<div class="scr"><div class="top"><button class="ico" id="b" aria-label="Wstecz">←</button><h2>Statystyki</h2>${l.length?'<button class="ico" id="us" aria-label="Wyczyść statystyki">🗑</button>':''}</div>
  <div class="scroll" style="gap:14px">${l.length?l.map(kart).join('')+'<p class="note">Liczą się według imion, więc wpisujcie je zawsze tak samo.</p>':'<p class="dim">Pojawią się po pierwszym pojedynku. Wpiszcie swoje imiona przed grą, żeby było wiadomo, kto jest kto.</p>'}</div></div>`,start);
  on('#b',start);on('#us',()=>{const v=arkusz('<h2>Wyczyścić statystyki?</h2><p>Nie da się tego cofnąć.</p><button class="btn main" id="t">Wyczyść</button><button class="btn" id="n">Zostaw</button>');
    on('#t',()=>{save('staty',{});statystyki()},v);on('#n',v.zamknij,v)});
}

/* ---------- talie w pliku ---------- */
const naDane=b=>new Promise((ok,zle)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>zle(r.error);r.readAsDataURL(b)});
function zDanych(d){const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(d);if(!m)throw Error('obraz');
  const s=atob(m[2]),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Blob([u],{type:m[1]})}
async function wyslijTalie(t){
  const poz=[];for(const p of t.poz)poz.push(p.b?{a:p.a||'',b:await naDane(p.b)}:{a:p.a||'',x:p.x||''});
  const txt=JSON.stringify({podloga:1,n:t.n,e:t.e,q:t.q,poz});
  const nazwa='Talia '+((t.n||'bez nazwy').replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'bez nazwy')+'.json';
  if(T){T.plikStart();for(let i=0;i<txt.length;i+=500000)T.plikCzesc(txt.slice(i,i+500000));T.plikWyslij(nazwa);return}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download=nazwa;a.click();
}
async function wczytajTalie(f){
  if(f.size>150e6)throw Error('za duży');
  const d=JSON.parse(await f.text());if(d.podloga!==1||!Array.isArray(d.poz)||d.poz.length>2000)throw Error('format');
  const s=(v,n)=>String(v??'').slice(0,n);
  const t={id:'w'+Date.now(),n:s(d.n,24)||'Bez nazwy',e:s(d.e,8)||'❤️',q:s(d.q,40)||'Co to?',poz:d.poz.map(p=>p.b?{a:s(p.a,200),b:zDanych(p.b)}:{a:s(p.a,200),x:s(p.x,400)})};
  await tx('readwrite',o=>o.put(t));return t.n;
}

/* ---------- nowa wersja ---------- */
const REPO='https://api.github.com/repos/Kacperpe/TheFloor/releases/latest';
const numer=v=>+(String(v).match(/(\d+)\s*$/)||[0,0])[1];
async function nowaWersja(){
  if(!T)return;const moja=numer(T.wersja());let w=load('wydanie',{});
  const pokaz=()=>{const e=$('#nowsza');if(!e||!w.v||numer(w.v)<=moja)return;
    e.innerHTML=`<button class="nowsza"><b>Jest nowa wersja ${esc(w.v.replace('v',''))}</b><span>Pobierz i zainstaluj na tej, nic nie zniknie</span></button>`;e.firstChild.onclick=()=>T.otworz(w.u)};
  pokaz();
  if(Date.now()-(w.kiedy||0)<3*3600e3)return;
  try{const c=new AbortController();setTimeout(()=>c.abort(),8000);
    const d=await (await fetch(REPO,{signal:c.signal})).json(),a=(d.assets||[]).find(a=>/\.apk$/.test(a.name));
    if(!d.tag_name||!a)return;w={v:d.tag_name,u:a.browser_download_url,kiedy:Date.now()};save('wydanie',w);pokaz()}catch{}
}
