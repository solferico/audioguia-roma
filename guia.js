'use strict';
const $=i=>document.getElementById(i),au=$('audio');
let D,R,S=[],map,yo,circulo,pins={},pos=null,cur=null,parte='p',started=false,userPaused=false,cuenta=null,finUlt=0,vigila=null,lock=null,sintetica=false,rumbo=null,geoErr='';
const CL='roma-oidas-v1';
let oidas=new Set(),saltadas=new Map();
try{oidas=new Set(JSON.parse(localStorage.getItem(CL)||'[]'))}catch{}
const guarda=()=>{try{localStorage.setItem(CL,JSON.stringify([...oidas]))}catch{}};
const dist=(a,b)=>{const k=Math.PI/180,x=(b.lon-a.lon)*k*Math.cos((a.lat+b.lat)/2*k),y=(b.lat-a.lat)*k;return Math.hypot(x,y)*6371000};
const angulo=(a,b)=>(Math.atan2((b.lon-a.lon)*Math.cos(a.lat*Math.PI/180),b.lat-a.lat)*180/Math.PI+360)%360;
const metros=d=>d<1000?`${Math.round(d/5)*5} m`:`${(d/1000).toFixed(1).replace('.',',')} km`;
const cardinal=g=>['norte','noreste','este','sureste','sur','suroeste','oeste','noroeste'][Math.round(g/45)%8];
const flecha=g=>'↑↗→↘↓↙←↖'[Math.round(g/45)%8];
const hacia=(s)=>{const g=angulo(pos,s);return rumbo==null?`hacia el ${cardinal(g)}`:flecha((g-rumbo+360)%360)};
const sonando=()=>sintetica||(!au.paused&&!au.ended);

/* ---- reproducción ---- */
const TX={p:s=>s.p,m:s=>s.m,q:s=>`${s.q} ${s.o.join(', ')}.`,a:s=>s.a};
function pon(clave,texto,titulo){
  callaVoz();userPaused=false;
  const f=D.audio[clave];au.src='audio/'+f[0];au.playbackRate=vel;au.defaultPlaybackRate=vel;
  au.play().catch(e=>{if(e.name==='NotAllowedError'){userPaused=true;aviso('Toca el botón de reproducir para continuar.',[['Reproducir',()=>{ocultaAviso();au.play()}]])}});
  au.onerror=()=>habla(texto);
  if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:titulo,artist:'Audioguía de Roma',artwork:[{src:'icono.png',sizes:'512x512',type:'image/png'}]});
}
/* Si falla la red, lo lee la voz de España del propio iPhone */
function habla(t){
  if(!('speechSynthesis' in window))return aviso('No se pudo cargar el audio. Mira la cobertura y vuelve a intentarlo.',[['Reintentar',()=>{ocultaAviso();cur?suena(cur,parte):pon(R.intro,R.texto,R.nombre)}]]);
  const v=speechSynthesis.getVoices().find(v=>/^es[-_]ES/i.test(v.lang)),fr=t.replace(/\n/g,' ').match(/[^.?!:]+[.?!:]*/g)||[t];
  sintetica=true;fr.forEach((x,i)=>{const u=new SpeechSynthesisUtterance(x);u.lang='es-ES';if(v)u.voice=v;u.rate=vel;if(i===fr.length-1)u.onend=()=>{if(sintetica){sintetica=false;acabo()}};speechSynthesis.speak(u)});pinta();
}
function callaVoz(){if(sintetica){sintetica=false;speechSynthesis.cancel()}}
function suena(s,p='p'){
  paraCuenta();ocultaAviso();cur=s;parte=p;
  if(p==='p'){$('quiz').hidden=true;$('hoja').scrollTop=0;ver('ahora')}
  pon(`${s.id}-${p}`,TX[p](s),p==='m'?`${s.t}: más`:s.t);
  pinta();
}
function acabo(){
  finUlt=Date.now();
  if(cur&&parte==='p'){oidas.add(cur.id);guarda()}
  pinta();setTimeout(tic,1200);
}
au.addEventListener('ended',acabo);
['play','pause','playing'].forEach(e=>au.addEventListener(e,pinta));
// Pausa desde los cascos, una llamada o Siri: cuenta como pausa del usuario
au.addEventListener('pause',()=>{if(!au.ended)userPaused=true});au.addEventListener('play',()=>{userPaused=false});
au.addEventListener('timeupdate',()=>{if(au.duration&&!arrastra)$('barra').value=au.currentTime/au.duration*100});
let arrastra=false,vel=1;
$('barra').oninput=()=>arrastra=true;$('barra').onchange=e=>{if(au.duration)au.currentTime=e.target.value/100*au.duration;arrastra=false};
const salta=n=>{if(au.duration)au.currentTime=Math.max(0,Math.min(au.duration-.2,au.currentTime+n))};
function pausa(){userPaused=true;paraCuenta();ocultaAviso();if(sintetica)callaVoz();au.pause();pinta()}
function sigue(){
  if(cuenta)return cuenta.ya();
  if(!cur&&au.ended){const c=proxima();return c&&suena(c.s)}
  if(cur&&au.ended)return suena(cur,parte);
  userPaused=false;au.play().catch(()=>{});pinta();
}
const alterna=()=>sonando()?pausa():sigue();
function siguiente(){const c=proxima();if(c)suena(c.s);else aviso('¡Ya las habéis oído todas!',[['Vale',ocultaAviso]])}
$('play').onclick=alterna;$('atras').onclick=()=>salta(-15);$('adelante').onclick=()=>salta(15);$('sig').onclick=siguiente;
$('vel').onclick=()=>{vel={1:1.15,1.15:1.3,1.3:.85,.85:1}[vel];au.defaultPlaybackRate=au.playbackRate=vel;$('vel').textContent=String(vel).replace('.',',')+'×'};
$('mas').onclick=()=>cur&&suena(cur,'m');
$('reto').onclick=()=>{if(!cur)return;const s=cur;suena(s,'q');const q=$('quiz');q.hidden=false;q.replaceChildren(Object.assign(document.createElement('b'),{textContent:s.q}));
  const r=document.createElement('p');s.o.forEach((o,i)=>{const b=document.createElement('button');b.textContent=o;b.onclick=()=>{[...q.querySelectorAll('button')].forEach((x,j)=>{x.disabled=true;if(j===s.c)x.className='ok'});if(i!==s.c)b.className='mal';r.textContent=(i===s.c?'¡Correcto! ':'¡Casi! ')+s.a;suena(s,'a')};q.append(b)});q.append(r);q.scrollIntoView({block:'nearest'})};
