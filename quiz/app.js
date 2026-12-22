{
const COL=['#d8263f','#1f5fe0','#0b7a5f','#8b3fd1','#b84a08','#4a5568'],L='ΑΒΓΔ',CNT=[10,25,50],SEC=[10,15,20],LVL=['Εύκολη','Μέτρια','Δύσκολη'];
const REV=5,BASE='kouiz-pareas-ar/v5/',KEY='kouiz-pareas-2'+(new URLSearchParams(location.search).get('p')||''); // όχι όλο το ?...: το Messenger και το Instagram αλλάζουν το fbclid κάθε φορά
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const shuf=(a,r=Math.random)=>{a=[...a];for(let i=a.length;i>1;){const j=Math.floor(r()*i--);[a[i],a[j]]=[a[j],a[i]]}return a};
const uid=()=>Math.random().toString(36).slice(2,10);
const blank=()=>({view:'setup',mode:'own',name:'',lvl:1,sec:15,cnt:25,steal:true,sound:true,used:{},
  p:[{n:'Ομάδα 1',s:0},{n:'Ομάδα 2',s:0}],turn:0,done:{},cats:[],q:null,prev:null,room:null});
let S=blank(),fix=false,tick=0,dead=0,last=0,ac,invite='';

const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const beep=(...ns)=>{if(!S.sound)return;try{ac??=new AudioContext();ac.resume();ns.forEach(([f,at,d])=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.18,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)})}catch{}};
const YES=[[523,0,.15],[659,.12,.15],[784,.24,.35]],NO=[[220,0,.2],[165,.18,.4]];
// Εικόνες: όσες αρχίζουν με c: φορτώνουν από το Wikimedia Commons, οι άλλες είναι δικά μας αρχεία.
const picName=p=>p.split('/').pop(),COMMONS='https://commons.wikimedia.org/wiki/';
const picUrls=p=>{
  if(!p.startsWith('c:'))return[p];
  const n=picName(p),e=encodeURIComponent(n),dir=p.slice(2,p.length-n.length),B='https://upload.wikimedia.org/wikipedia/commons/';
  const t=/\.tif$/i.test(n)?`lossy-page1-500px-${e}.jpg`:/\.svg$/i.test(n)?`500px-${e}.png`:'500px-'+e;
  return[`${B}thumb/${dir}${e}/${t}`,`${COMMONS}Special:FilePath/${e}?width=500`,B+dir+e];
};
// Φορτώνει την πρώτη διεύθυνση που δουλεύει και θυμάται ποια ήταν.
const got=new Map();
const loadPic=p=>{if(!got.has(p))got.set(p,(async()=>{for(const u of picUrls(p))if(await new Promise(ok=>{const i=new Image();i.onload=()=>ok(true);i.onerror=()=>ok(false);i.src=u}))return u;got.delete(p);return''})());return got.get(p)};
const preload=async ps=>{ps=[...new Set(ps.filter(Boolean))];await Promise.all([0,1,2,3].map(async()=>{while(ps.length)await loadPic(ps.shift())}))};
const setQ=(id,d)=>{
  const p=d[6]||'',b=$(id+'pic');$(id).textContent=d[0];b.closest('.qa').classList.toggle('haspic',!!p);b.hidden=!p;
  if(b.dataset.p===p)return;b.dataset.p=p;b.replaceChildren();if(!p)return;b.textContent='Φορτώνει η εικόνα...';
  loadPic(p).then(u=>{if(b.dataset.p!==p)return;if(!u){b.textContent='Η εικόνα δεν φόρτωσε. Απάντησε στην τύχη!';b.dataset.p='';return}const i=new Image();i.src=u;i.alt='Η εικόνα της ερώτησης';b.replaceChildren(i)});
};
const credit=(id,d)=>{const a=$(id),c=d[6]?.startsWith('c:');a.hidden=!c;if(c)a.href=COMMONS+'File:'+encodeURIComponent(picName(d[6]))};
const ic=c=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${c.i}</svg>`;
const seg=(id,a,on)=>$(id).innerHTML=a.map(([v,t])=>`<label><input type="radio" name="${id}" id="${id}-${v}" value="${v}" ${on===v?'checked':''}><span>${t}</span></label>`).join('');
const VIEWS={setup:()=>drawSetup(),board:()=>drawBoard(),ask:()=>drawAsk(),end:()=>drawEnd(),live:()=>drawLive()};

function show(focus){
  clearInterval(tick);
  for(const v in VIEWS)$(v).hidden=S.view!==v;
  VIEWS[S.view]();save();
  if(focus){scrollTo(0,0);({board:$('turn'),ask:$('q'),end:$('win')})[S.view]?.focus({preventScroll:true})}
}
// used[δυσκολία-κατηγορία] = όσες έχει δει αυτή η συσκευή, από την παλιότερη στην πιο πρόσφατη.
// others = τα ίδια από τα κινητά των υπόλοιπων παικτών του δωματίου.
const others=new Map();
const seen=(lvl,c,ids)=>{const k=lvl+'-'+c;S.used[k]=[...(S.used[k]||[]).filter(i=>!ids.includes(i)),...ids]};
// Όλες οι ερωτήσεις μιας κατηγορίας, πρώτα όσες δεν έχει δει κανείς στην παρέα και μετά οι πιο παλιές.
function pool(c){
  const k=S.lvl+'-'+c,u=S.used[k]||[],all=[u,...[...others.values()].map(o=>o[k]||[])];
  return shuf(CATS[c].q[S.lvl].map((_,i)=>({c,i,n:all.filter(a=>a.includes(i)).length,t:u.indexOf(i)}))).sort((a,b)=>a.n-b.n||a.t-b.t);
}
// Μοιράζει n ερωτήσεις σε όλες τις κατηγορίες. Κάποια που έχει ήδη παιχτεί μπαίνει μόνο αν δεν μένει καμία καινούρια.
function pick(n){
  const ps=shuf(CATS.map((_,c)=>pool(c))),out=[];
  for(let go=true;go&&out.length<n;){go=false;for(const p of ps)if(out.length<n&&p[0]?.n===0){
    const k=Math.random()<.25?p.findIndex(x=>!x.n&&CATS[x.c].q[S.lvl][x.i][6]):0; // λίγη παραπάνω προτίμηση στις εικόνες
    out.push(p.splice(Math.max(0,k),1)[0]);go=true}}
  const rest=shuf(ps.flat()).sort((a,b)=>a.n-b.n||a.t-b.t);
  return shuf(out.concat(rest.slice(0,n-out.length)));
}

/* ---------- Αρχική ---------- */
const cfgHTML=()=>[['lvl','Δυσκολία',LVL.map((t,i)=>[i,t])],['sec','Χρόνος ανά ερώτηση',SEC.map(v=>[v,v+' δευτ.'])],['cnt','Ερωτήσεις',CNT.map(v=>[v,v])]]
  .map(([k,t,a])=>`<fieldset><legend>${t}</legend><div class="seg">${a.map(([v,x])=>`<label><input type="radio" name="cfg-${k}" id="cfg-${k}-${v}" data-cfg="${k}" value="${v}" ${S[k]===v?'checked':''}><span>${x}</span></label>`).join('')}</div></fieldset>`).join('');
function drawSetup(){
  const own=S.mode==='own';
  seg('mode',[['own','Ο καθένας το κινητό του'],['one','Ένα κινητό για όλους']],S.mode);
  $('own').hidden=!own;$('one').hidden=own;$('modebox').hidden=!!invite;
  $('hello').textContent=invite?'Σε κάλεσαν στο δωμάτιο '+invite:'Πώς σε λένε;';
  if(document.activeElement!==$('name'))$('name').value=S.name;
  $('make').hidden=$('or').hidden=$('codebox').hidden=!!invite;$('enter').hidden=!invite;
  $('cfg1').innerHTML=own?'':cfgHTML();
  $('teams').innerHTML=S.p.map((p,i)=>`<div class="team"><b style="background:${COL[i]}">${i+1}</b><input id="name${i}" data-i="${i}" maxlength="24" autocomplete="off" aria-label="Όνομα ομάδας ${i+1}" value="${esc(p.n)}"><button type="button" data-del="${i}" aria-label="Αφαίρεση ομάδας ${i+1}" ${S.p.length<2?'hidden':''}>×</button></div>`).join('');
  $('add').hidden=S.p.length>=COL.length;$('steal').checked=S.steal;$('sound').checked=S.sound;
}

/* ---------- Δωμάτιο ---------- */
// Θέματα: BASE+κωδικός/room = ρυθμίσεις και ώρα έναρξης (μόνο ο οικοδεσπότης), BASE+κωδικός/p/παιχνίδι/παίκτης = όνομα και σκορ.
const people=new Map();let phase='',born=0,upAt=0,deck=[],deckId='';
const R=()=>S.room,top_=()=>BASE+R().code+'/';
const net=new Net(onNet,()=>{if(net.up&&!upAt)upAt=Date.now();if(S.view==='live')$('off').hidden=net.up||Date.now()-born<4000});
const num=(x,a,b)=>Math.min(b,Math.max(a,Number(x)||0)),nm=x=>String(x??'').replace(/\s+/g,' ').trim().slice(0,16)||'Παίκτης';

function onNet(topic,m,kept){
  const r=R();if(!r||!topic.startsWith(top_()))return;
  const t=topic.slice(top_().length).split('/');
  if(t[0]==='room'){
    if(r.host)return;
    if(!m){if(r.info&&!r.info.start)leave('Το δωμάτιο έκλεισε.');return}
    if(!Number.isFinite(m.v)||Date.now()-m.v>EXPIRY*1000||(r.info&&m.v<=r.info.v&&kept))return;
    if(!kept&&Number.isFinite(m.sent)){const o=Date.now()-m.sent;if(r.off==null||o<r.off)r.off=o}
    if(r.info&&m.v<=r.info.v)return;
    const isNew=r.info?.id!==m.id;
    r.info={v:m.v,id:String(m.id).slice(0,20),lvl:num(m.lvl,0,2),sec:SEC.includes(m.sec)?m.sec:15,cnt:CNT.includes(m.cnt)?m.cnt:25,start:m.start?+m.start:0,seed:num(m.seed,0,2**32),cut:Array.isArray(m.cut)?m.cut.slice(0,50).map(x=>x==null?null:num(x,0,20000)):[],deck:Array.isArray(m.deck)?m.deck.map(x=>num(x,0,CATS.length*100-1)|0).slice(0,50):[]};
    if(isNew){r.ans={};r.gone=[];people.clear();for(const[k,v]of inbox)if(k.startsWith(r.info.id+'/'))people.set(k.split('/')[1],v)}
    save();if(isNew||!r.info.start)phase='';if(isNew){me();tell()}pulse();
  }else if(t[0]==='s'&&t[2]){
    if(!r.host||t[1]!==r.info?.id||t[2]===r.pid)return;
    const o={};if(m&&typeof m.u==='object')for(const k in m.u)if(/^[0-2]-\d{1,2}$/.test(k)&&Array.isArray(m.u[k]))o[k]=m.u[k].slice(0,100).map(Number);
    others.set(t[2],o);
  }else if(t[0]==='p'&&t[2]){
    const key=t[1]+'/'+t[2],v=m&&{n:nm(m.n),s:num(m.s,0,1e6)|0,c:num(m.c,0,50)|0,a:num(m.a,0,50)|0,q:num(m.q,-1,50)|0,v:+m.v||0};
    if(v&&(inbox.get(key)?.v??-1)>=v.v)return;
    if(v)inbox.set(key,v);else inbox.delete(key);
    if(t[1]!==r.info?.id)return;
    const had=people.has(t[2]);if(v)people.set(t[2],v);else people.delete(t[2]);
    if(r.host&&v&&!had&&t[2]!==r.pid&&!kept)pushRoom(); // ο νέος παίκτης συγχρονίζει το ρολόι του
    crowd();
  }
}
const inbox=new Map();
function pushRoom(){const r=R();r.info.v=Math.max(r.info.v+1,Date.now());save();net.put(top_()+'room',{...r.info,sent:Date.now()})}
// Πού βρίσκεται το παιχνίδι τώρα. Κάθε ερώτηση κρατάει sec δευτερόλεπτα, ή λιγότερο (cut) αν απάντησαν όλοι.
const upto=()=>{
  const r=R(),g=r.info;if(!g?.start)return{i:-1,ms:0,rev:false,t:-1};
  const t=Date.now()-g.start-(r.host?0:r.off??0);if(t<0)return{t,i:-1,ms:0,rev:false};
  let x=0;for(let i=0;i<g.cnt;i++){const d=g.cut?.[i]??g.sec*1000;if(t<x+d+REV*1000)return{t,i,ms:t-x,rev:t-x>=d};x+=d+REV*1000}
  return{t,i:g.cnt,ms:0,rev:false};
};
// Ο οικοδεσπότης κόβει τον χρόνο μόλις απαντήσουν όλοι όσοι βλέπουν την ερώτηση. Όποιος έκλεισε το κινητό δεν μας κρατάει.
function allIn(u){
  const g=R().info,i=u.i,ps=[...people.values()];
  if(g.cut?.[i]!=null||u.ms<600||u.ms+300>=g.sec*1000||!ps.some(p=>p.a>i))return;
  if(ps.some(p=>p.a<=i&&(p.q>=i||(p.q===i-1&&u.ms<3000))))return;
  (g.cut??=[])[i]=Math.round(u.ms+300);pushRoom();
}
const gain=i=>{const x=R().ans[i],g=R().info;return x&&x[0]===1?500+Math.round(500*Math.max(0,1-x[1]/g.sec/1000)):0};
function tally(n){let s=0,c=0;for(let i=0;i<n;i++){const g=gain(i);if(g){s+=g;c++}}return[s,c]}
function me(){
  const r=R(),g=r.info;if(!g)return;const u=upto(),n=Math.max(0,Math.min(g.cnt,u.rev?u.i+1:u.i)),[s,c]=tally(n),a=Object.keys(r.ans).length?Math.max(...Object.keys(r.ans).map(Number))+1:0;
  const m={n:r.name,s,c,a,q:document.hidden?people.get(r.pid)?.q??-1:u.i,v:Date.now()};people.set(r.pid,m);inbox.set(g.id+'/'+r.pid,m);net.put(top_()+'p/'+g.id+'/'+r.pid,m);crowd();
}
// Λέει στον οικοδεσπότη ποιες ερωτήσεις έχει ήδη δει αυτό το κινητό.
function tell(){const r=R();if(!r.host&&r.info)net.put(top_()+'s/'+r.info.id+'/'+r.pid,{u:S.used})}
function connect(){born=Date.now();upAt=0;people.clear();inbox.clear();others.clear();phase='';net.open(BASE+R().code+'/#');if(R().info){if(R().host)pushRoom();me();tell()}try{history.replaceState(null,'','#'+R().code)}catch{}}
function newGame(){R().info={v:0,id:uid(),lvl:S.lvl,sec:S.sec,cnt:S.cnt,start:0,seed:0,deck:[],cut:[]};R().ans={}}
function enterRoom(code,host){
  S.name=nm($('name').value);S.room={code,host,name:S.name,pid:uid(),info:null,off:null,ans:{}};
  if(host)newGame();invite='';S.view='live';connect();show(true);
}
function leave(msg){
  const r=R();
  if(r?.info){net.put(top_()+'p/'+r.info.id+'/'+r.pid,null);if(!r.host)net.put(top_()+'s/'+r.info.id+'/'+r.pid,null);if(r.host&&!r.info.start)net.put(top_()+'room',null)}
  S.room=null;S.view='setup';invite='';net.sub=null;setTimeout(()=>{if(!S.room)net.close()},400);
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  show(true);$('err').textContent=msg||'';
}
const rnd=a=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
function deal(){const g=R().info;if(deckId===g.id&&deck.length)return;const r=rnd(g.seed);deck=g.deck.map(x=>({c:Math.floor(x/100),i:x%100,o:shuf([1,2,3,4],r)}));deckId=g.id;preload(deck.map(q=>CATS[q.c]?.q[g.lvl][q.i]?.[6]))}
function begin(){
  const g=R().info;Object.assign(g,{lvl:S.lvl,sec:S.sec,cnt:S.cnt});
    g.deck=pick(g.cnt).map(q=>q.c*100+q.i);
  g.seed=Math.floor(Math.random()*2**32);g.start=Date.now()+5500;phase='';pushRoom();pulse();
}
function drawLive(){phase='';$('off').hidden=true;pulse();tick=setInterval(pulse,150)}
function pulse(){
  if(S.view!=='live'||!R())return;
  const r=R(),g=r.info,now=Date.now();
  $('off').hidden=net.up||now-born<4000;
  $('off').textContent=upAt?'Χάθηκε η σύνδεση. Ξαναδοκιμάζω, το παιχνίδι συνεχίζεται κανονικά.':'Δεν έγινε ακόμα σύνδεση, οπότε οι άλλοι δεν μπορούν να μπουν. Ξαναδοκιμάζω. Αν μείνει έτσι, άλλαξε δίκτυο, π.χ. από Wi-Fi σε δεδομένα.';
  if(!g){
    if(upAt&&now-upAt>7000)return leave('Δεν βρέθηκε δωμάτιο με αυτόν τον κωδικό.');
    if(!upAt&&now-born>15000)return leave('Δεν έγινε σύνδεση. Έλεγξε το ίντερνετ και ξαναδοκίμασε.');
  }
  const u=upto(),p=!g?'find':!g.start?'lobby':u.t<0?'count':u.i>=g.cnt?'over':u.i+(u.rev?'r':'q');
  if(p!==phase){const first=!phase;phase=p;drawPhase(u,first);if(p.endsWith('q'))me()}
  if(p==='count'){const s=Math.ceil(-u.t/1000);$('count').textContent=s>3?'Έτοιμοι;':s;if(s<=3&&s!==last){last=s;beep([660,0,.1])}}
  else if(p.endsWith('q')){const m=g.sec*1000-u.ms,s=Math.ceil(m/1000);$('ls').textContent=s;$('lfill').style.width=m/g.sec/10+'%';$('lbar').className=s<=3?'bar hot':'bar';if(r.host)allIn(u)}
}
function drawPhase(u,first){
  const r=R(),g=r.info,i=u.i,p=phase,play=/^\d/.test(p);
  $('find').hidden=p!=='find';$('lobby').hidden=p!=='lobby';$('count').hidden=p!=='count';$('over').hidden=p!=='over';$('play').hidden=!play;
  $('quit').textContent=p==='over'?'Έξοδος από το δωμάτιο':'Έξοδος';
  if(p==='find'){$('fcode').textContent=r.code;return}
  if(p==='lobby'){
    $('lcode').textContent=r.code;$('cfg2').innerHTML=r.host?cfgHTML():'';$('go').hidden=!r.host;
    $('info').textContent=r.host?'':`${LVL[g.lvl]} δυσκολία, ${g.cnt} ερωτήσεις, ${g.sec} δευτερόλεπτα η καθεμία. Περιμένουμε τον οικοδεσπότη να ξεκινήσει.`;
    const q=qrcode(0,'M');q.addData(link());q.make();$('qr').innerHTML=q.createSvgTag({cellSize:4,margin:8,scalable:true});
    crowd();return;
  }
  if(p==='count'){deal();scrollTo(0,0);return}
  if(p==='over'){me();$('again2').hidden=!r.host;$('wait').hidden=r.host;scrollTo(0,0);if(!first)beep(...YES);crowd();return}
  deal();const q=deck[i];if(!q)return;const c=CATS[q.c],d=c.q[g.lvl][q.i],x=r.ans[i];if(!d)return;seen(g.lvl,q.c,[q.i]);save();const won=gain(i),rev=u.rev;
  $('lcat').innerHTML=ic(c)+`<span>${c.n}</span>`;$('lscore').textContent=`${i+1}/${g.cnt}, σκορ ${tally(rev?i+1:i)[0]}`;
  setQ('lq',d);credit('lcred',rev?d:[]);$('lbar').style.visibility=rev?'hidden':'';
  $('lopts').innerHTML=q.o.map((k,n)=>`<button class="o ${rev?k===1?'good':x&&x[0]===k?'bad':'dim':x?x[0]===k?'pick':'dim':''}" data-k="${k}" ${rev||x?'disabled':''}><b>${L[n]}</b><span>${esc(d[k])}</span></button>`).join('');
  $('lres').style.visibility=rev||x?'':'hidden';$('lres').className=rev?won?'ok':'no':'';
  $('lmsg').textContent=rev?won?`Σωστό! +${won}`:x?'Λάθος!':'Δεν πρόλαβες':'Κλείδωσε!';
  $('lfact').textContent=rev?d[5]:'Η σωστή απάντηση βγαίνει μόλις απαντήσουν όλοι.';
  if(rev){me();if(!first)beep(...(won?YES:NO))}else if(!x)scrollTo(0,0);
  crowd();
}
const ranking=()=>[...people].map(([id,p])=>({id,...p})).sort((a,b)=>b.s-a.s||b.c-a.c||a.n.localeCompare(b.n,'el'));
const place=(l,x)=>1+l.filter(y=>y.s>x.s).length;
function crowd(){
  if(S.view!=='live'||!R()?.info)return;const l=ranking(),r=R();
  if(phase==='lobby'){
    $('who2').textContent=l.length===1?'Στο δωμάτιο: 1 παίκτης':`Στο δωμάτιο: ${l.length} παίκτες`;
    $('names').innerHTML=l.map(x=>`<li ${x.id===r.pid?'class="me"':''}>${esc(x.n)}</li>`).join('');
  }else if(phase==='over'){
    const w=l.filter(x=>x.s===l[0].s);
    $('champ').textContent=l.length<2?'Τέλος!':w.length>1?'Ισοπαλία στην κορυφή!':w[0].id===r.pid?'Κέρδισες!':`Νικητής: ${w[0].n}`;
    $('table').innerHTML=l.map(x=>`<tr ${x.id===r.pid?'class="me"':''}><td>${place(l,x)}</td><td>${esc(x.n)}</td><td>${x.c}/${r.info.cnt}</td><td>${x.s}</td></tr>`).join('');
  }else if(/^\d/.test(phase)){
    const i=parseInt(phase),mine=l.find(x=>x.id===r.pid);
    $('rank').textContent=l.length<2?'':phase.endsWith('r')?`Είσαι ${place(l,mine)}ος από ${l.length}. Πρώτος: ${l[0].n} με ${l[0].s}.`.replace('ος από','η θέση από').replace('Είσαι','Είσαι στην'):`Απάντησαν ${l.filter(x=>x.a>i).length} από ${l.length}`;
  }
}
const link=()=>location.origin+location.pathname+'#'+R().code;

/* ---------- Ένα κινητό: ταμπλό ---------- */
const total=()=>S.cats.reduce((n,c)=>n+c.q.length,0),left=()=>total()-Object.keys(S.done).length;
const pts=()=>(S.q.i+1)*10,ptsNow=()=>S.q.stealing?pts()/2:pts();
function setBoard(){
  others.clear();const n=S.cnt===50?10:5,per=S.cnt/n,ps=shuf(CATS.map((_,c)=>pool(c))),left=p=>Math.min(per,p.filter(x=>!x.n).length);
  S.cats=ps.sort((a,b)=>left(b)-left(a)).slice(0,n).map(p=>({c:p[0].c,q:p.slice(0,per).map(x=>x.i)})).sort((a,b)=>a.c-b.c);
  preload(S.cats.flatMap(({c,q})=>q.map(i=>CATS[c].q[S.lvl][i][6])));
}
function drawBoard(){
  $('turn').textContent='Διαλέγει: '+S.p[S.turn].n;
  $('chips').innerHTML=S.p.map((p,i)=>`<div class="chip ${i===S.turn?'on':''}" style="background:${COL[i]}">${fix?`<button data-adj="${i},-5" aria-label="Μείον 5, ${esc(p.n)}">−</button>`:''}<span>${esc(p.n)}</span><b>${p.s}</b>${fix?`<button data-adj="${i},5" aria-label="Συν 5, ${esc(p.n)}">+</button>`:''}</div>`).join('');
  $('grid').innerHTML=S.cats.map(({c,q})=>{const C=CATS[c];return`<section class="cat"><h3>${ic(C)}${C.n}</h3><div>${q.map((_,i)=>{const d=S.done[c+'-'+i],v=(i+1)*10,o=d===undefined;return`<button class="t ${d===-1?'x':''}" data-c="${c}" data-q="${i}" ${o?'':'disabled'} ${d>=0?`style="background:${COL[d]}"`:''} aria-label="${C.n}, ${v} πόντοι${o?'':d<0?', κανείς δεν το βρήκε':', κέρδισε: '+esc(S.p[d].n)}">${v}</button>`}).join('')}</div></section>`}).join('');
  const l=left();$('left').textContent=l===1?'Μένει 1 ερώτηση.':`Μένουν ${l} ερωτήσεις. Τα κουτάκια παίρνουν το χρώμα όποιου τα κερδίζει.`;
  $('undo').disabled=!S.prev;$('undo').style.opacity=S.prev?1:.45;$('fix').textContent=fix?'Τέλος διόρθωσης':'Διόρθωση σκορ';$('fix').setAttribute('aria-pressed',fix);
}
function open_(c,i){S.q={c,i,o:shuf([1,2,3,4]),out:[],by:S.turn,stealing:false,over:false,won:-1};S.view='ask';show(true)}
function drawAsk(){
  const q=S.q,c=CATS[q.c],d=c.q[S.lvl][S.cats.find(x=>x.c===q.c).q[q.i]],p=S.p[q.by];seen(S.lvl,q.c,[S.cats.find(x=>x.c===q.c).q[q.i]]);save();
  $('cat').innerHTML=ic(c)+`<span>${c.n}, ${pts()} πόντοι</span>`;
  $('who').textContent=(q.stealing&&!q.over?'Κλέβει: ':'')+p.n;$('who').style.background=COL[q.by];
  setQ('q',d);credit('cred',q.over?d:[]);
  $('opts').innerHTML=q.o.map((k,n)=>{const bad=q.out.includes(k),cls=bad?'bad':q.over?(k===1?'good':'dim'):'';return`<button class="o ${cls}" data-k="${k}" ${bad||q.over?'disabled':''}><b>${L[n]}</b><span>${esc(d[k])}</span></button>`}).join('');
  $('res').hidden=!q.over&&!q.stealing;$('res').className=q.over&&q.won>=0?'ok':'no';
  if(q.over){
    $('msg').textContent=q.won>=0?`Σωστό! +${ptsNow()} για: ${S.p[q.won].n}`:S.p.length<2?'Λάθος αυτή τη φορά':'Δεν το βρήκε κανείς';
    $('fact').textContent=`Σωστή απάντηση: ${d[1]}. ${d[5]}`;
  }else if(q.stealing){$('msg').textContent=q.out.length?'Λάθος!':'Τέλος χρόνου!';$('fact').textContent=`Για ${ptsNow()} πόντους, σειρά έχει: ${p.n}.`}
  $('next').hidden=!q.over;$('next').textContent=left()?'Πίσω στο ταμπλό':'Δες τα αποτελέσματα';
  $('pass').hidden=q.over||!q.stealing;$('back').hidden=q.over||q.stealing;$('clock').hidden=q.over;
  if(!q.over){dead=Date.now()+S.sec*1000;last=0;run();tick=setInterval(run,200)}
}
function run(){
  const ms=dead-Date.now(),s=Math.max(0,Math.ceil(ms/1000));
  $('sec').textContent=s;$('fill').style.width=Math.max(0,ms/S.sec/10)+'%';$('clock').className=s<=3?'hot':'';
  if(s<=3&&s>0&&s!==last){last=s;beep([660,0,.08])}
  if(ms<=0){clearInterval(tick);miss()}
}
function answer(k){const q=S.q;if(!q||q.over||q.out.includes(k))return;if(k===1){finish(q.by);beep(...YES)}else{q.out.push(k);miss()}}
function miss(){
  const q=S.q;beep(...NO);
  if(S.steal&&!q.stealing&&S.p.length>1){q.stealing=true;q.by=(q.by+1)%S.p.length;show()}else finish(-1);
}
function finish(w){
  const q=S.q;S.prev={s:S.p.map(p=>p.s),turn:S.turn,key:q.c+'-'+q.i};
  q.over=true;q.won=w;if(w>=0)S.p[w].s+=ptsNow();
  S.done[q.c+'-'+q.i]=w;S.turn=(S.turn+1)%S.p.length;
  show();$('next').focus({preventScroll:true});$('next').scrollIntoView({block:'nearest'});
}
function drawEnd(){
  const r=S.p.map((p,i)=>({...p,i})).sort((a,b)=>b.s-a.s),top=r[0].s,w=r.filter(x=>x.s===top);
  $('win').textContent=S.p.length<2?`Μάζεψες ${top} πόντους`:w.length>1?'Ισοπαλία στην κορυφή!':`Νικητής: ${w[0].n}`;
  $('ranks').innerHTML=r.map(x=>`<div class="rank"><b>${place(r,x)}</b><div style="background:${COL[x.i]};width:${top>0?Math.max(30,x.s/top*100):100}%"><span>${esc(x.n)}</span><b>${x.s}</b></div></div>`).join('');
  $('resume').hidden=!left();
}
const reset=()=>{S.p.forEach(p=>p.s=0);S.turn=0;S.done={};S.q=S.prev=null;fix=false;setBoard()};

/* ---------- Κουμπιά ---------- */
addEventListener('change',e=>{
  const k=e.target.dataset.cfg;if(!k)return;S[k]=+e.target.value;
  if(S.view==='live'&&R().host&&!R().info.start){R().info[k]=S[k];pushRoom()}save();
});
$('mode').onchange=e=>{S.mode=e.target.value;show();$('mode-'+S.mode).focus()};
$('steal').onchange=e=>{S.steal=e.target.checked;save()};
$('sound').onchange=e=>{S.sound=e.target.checked;save();beep([523,0,.15])};
$('name').oninput=e=>{S.name=e.target.value;$('err').textContent='';save()};
const named=()=>{if($('name').value.trim())return true;$('err').textContent='Γράψε πρώτα το όνομά σου.';$('name').focus();return false};
$('make').onclick=()=>{if(!named())return;beep([523,0,.1]);enterRoom(String(Math.floor(1000+Math.random()*9000)),true)};
const join=()=>{const c=invite||$('code').value.replace(/\D/g,'');if(!named())return;if(!/^\d{4}$/.test(c)){$('err').textContent='Ο κωδικός έχει 4 ψηφία.';return}beep([523,0,.1]);enterRoom(c,false)};
$('join').onclick=$('enter').onclick=join;
$('code').oninput=()=>$('err').textContent='';
$('form').onsubmit=e=>{e.preventDefault();
  if(S.mode==='own'){if(invite||$('code').value.trim())join();else $('make').click();return}
  S.p.forEach((p,i)=>p.n=p.n.trim()||'Ομάδα '+(i+1));reset();S.view='board';show(true)};
$('go').onclick=begin;
$('again2').onclick=()=>{newGame();people.clear();others.clear();phase='';pushRoom();me();pulse();scrollTo(0,0)};
$('quit').onclick=()=>leave();
$('share').onclick=async()=>{
  const url=link(),b=$('share');
  if(navigator.share)try{await navigator.share({title:'Κουίζ παρέας',text:'Μπες στο δωμάτιο '+R().code,url});return}catch(e){if(e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(url);b.textContent='Το link αντιγράφηκε'}catch{b.textContent=url}
  setTimeout(()=>b.textContent='Στείλε πρόσκληση',2500);
};
$('lopts').onclick=e=>{
  const b=e.target.closest('.o'),u=upto(),r=R();if(!b||b.disabled||phase!==u.i+'q'||u.rev||r.ans[u.i])return;
  r.ans[u.i]=[+b.dataset.k,u.ms];save();drawPhase(u,true);me();
};
$('teams').addEventListener('input',e=>{S.p[e.target.dataset.i].n=e.target.value;save()});
$('teams').addEventListener('focusin',e=>{if(e.target.matches('input')&&/^Ομάδα \d$/.test(e.target.value))e.target.select()});
$('teams').addEventListener('click',e=>{const d=e.target.dataset.del;if(d!==undefined){S.p.splice(d,1);show()}});
$('add').onclick=()=>{S.p.push({n:'Ομάδα '+(S.p.length+1),s:0});show();$('name'+(S.p.length-1)).focus()};
$('grid').onclick=e=>{const b=e.target.closest('.t');if(b&&!b.disabled)open_(+b.dataset.c,+b.dataset.q)};
$('rand').onclick=()=>{const f=S.cats.flatMap(({c,q})=>q.map((_,i)=>[c,i])).filter(([a,b])=>S.done[a+'-'+b]===undefined);if(f.length)open_(...shuf(f)[0])};
$('undo').onclick=()=>{const u=S.prev;if(!u)return;S.p.forEach((p,i)=>p.s=u.s[i]);S.turn=u.turn;delete S.done[u.key];S.prev=null;show()};
$('fix').onclick=()=>{fix=!fix;show()};
$('chips').onclick=e=>{const a=e.target.dataset.adj;if(!a)return;const[i,n]=a.split(',').map(Number);S.p[i].s+=n;S.prev=null;show();document.querySelector(`[data-adj="${a}"]`)?.focus()};
$('stop').onclick=()=>{S.view='end';show(true)};
$('opts').onclick=e=>{const b=e.target.closest('.o');if(b&&!b.disabled)answer(+b.dataset.k)};
$('pass').onclick=()=>finish(-1);
$('back').onclick=()=>{S.q=null;S.view='board';show(true)};
$('next').onclick=()=>{S.q=null;S.view=left()?'board':'end';show(true)};
$('again').onclick=()=>{reset();S.view='board';show(true)};
$('resume').onclick=()=>{S.view='board';show(true)};
$('fresh').onclick=()=>{S.view='setup';show(true)};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.room){net.wake();pulse();me()}});

function boot(){
  const h=/^#(\d{4})$/.exec(location.hash)?.[1];
  if(h&&S.room?.code!==h){if(S.room)S.room=null;invite=h;S.mode='own';S.view='setup'}
  if(S.room&&S.view==='live')connect();else if(S.view==='live')S.view='setup';
  show();
}
try{const o=JSON.parse(localStorage.getItem(KEY));if(o&&Array.isArray(o.p)&&o.p.length)S={...blank(),...o}}catch{}
// Μαζεύει ό,τι θυμόταν το κινητό με τις παλιές διευθύνσεις (?fbclid=...).
try{for(const k of Object.keys(localStorage))if(k.startsWith('kouiz-pareas-2?')){const u=JSON.parse(localStorage.getItem(k)).used||{};for(const x in u){const[l,c]=x.split('-');seen(l,c,u[x].filter(i=>!(S.used[x]||[]).includes(i)))}localStorage.removeItem(k)}}catch{}
if(S.room&&(!S.room.info||Date.now()-S.room.info.v>EXPIRY*1000)){S.room=null;S.view='setup'}
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(/^\d{4}$/.test(h)&&S.room?.code!==h){net.close();boot()}});
boot();
}
