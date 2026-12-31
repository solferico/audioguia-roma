'use strict';
const $=i=>document.getElementById(i),au=$('audio');
let D,R,S=[],map,yo,circulo,pins={},pos=null,cur=null,parte='p',started=false,userPaused=false,cuenta=null,finUlt=0,vigila=null,lock=null,sintetica=false,rumbo=null,geoErr='',sisPausa=false,tPausa=0,enZona=false,nFix=0,cand=null,tPeticion=0;
const cortes=new Map();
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

/* ---- modo museo: dentro no hay GPS, se elige la obra por su foto ---- */
let museo=false,museoOfrecido=false;const enMano={};
const obras=()=>S.filter(s=>s.obra);
const siguienteObra=()=>{const o=obras(),i=o.indexOf(cur);return [...o.slice(i+1),...o.slice(0,Math.max(0,i))].find(s=>!oidas.has(s.id))||null};
function entraMuseo(){
  museo=true;museoOfrecido=true;paraCuenta();ocultaAviso();document.body.classList.add('museo');ver('obras');bajaObras();pinta();
}
function saleMuseo(){museo=false;document.body.classList.remove('museo');map.invalidateSize();ver('ahora');tic();pinta()}
// Los muros se comen la cobertura: se guardan los audios al entrar
let bajando=false;
async function bajaObras(){
  if(bajando)return;bajando=true;
  for(const k of ['p','m','q','a'])for(const s of [...obras()].sort((a,b)=>(b.sala===sala)-(a.sala===sala))){const c=`${s.id}-${k}`;if(enMano[c])continue;
    try{const x=await fetch('audio/'+D.audio[c][0]);if(x.ok)enMano[c]=URL.createObjectURL(await x.blob())}catch{}}
  bajando=false;
}
function tarjeta(s){
  const b=document.createElement('button');b.className='obra'+(oidas.has(s.id)?' oida':'')+(s===cur?' act':'');b.dataset.id=s.id;
  if(!s.sinfoto){const i=new Image();i.loading='lazy';i.src=`obras/${s.id}.jpg`;i.alt='';b.append(i)}else b.classList.add('sinfoto');
  b.append(Object.assign(document.createElement('span'),{textContent:s.t}));
  b.append(Object.assign(document.createElement('small'),{textContent:s.sala+(oidas.has(s.id)?', oída':'')}));
  b.onclick=()=>{if(!museo)entraMuseo();suena(s)};return b;
}
let ultObras='',sala='';
const salas=()=>[...new Set(obras().map(s=>s.sala))];
// Se elige la sala donde estáis y salen solo sus obras: más de cien fotos seguidas no hay quien las recorra
function eligeSala(n){sala=n;ver('obras');$('hoja').scrollTop=0}
function pintaObras(){
  const T=salas();if(!T.includes(sala))sala=T[0];
  const k=[...oidas].join()+cur?.id+sala;if(k===ultObras)return;ultObras=k;
  const L=$('obras'),el=(t,x,c)=>Object.assign(document.createElement(t),{textContent:x,className:c||''});
  L.replaceChildren(el('p','¿En qué sala estáis?'));
  let planta='',f;
  for(const n of T){const z=obras().find(s=>s.sala===n).zona;
    if(z!==planta){planta=z;f=el('div','','salas');L.append(el('h3',z),f)}
    const b=el('button',n.replace(/^Sala (?=[IVX])/,''));b.dataset.sala=n;b.setAttribute('aria-label',n);b.setAttribute('aria-pressed',n===sala);b.onclick=()=>eligeSala(n);f.append(b)}
  const O=obras().filter(s=>s.sala===sala),g=el('div','','rejilla'),h=el('h2',sala);h.append(el('small',`${O.length} obras`));
  g.append(...O.map(tarjeta));L.append(h,g);L.querySelector('.salas [aria-pressed=true]').scrollIntoView({inline:'center',block:'nearest'});
  const i=T.indexOf(sala);if(T[i+1]){const b=el('button','Pasar a '+T[i+1],'pasa');b.onclick=()=>eligeSala(T[i+1]);L.append(b)}
  const b=el('button','Salir del museo y volver al mapa','salir');b.onclick=saleMuseo;
  const c=el('a','Créditos de las fotos');c.href='creditos.html';c.target='_blank';L.append(b,c);
}