if('mediaSession' in navigator)for(const [a,f] of [['play',sigue],['pause',pausa],['seekbackward',()=>salta(-15)],['seekforward',()=>salta(15)],['nexttrack',siguiente]])try{navigator.mediaSession.setActionHandler(a,f)}catch{}

/* ---- la guía decide ---- */
const listo=s=>!s.tras||oidas.has(s.tras);
function proxima(){
  const l=S.filter(s=>!oidas.has(s.id)&&listo(s)&&s!==cur);if(!l.length)return null;
  if(!pos)return{s:l[0],d:null};
  return l.map(s=>({s,d:dist(pos,s)})).sort((a,b)=>Math.max(0,a.d-a.s.r)-Math.max(0,b.d-b.s.r)||a.d/a.s.r-b.d/b.s.r)[0];
}
const libre=s=>!oidas.has(s.id)&&!((saltadas.get(s.id)||0)>Date.now());
function aqui(){
  const sala=cur&&oidas.has(cur.id)&&S.find(s=>s.manual&&s.tras===cur.id&&libre(s));
  if(sala&&(!pos||pos.acc>70||dist(pos,sala)<150))return sala;
  if(!pos||pos.acc>70||Date.now()-pos.t>60000)return null;
  const m=Math.min(pos.acc,25)*.4;
  return S.filter(s=>!oidas.has(s.id)&&listo(s)&&s!==cur&&libre(s))
    .map(s=>({s,k:dist(pos,s)/(s.r+m)})).filter(x=>x.k<=1).sort((a,b)=>a.k-b.k)[0]?.s||null;
}
let ofrecida=null;
function tic(){
  if(!started)return;pinta();
  const s=aqui();
  if(cuenta){if(!s||s!==cuenta.s){const q=cuenta.s;if(!pos||dist(pos,q)>q.r*1.5+25){paraCuenta();ocultaAviso()}}return}
  if(!s){if(ofrecida){ofrecida=null;ocultaAviso()}return}
  const ocupado=sonando(),enReto=!$('quiz').hidden&&!$('quiz').querySelector('.ok');
  if(ocupado||userPaused||enReto||s.manual||!$('auto').checked){
    if(ofrecida!==s.id&&!(ocupado&&!cur)){ofrecida=s.id;aviso(s.manual?`Cuando lleguéis: ${s.t}`:`Estás en: ${s.t}`,[[ocupado?'Cambiar a esta':'Escuchar',()=>suena(s)],['Ahora no',()=>descarta(s)]])}
    return;
  }
  arranca(s,Date.now()-finUlt<15000?15:5);
}
function descarta(s){saltadas.set(s.id,Date.now()+10*60000);ofrecida=null;paraCuenta();ocultaAviso();pinta()}
function arranca(s,n){
  ofrecida=null;const t0=Date.now();
  cuenta={s,ya:()=>suena(s)};
  const paso=()=>{const q=n-Math.floor((Date.now()-t0)/1000);if(q<=0)return suena(s);if($('aviso-t'))$('aviso-t').textContent=`${s.t}, en ${q} s`};
  aviso('',[['Ahora',()=>suena(s)],['No, gracias',()=>descarta(s)]]);paso();cuenta.i=setInterval(paso,500);
}
function paraCuenta(){if(cuenta){clearInterval(cuenta.i);cuenta=null}ofrecida=null}
function aviso(t,bs){const a=$('aviso');a.replaceChildren();const b=document.createElement('b');b.id='aviso-t';b.textContent=t;a.append(b);for(const [x,f] of bs){const e=document.createElement('button');e.textContent=x;e.onclick=f;a.append(e)}a.hidden=false}
function ocultaAviso(){$('aviso').hidden=true}
$('auto').onchange=()=>{if($('auto').checked)userPaused=false;else{paraCuenta();ocultaAviso()}tic()};

/* ---- pantalla ---- */
function ver(q){for(const x of['ahora','lista']){$(x).hidden=x!==q;$('tab-'+x).setAttribute('aria-pressed',x===q)}if(q==='lista')pintaLista()}
$('tab-ahora').onclick=()=>ver('ahora');$('tab-lista').onclick=()=>ver('lista');
function pinta(){
  $('play').className=sonando()?'on':'';$('play').setAttribute('aria-label',sonando()?'Pausar':'Reproducir');
  const c=proxima();let d='';
  if(geoErr&&!pos)d=geoErr;else if(!pos)d='Buscando tu posición…';
  else if(!c)d='Habéis completado la ruta.';
  else if(c.d>3000)d=`Estás a ${metros(c.d)} de ${c.s.t}. Puedes tocar cualquier parada.`;
  else d=c.d<=c.s.r?`Siguiente, aquí mismo: ${c.s.t}`:`Siguiente: ${c.s.t}, a ${metros(c.d)} ${hacia(c.s)}`;
  if(pos&&pos.acc>70)d+=' (GPS poco preciso)';
  $('donde').textContent=d;
  $('titulo').textContent=cur?cur.t:R.nombre;$('extra').hidden=!cur;
  const t=cur?(parte==='m'?cur.m:cur.p):R.texto;if($('texto').textContent!==t)$('texto').textContent=t;
  for(const s of S){const e=pins[s.id]?.getElement();if(e){e.classList.toggle('oida',oidas.has(s.id));e.classList.toggle('act',s===cur)}}
  if(!$('lista').hidden)pintaLista();
}
let ultLista='';
function pintaLista(){
  const k=S.map(s=>oidas.has(s.id)+(pos?metros(dist(pos,s)):'')).join();if(k===ultLista)return;ultLista=k;
  const L=$('lista');L.replaceChildren();let z='';
  for(const s of S){if(s.zona!==z){z=s.zona;L.append(Object.assign(document.createElement('h2'),{textContent:z}))}
    const b=document.createElement('button');b.className=oidas.has(s.id)?'oida':'';
    b.append(Object.assign(document.createElement('span'),{textContent:s.t}),Object.assign(document.createElement('span'),{textContent:oidas.has(s.id)?'Oída':pos?metros(dist(pos,s)):''}));
    b.onclick=()=>suena(s);L.append(b)}
  const otra=document.createElement('button');otra.textContent='Cambiar de ruta';otra.onclick=()=>location.reload();L.append(otra);
  const r=document.createElement('button');r.textContent='Volver a empezar esta ruta (marcar todo como no oído)';r.onclick=()=>{S.forEach(s=>oidas.delete(s.id));saltadas.clear();guarda();pinta()};L.append(r);
}