/* ---- reproducción ---- */
const TX={p:s=>s.p,m:s=>s.m,q:s=>`${s.q} ${s.o.join(', ')}.`,a:s=>s.a};
function pon(clave,texto,titulo,desde=0){
  callaVoz();userPaused=sisPausa=false;
  const f=D.audio[clave];au.src=enMano[clave]||'audio/'+f[0];au.playbackRate=vel;au.defaultPlaybackRate=vel;
  if(desde>3)au.addEventListener('loadedmetadata',()=>{au.currentTime=desde-3},{once:true});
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
  // Si se deja una historia a medias, al volver sigue por donde iba
  if(cur&&parte==='p'&&!au.ended&&!sintetica&&cur!==s&&au.currentTime>3)cortes.set(cur.id,au.currentTime);
  paraCuenta();ocultaAviso();cur=s;parte=p;if(s.obra)sala=s.sala;cand=null;enZona=!!pos&&cerca(s)<=1.1;
  if(p==='p'){$('quiz').hidden=true;$('hoja').scrollTop=0;ver('ahora')}
  const d=p==='p'&&cortes.get(s.id)||0;if(p==='p')cortes.delete(s.id);
  pon(`${s.id}-${p}`,TX[p](s),p==='m'?`${s.t}: más`:s.t,d);
  pinta();
}
function acabo(){
  finUlt=Date.now();
  if(cur&&parte==='p')oidas.add(cur.id);else if(!cur)oidas.add(R.intro);guarda();
  pinta();setTimeout(tic,1200);
}
au.addEventListener('ended',acabo);
['play','pause','playing'].forEach(e=>au.addEventListener(e,pinta));
// La cámara, una llamada o Siri paran el audio: no es una pausa del usuario y la guía sigue atenta
au.addEventListener('pause',()=>{if(!au.ended&&!userPaused)sisPausa=true});au.addEventListener('play',()=>{userPaused=sisPausa=false});
au.addEventListener('timeupdate',()=>{if(au.duration&&!arrastra)$('barra').value=au.currentTime/au.duration*100});
let arrastra=false,vel=1;
$('barra').oninput=()=>arrastra=true;$('barra').onchange=e=>{if(au.duration)au.currentTime=e.target.value/100*au.duration;arrastra=false};
const salta=n=>{if(au.duration)au.currentTime=Math.max(0,Math.min(au.duration-.2,au.currentTime+n))};
function pausa(){userPaused=true;tPausa=Date.now();paraCuenta();ocultaAviso();if(sintetica)callaVoz();au.pause();pinta()}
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
  if(museo){const s=siguienteObra();return s&&{s,d:null}}
  const l=S.filter(s=>!s.obra&&!oidas.has(s.id)&&listo(s)&&s!==cur);if(!l.length)return null;
  if(!pos)return{s:l[0],d:null};
  return l.map(s=>({s,d:dist(pos,s)})).sort((a,b)=>Math.max(0,a.d-a.s.r)-Math.max(0,b.d-b.s.r)||a.d/a.s.r-b.d/b.s.r)[0];
}
const libre=s=>!oidas.has(s.id)&&!((saltadas.get(s.id)||0)>Date.now());
const fiable=()=>pos&&pos.acc<=120&&Date.now()-pos.t<90000;
const cerca=s=>dist(pos,s)/(s.r+Math.min(pos.acc,80)*.4); // hasta 1: estás en la parada
function aqui(){
  if(fiable()){
    const x=S.filter(s=>!s.manual&&listo(s)&&s!==cur&&libre(s)).map(s=>({s,k:cerca(s)})).filter(x=>x.k<=1).sort((a,b)=>a.k-b.k)[0];
    if(x)return x.s;
  }
  // Interiores: el GPS no distingue salas ni plantas, así que solo se ofrecen
  return S.find(s=>s.manual&&!s.obra&&listo(s)&&s!==cur&&libre(s)&&(fiable()?cerca(s)<=1.5:cur&&s.tras===cur.id))||null;
}
/* ¿Hemos dejado atrás lo que suena y estamos ya en otra parada? Dos lecturas seguidas, para no saltar por un rebote del GPS */
function cambiaDeSitio(s){
  if(!fiable()||pos.acc>40||s.manual||cerca(s)>.8)return false;
  if(cur?!(enZona&&cerca(cur)>=.85):!oidas.has(R.intro))return false;
  if(!cur)return true; // la bienvenida ya oída se corta sin más
  if(cand?.s!==s){cand={s,n:nFix};return false}
  return nFix>cand.n;
}
let ofrecida=null;
function tic(){
  if(!started)return;if(museo)return pinta();refresca();pinta();
  // Al acabar la historia del palacete, se ofrece pasar al modo museo
  if(!museoOfrecido&&!sonando()&&!cuenta&&obras().length&&oidas.has('galleria')&&(cur?.id==='galleria'||fiable()&&dist(pos,S.find(s=>s.id==='galleria'))<90)){
    museoOfrecido=true;ofrecida='museo';return aviso('¿Vais a entrar? Dentro eliges cada obra por su foto.',[['Entrar en el museo',entraMuseo],['Todavía no',()=>{ofrecida=null;ocultaAviso()}]])}
  const s=aqui();
  // El ofrecimiento del museo se queda puesto, salvo que ya estéis en otra parada (los jardines están al lado)
  if(ofrecida==='museo'&&!$('aviso').hidden&&!(fiable()&&(dist(pos,S.find(s=>s.id==='galleria'))>150||s&&!s.manual&&cerca(s)<=.8)))return;
  if(cuenta){const q=cuenta.s;if(fiable()&&cerca(q)>1.2){paraCuenta();ocultaAviso()}else return}
  if(!s){
    // Entre paradas no se queda callada: ofrece la más cercana
    const c=fiable()&&started&&!sonando()&&!userPaused&&oidas.has(R.intro)&&$('quiz').hidden&&Date.now()-finUlt>15000&&
      S.filter(x=>!x.manual&&listo(x)&&x!==cur&&libre(x)&&dist(pos,x)<200).sort((a,b)=>dist(pos,a)-dist(pos,b))[0];
    if(c){if(ofrecida!==c.id)ofrece(c,'Cuéntamelo',`Cerca de aquí, a ${metros(dist(pos,c))} ${hacia(c)}: ${c.t}`);return}
    if(ofrecida){ofrecida=null;ocultaAviso()}return}
  const auto=$('auto').checked&&!s.manual;
  if(sonando()){
    if(auto&&cambiaDeSitio(s))return suena(s);
    if(cur&&ofrecida!==s.id)ofrece(s,'Cambiar a esta');
    return;
  }
  // La pausa y el reto valen para la parada donde estás, no para el resto del paseo
  const enReto=!$('quiz').hidden&&!$('quiz').querySelector('.ok')&&cur&&fiable()&&cerca(cur)<=1&&Date.now()-finUlt<60000;
  const callada=userPaused&&(Date.now()-tPausa<60000||cur&&(!fiable()||cerca(cur)<.85));
  if(!auto||callada||enReto){if(ofrecida!==s.id)ofrece(s,'Escuchar');return}
  arranca(s,userPaused?10:cur&&fiable()&&cerca(cur)<.85&&Date.now()-finUlt<15000?12:4);
}
function ofrece(s,b,txt){ofrecida=s.id;aviso(txt?txt:s.manual?`Cuando lleguéis: ${s.t}`:`Estás en: ${s.t}`,[[b,()=>suena(s)],['Ahora no',()=>descarta(s)]])}
/* Botón «¿Qué es esto?»: lo más cercano, se haya oído o no */
function queEsEsto(){
  if(!pos&&codErr===1){sinGps=false;return permiso()}
  if(!fiable()){ // sin buena posición no se queda sin respuesta: se elige a mano
    if(!pos||pos.acc>1000){ver('lista');return aviso('No tengo tu posición. Toca en la lista el sitio que tienes delante.',[['Vale',ocultaAviso]])}
    const c=S.filter(s=>!s.manual).sort((a,b)=>dist(pos,a)-dist(pos,b)).slice(0,4);
    return aviso('El GPS va flojo. ¿Cuál tienes delante?',[...c.map(s=>[s.t,()=>suena(s)]),['Cerrar',ocultaAviso]]);
  }
  const s=S.filter(s=>!s.manual).sort((a,b)=>(cerca(a)<=1?cerca(a):1+dist(pos,a))-(cerca(b)<=1?cerca(b):1+dist(pos,b)))[0];
  if(cerca(s)<=1.3)return suena(s);
  aviso(`Lo más cercano: ${s.t}, a ${metros(dist(pos,s))} ${hacia(s)}`,[['Escuchar ya',()=>suena(s)],['Cerrar',ocultaAviso]]);
}
$('esto').onclick=queEsEsto;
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
function ver(q){for(const x of['ahora','lista','obras']){$(x).hidden=x!==q;$('tab-'+x).setAttribute('aria-pressed',x===q)}if(q==='lista')pintaLista();if(q==='obras')pintaObras()}
$('tab-ahora').onclick=()=>ver('ahora');$('tab-lista').onclick=()=>ver('lista');$('tab-obras').onclick=()=>museo?ver('obras'):entraMuseo();
function pinta(){
  $('play').className=sonando()?'on':'';$('play').setAttribute('aria-label',sonando()?'Pausar':'Reproducir');
  const c=proxima();let d='';
  if(geoErr&&!pos)d=`${geoErr} (error ${codErr})`;else if(!pos)d='Buscando tu posición…';
  else if(!c)d='Habéis completado la ruta.';
  else if(c.d>3000)d=`Estás a ${metros(c.d)} de ${c.s.t}. Puedes tocar cualquier parada.`;
  else d=c.d<=c.s.r?`Siguiente, aquí mismo: ${c.s.t}`:`Siguiente: ${c.s.t}, a ${metros(c.d)} ${hacia(c.s)}`;
  if(pos&&pos.acc>500)d='El iPhone solo da tu zona aproximada. Activa «Ubicación exacta» en Ajustes > Privacidad y seguridad > Localización > Sitios web de Safari.';
  else if(pos&&!fiable())d=`GPS flojo ahora (±${Math.round(pos.acc)} m${pos.t?`, hace ${Math.round((Date.now()-pos.t)/1000)} s`:''}). Toca «¿Qué es esto?» y elige.`;
  else if(pos)d+=` (GPS ±${Math.round(pos.acc)} m)`;
  if(museo)d=`Dentro de la Galleria: ${obras().filter(s=>oidas.has(s.id)).length} de ${obras().length} obras oídas`;
  $('donde').textContent=d;
  const f=$('foto'),o=cur?.obra;f.hidden=!o||!!cur.sinfoto;if(o&&!cur.sinfoto&&f.dataset.id!==cur.id){f.dataset.id=cur.id;f.src=`obras/${cur.id}.jpg`;f.alt=cur.t}
  const n=museo&&o&&siguienteObra(),v=$('luego');v.hidden=!n;
  if(n&&v.dataset.id!==n.id){v.dataset.id=n.id;v.replaceChildren(Object.assign(document.createElement('h2'),{textContent:n.sala===cur.sala?'También en esta sala':`Siguiente: ${n.sala}`}),tarjeta(n))}
  if(!$('obras').hidden)pintaObras();
  $('titulo').textContent=cur?cur.t:R.nombre;$('extra').hidden=!cur;
  const t=cur?(parte==='m'?cur.m:cur.p):R.texto;if($('texto').textContent!==t)$('texto').textContent=t;
  for(const s of S){const e=pins[s.id]?.getElement();if(e){e.classList.toggle('oida',oidas.has(s.id));e.classList.toggle('act',s===cur)}}
  if(!$('lista').hidden)pintaLista();
}
let ultLista='';
function pintaLista(){
  const k=S.filter(s=>!s.obra).map(s=>oidas.has(s.id)+(pos?metros(dist(pos,s)):'')).join();if(k===ultLista)return;ultLista=k;
  const L=$('lista');L.replaceChildren();let z='';
  for(const s of S.filter(s=>!s.obra)){if(s.zona!==z){z=s.zona;L.append(Object.assign(document.createElement('h2'),{textContent:z}))}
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
  vigila=navigator.geolocation.watchPosition(fijo,fallo,{enableHighAccuracy:true,maximumAge:5000,timeout:60000});tVigila=Date.now();
}
function fijo(p){
  // Una lectura mala no pisa a una buena reciente
  if(pos&&Date.now()-pos.t<30000&&p.coords.accuracy>Math.max(120,pos.acc*3))return;
    geoErr='';nFix++;const c=p.coords;
  if(c.accuracy>1500)permiso('exacta');else $('permiso').hidden=true;pos={lat:c.latitude,lon:c.longitude,acc:c.accuracy,t:Date.now()};
    const ll=[pos.lat,pos.lon];
    if(!yo){yo=L.marker(ll,{icon:L.divIcon({className:'yo',iconSize:[22,22]}),zIndexOffset:1000,interactive:false}).addTo(map);circulo=L.circle(ll,{radius:c.accuracy,weight:0,fillOpacity:.12,interactive:false}).addTo(map)}
    yo.setLatLng(ll);circulo.setLatLng(ll).setRadius(c.accuracy);
    if(seguir&&S.some(s=>dist(pos,s)<1500))map.setView(ll,Math.max(map.getZoom(),17));
    tic();
}
let codErr=0;
/* Permiso: una web no puede cambiar los ajustes del iPhone, así que guía paso a paso y reintenta */
let sinGps=false;
function permiso(tipo){
  if(sinGps)return;
  $('permiso-t').textContent=tipo==='exacta'?'Falta la ubicación exacta':'Tu iPhone no me deja ver dónde estás';
  $('paso-web').hidden=tipo==='exacta';$('permiso').hidden=false;
}
$('permiso-ya').onclick=()=>{
  const b=$('permiso-ya');b.disabled=true;b.textContent='Comprobando…';
  const fin=()=>{b.disabled=false;b.textContent='Ya está, comprobar'};
  navigator.geolocation.getCurrentPosition(p=>{fin();fijo(p);if(p.coords.accuracy<=500&&started)gps()},e=>{
    fin();if(e.code!==1){$('permiso').hidden=true;return fallo(e)}
    // Safari recuerda el «no» hasta recargar
    try{sessionStorage.setItem('pide','1')}catch{}location.reload();
  },{enableHighAccuracy:true,maximumAge:0,timeout:15000});
};
$('permiso-no').onclick=()=>{sinGps=true;$('permiso').hidden=true;if(started)ver('lista')};
function fallo(e){codErr=e.code;if(e.code===1)permiso();geoErr=e.code===1?'Sin permiso de ubicación. Actívalo en Ajustes > Privacidad y seguridad > Localización > Sitios web de Safari, o toca las paradas a mano.':'No encuentro el GPS. Sal a cielo abierto o toca las paradas a mano.';if(started)pinta()}
/* Si el iPhone deja de mandar posiciones, se piden otra vez */
let tVigila=0;
function refresca(){
  const h=Date.now();
  if(!navigator.geolocation||document.visibilityState!=='visible'||geoErr.startsWith('Sin permiso')||pos&&h-pos.t<15000||h-tVigila<10000||h-tPeticion<20000)return;
  tPeticion=h;
  // La vigilancia solo se reinicia tras un buen rato: reiniciarla a menudo impide que el GPS llegue a fijar
  if(h-Math.max(tVigila,pos?.t||0)>90000)gps();
  navigator.geolocation.getCurrentPosition(fijo,()=>{},{enableHighAccuracy:false,maximumAge:15000,timeout:15000});
}
$('centrar').onclick=()=>{seguir=true;if(pos)map.setView([pos.lat,pos.lon],18);else gps()};
async function despierta(){try{if('wakeLock' in navigator&&document.visibilityState==='visible')lock=await navigator.wakeLock.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(!started&&!$('permiso').hidden&&document.visibilityState==='visible')navigator.geolocation.getCurrentPosition(fijo,()=>{});
  if(started&&document.visibilityState==='visible'){
  despierta();if(pos&&Date.now()-pos.t>20000)pos.t=0; // la posición de antes de bloquear ya no vale
  gps();if(sisPausa&&au.src)au.play().catch(()=>{});tic()}});
function brujula(){
  const on=e=>{const h=e.webkitCompassHeading;if(h!=null&&h>=0)rumbo=h};
  try{const O=window.DeviceOrientationEvent;if(O?.requestPermission)O.requestPermission().then(r=>r==='granted'&&addEventListener('deviceorientation',on)).catch(()=>{});}catch{}
}
function empieza(ruta){
  R=ruta;S=R.paradas;started=true;$('inicio').hidden=true;
  pon(R.intro,R.texto,R.nombre); // dentro del toque: desbloquea el audio en iOS
  map.invalidateSize();
  $('tab-obras').hidden=!obras().length;
  const ps=S.filter(s=>!s.obra&&(!s.tras||!S.find(x=>x.id===s.tras&&dist(x,s)<5)));
  for(const s of ps)pins[s.id]=L.marker([s.lat,s.lon],{title:s.t,icon:L.divIcon({className:'pin',iconSize:[24,24]})}).addTo(map).on('click',()=>aviso(s.t,[['Escuchar',()=>suena(s)],['Cerrar',ocultaAviso]]));
  map.fitBounds(ps.map(s=>[s.lat,s.lon]),{padding:[24,24]});
  brujula();gps();despierta();setInterval(tic,2000);pinta();
}
fetch('rutas.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{
  D=d;
  map=L.map('mapa',{zoomControl:false}).setView([41.9,12.485],14);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  map.on('dragstart',()=>seguir=false);
  $('rutas').replaceChildren(...d.rutas.map(r=>{const b=document.createElement('button');b.id='ruta-'+r.id;b.className='ruta';b.textContent=r.nombre;b.onclick=()=>empieza(r);return b}));
  let pide;try{pide=sessionStorage.getItem('pide');sessionStorage.removeItem('pide')}catch{}
  if(pide)navigator.geolocation.getCurrentPosition(fijo,fallo,{enableHighAccuracy:true,timeout:15000});
}).catch(()=>{const b=document.createElement('button');b.className='ruta';b.textContent='Sin conexión: toca para recargar';b.onclick=()=>location.reload();$('rutas').replaceChildren(b)});