/* ---- posición ---- */
let seguir=true;
function gps(){
  if(!navigator.geolocation){geoErr='Este navegador no da la ubicación. Toca las paradas a mano.';return}
  if(vigila!=null)navigator.geolocation.clearWatch(vigila);
  vigila=navigator.geolocation.watchPosition(p=>{
    geoErr='';const c=p.coords;pos={lat:c.latitude,lon:c.longitude,acc:c.accuracy,t:Date.now()};
    const ll=[pos.lat,pos.lon];
    if(!yo){yo=L.marker(ll,{icon:L.divIcon({className:'yo',iconSize:[22,22]}),zIndexOffset:1000,interactive:false}).addTo(map);circulo=L.circle(ll,{radius:c.accuracy,weight:0,fillOpacity:.12,interactive:false}).addTo(map)}
    yo.setLatLng(ll);circulo.setLatLng(ll).setRadius(c.accuracy);
    if(seguir&&S.some(s=>dist(pos,s)<1500))map.setView(ll,Math.max(map.getZoom(),17));
    tic();
  },e=>{geoErr=e.code===1?'Sin permiso de ubicación. Actívalo en Ajustes > Privacidad > Localización > Safari, o toca las paradas a mano.':'No encuentro el GPS. Sal a cielo abierto o toca las paradas a mano.';pinta()},{enableHighAccuracy:true,maximumAge:2000,timeout:20000});
}
$('centrar').onclick=()=>{seguir=true;if(pos)map.setView([pos.lat,pos.lon],18);else gps()};
async function despierta(){try{if('wakeLock' in navigator&&document.visibilityState==='visible')lock=await navigator.wakeLock.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(started&&document.visibilityState==='visible'){despierta();gps();tic()}});
function brujula(){
  const on=e=>{const h=e.webkitCompassHeading;if(h!=null&&h>=0)rumbo=h};
  try{const O=window.DeviceOrientationEvent;if(O?.requestPermission)O.requestPermission().then(r=>r==='granted'&&addEventListener('deviceorientation',on)).catch(()=>{});}catch{}
}
function empieza(ruta){
  R=ruta;S=R.paradas;started=true;$('inicio').hidden=true;
  pon(R.intro,R.texto,R.nombre); // dentro del toque: desbloquea el audio en iOS
  map.invalidateSize();
  const ps=S.filter(s=>!s.tras||!S.find(x=>x.id===s.tras&&dist(x,s)<5));
  for(const s of ps)pins[s.id]=L.marker([s.lat,s.lon],{title:s.t,icon:L.divIcon({className:'pin',iconSize:[24,24]})}).addTo(map).on('click',()=>aviso(s.t,[['Escuchar',()=>suena(s)],['Cerrar',ocultaAviso]]));
  map.fitBounds(ps.map(s=>[s.lat,s.lon]),{padding:[24,24]});
  brujula();gps();despierta();setInterval(tic,2000);pinta();
}
fetch('rutas.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{
  D=d;
  map=L.map('mapa',{zoomControl:false}).setView([41.9,12.485],14);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  map.on('dragstart',()=>seguir=false);
  $('rutas').replaceChildren(...d.rutas.map(r=>{const b=document.createElement('button');b.id='ruta-'+r.id;b.className='ruta';b.textContent=r.nombre;b.onclick=()=>empieza(r);return b}));
}).catch(()=>{const b=document.createElement('button');b.className='ruta';b.textContent='Sin conexión: toca para recargar';b.onclick=()=>location.reload();$('rutas').replaceChildren(b)});
