{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const rid=()=>Math.random().toString(36).slice(2,9);
const SHEET_ID='1xQ6awHvLO7-nCiA41KVFf8SITS0QEHVxx1OlsVnykc4';
const SHEET_URL='https://docs.google.com/spreadsheets/d/'+SHEET_ID+'/edit';
const DRIVE='Google Drive';

// Backup copy of the sheet (Dec 19), used only if the live sheet can't be reached.
const BACKUP=`Question,Type,Acceptable Answer(s),Choices
"Rank by nights stayed each property Jon & Julie have lived from highest to least. If each member of the family is aligned, everyone gets a cookie.",Consensus,,"Elizabeth Road, Park Circle, Lakehouse, Carrol Street, 63rd Street, Hillcrest Ave"
"Rank in order, from most to least, who has change the most diapers in their lifetime",Consensus,,"Jon, Julie, Ben, Feli, Maddy, Adam"
What is Sam Coleman-Shapiro’s girlfriend’s name?,,Ava,
"In this family, A slight turn or re-adjustment is called a?",,Jujel,
What year did each couple meet?,,"1987, 2016, 2016","Couples: Jon & Julie, Ben & Feli, Maddy & Adam"
"Complete the pattern: 2, 19, 120, 87, 125, ___",,48,
Name the Road the Yacht Club at Portofino in Miami Beach that we stayed at is on.,,"Alton Road, Alton",`;

// ---------- sheet parsing ----------
function table(t){
  const d=(t.split('\n')[0].includes('\t'))?'\t':',';
  const rows=[];let row=[''],q=false;
  for(let k=0;k<t.length;k++){const c=t[k],L=row.length-1;
    if(q){if(c=='"'){if(t[k+1]=='"'){row[L]+='"';k++}else q=false}else row[L]+=c}
    else if(c=='"'&&row[L]==='')q=true;
    else if(c==d)row.push('');
    else if(c=='\n'){rows.push(row);row=['']}
    else if(c!='\r')row[L]+=c}
  rows.push(row);
  return rows.map(r=>r.map(x=>x.trim()));
}
const list=s=>String(s||'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
function toQs(rows){
  const hi=rows.findIndex(r=>/^question/i.test(r[0]||''));
  const head=hi>=0?rows[hi].map(x=>x.toLowerCase()):['question','type','answer','choices'];
  const col=re=>{const i=head.findIndex(h=>re.test(h));return i};
  const cQ=Math.max(0,col(/question/)),cT=col(/type/),cA=col(/answer/),cC=col(/choice|option/);
  return rows.slice(hi+1).filter(r=>r[cQ]).map(r=>{
    let raw=cC>=0?r[cC]||'':'',parts=null,choices=[];
    const tt=r[cT]||'',ans=list(cA>=0?r[cA]:'');
    // Ranking with a right answer: Type "Rank"/"Order"/"Sort", or a blank Type on a question that starts
    // with Sort/Rank/Order and lists 3+ answers in the correct order and no Choices.
    const isRank=/rank|order|sort/i.test(tt)||(!tt.trim()&&!raw.trim()&&ans.length>=3&&/^\s*(sort|rank|order|put)\b/i.test(r[cQ]));
    const type=/consensus/i.test(tt)?'consensus':isRank?'rank':'qa';
    const m=raw.match(/^([^:,]{1,30}):\s*(.+)$/s);
    if(type==='qa'&&m){parts=list(m[2]);raw=''}
    choices=list(raw);
    if(type==='rank'){choices=[];raw=''}
    return {text:r[cQ],type,answers:ans,parts,partLabel:m?m[1].trim():'',choices};
  });
}
function answerText(q){
  if(!q)return '';
  if(q.parts)return q.parts.map((p,k)=>`${p}: ${q.answers[k]??'?'}`).join(' · ');
  if(q.type==='rank')return q.answers.map((x,k)=>`${k+1}. ${x}`).join(' · ');
  if(!q.answers.length)return '(no answer in the sheet)';
  return q.answers[0]+(q.answers.length>1?` (also accepted: ${q.answers.slice(1).join(', ')})`:'');
}
// Close-enough matching: typos and sound-alike spellings count ("joogel" = "Jujel").
function lev(a,b){
  if(a===b)return 0;let prev=Array.from({length:b.length+1},(_,j)=>j);
  for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}
  return prev[b.length];
}
function sound(s){
  return norm(s).replace(/[0-9]/g,'').replace(/ph/g,'f').replace(/ck/g,'k').replace(/q/g,'k').replace(/x/g,'ks').replace(/z/g,'s')
    .replace(/g(?=[eiy])/g,'j').replace(/c(?=[eiy])/g,'s').replace(/c/g,'k').replace(/dg/g,'j')
    .replace(/oo|ou|ew|ue/g,'u').replace(/ee|ea|ie|ey/g,'i').replace(/(?!^)y/g,'i')
    .replace(/([a-z])\1+/g,'$1').replace(/([^aeiou])h/g,'$1');
}
function close(a,b){
  const x=norm(a),y=norm(b);
  if(!x||!y)return false;
  if(x===y)return true;
  if(/\d/.test(y))return x.replace(/\D/g,'')===y.replace(/\D/g,'')&&x.replace(/\d/g,'').length<=1;
  const tol=n=>n<=3?0:n<=5?1:n<=9?2:3;
  if(lev(x,y)<=tol(y.length))return true;
  const sx=sound(x),sy=sound(y);
  return sx===sy||lev(sx,sy)<=tol(sy.length);
}
function autoPoints(q,a){
  if(a==null)return 0;
  if(q.type==='rank')return Array.isArray(a)?q.answers.reduce((s,x,k)=>s+(norm(a[k])===norm(x)?1:0),0):0;
  if(q.parts)return Array.isArray(a)?q.parts.reduce((s,_,k)=>s+(q.answers[k]!=null&&close(a[k],q.answers[k])?1:0),0):0;
  if(q.choices.length)return q.answers.some(x=>norm(x)===norm(a))?1:0;
  return q.answers.some(x=>close(a,x))?1:0;
}
const exact=(q,a)=>q.type==='rank'||a!=null&&(q.parts?Array.isArray(a)&&q.parts.every((_,k)=>norm(a[k])===norm(q.answers[k])):q.answers.some(x=>norm(x)===norm(a)));
// Points: 100 for a right answer, plus up to 50 for speed (full bonus at the start, none at the buzzer).
const BASE=100,BONUS=50;
const maxPts=q=>q.type==='rank'?q.answers.length:q.parts?q.parts.length:1;
function shuffle(a){
  const c=[...a];
  for(let n=0;n<10;n++){for(let i=c.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[c[i],c[j]]=[c[j],c[i]]}if(c.some((x,k)=>x!==a[k]))break}
  return c;
}

// Read the sheet directly (it must be shared as "Anyone with the link can view").
const CSV_URL='https://docs.google.com/spreadsheets/d/'+SHEET_ID+'/gviz/tq?tqx=out:csv&headers=1&_=';
async function loadSheet(){
  H.sheet={state:'loading'};renderHost();
  try{
    const r=await fetch(CSV_URL+Date.now(),{cache:'no-store'});
    const t=r.ok?await r.text():'';
    if(!/question/i.test(t.slice(0,300)))throw {code:'private'};
    const qs=toQs(table(t));
    if(!qs.length)throw {code:'empty'};
    H.qs=qs;H.sheet={state:'ok',at:Date.now()};
  }catch(e){
    if(!H.qs.length)H.qs=toQs(table(BACKUP));
    H.sheet={state:'err',why:e?.code==='empty'?'The sheet came back empty.':'The Google Sheet couldn’t be read. Check it’s shared as “Anyone with the link can view” and that this device is online.'};
  }
  save();renderHost();
}

// ---------- live connection (Firebase Realtime Database) ----------
const T={ok:false,connected:false,offset:0,ref:null,me:null,
  init(){
    try{if(!window.firebase||!window.FIREBASE_CONFIG||!FIREBASE_CONFIG.databaseURL)return false;
      firebase.initializeApp(FIREBASE_CONFIG);this.db=firebase.database();this.ok=true;
      this.db.ref('.info/connected').on('value',s=>{this.connected=!!s.val();setStatus()});
      this.db.ref('.info/serverTimeOffset').on('value',s=>{this.offset=+s.val()||0});return true}catch(e){console.warn(e);return false}},
  host(code,onPlayers){if(!this.ok)return;this.ref?.off();this.ref=this.db.ref('games/'+code);this.ref.child('players').on('value',s=>onPlayers(s.val()||{}))},
  publish(st){if(this.ok&&this.ref)this.ref.child('state').set(JSON.parse(JSON.stringify(st))).catch(e=>console.warn(e))},
  join(code,onState){if(!this.ok)return;this.ref?.off();this.ref=this.db.ref('games/'+code);this.me=this.ref.child('players/'+PID);this.me.onDisconnect().remove();this.ref.child('state').on('value',s=>onState(s.val()))},
  setMe(v){if(this.ok&&this.me)this.me.set(JSON.parse(JSON.stringify(v))).catch(e=>console.warn(e))},
  leave(){if(this.me)this.me.remove().catch(()=>{});this.ref?.off()}
};
let PID='';try{PID=localStorage.getItem('fam-trivia-pid')||''}catch(e){}
if(!PID){PID=Math.random().toString(36).slice(2,12);try{localStorage.setItem('fam-trivia-pid',PID)}catch(e){}}
const cleanName=n=>String(n||'').replace(/[.#$\[\]\/]/g,'').trim().slice(0,30);
const newCode=()=>Array.from({length:4},()=>'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.random()*23|0]).join('');
const urlCode=(new URLSearchParams(location.search).get('code')||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);
let PL={};
const now=()=>Date.now()+T.offset;
const timeLeft=dl=>dl?Math.max(0,dl-now()):Infinity;
function joinURL(){return location.origin+location.pathname+'?code='+H.code}
function hostConnect(){
  if(!H.code){H.code=newCode();save()}
  T.host(H.code,v=>{PL=v;syncPlayers();renderLive();setStatus()});
  pub();
}

let role=null,lastState='';
let H={code:'',timer:60,deadline:0,players:[],qs:[],i:0,phase:'setup',rid:'',items:[],marks:{},agreed:null,scores:{},sheet:{state:'idle'},paste:''};
let P={code:urlCode,name:'',rid:'',ans:null,order:[],draft:{},state:null};

function save(){try{if(role)localStorage.setItem('fam-trivia-role',role);if(P.code)localStorage.setItem('fam-trivia-code',P.code);if(role==='host')localStorage.setItem('fam-trivia-host2',JSON.stringify(H));if(P.name)localStorage.setItem('fam-trivia-name',P.name)}catch(e){}}

// ---------- shared bits ----------
function scoresHTML(sc,me){
  const l=Object.entries(sc||{}).sort((a,b)=>b[1]-a[1]);
  if(!l.length)return '<p class="muted">No players yet.</p>';
  return l.map(([n,s])=>`<div class="score"><span>${esc(n)}${n===me?' (you)':''}</span><span>${s}</span></div>`).join('');
}
function setStatus(){
  const el=$('#status');
  if(!T.ok){el.textContent='One-screen mode';return}
  if(!T.connected){el.textContent='Connecting…';return}
  const phones=Object.keys(PL).length;
  el.textContent=role==='host'?`${phones} phone${phones==1?'':'s'} connected`:(role==='player'?(P.state?'Connected to game '+P.code:'Waiting for the host…'):'Ready');
}
const icon=`<svg viewBox="0 0 320 200" aria-hidden="true"><circle cx="250" cy="52" r="30" fill="#f6d98f"/><path d="M0 150 Q80 120 160 150 T320 150 V200 H0Z" fill="#ff6b4a"/><path d="M0 170 Q80 145 160 170 T320 170 V200 H0Z" fill="#f6d98f"/><rect x="70" y="40" width="120" height="96" rx="18" fill="#fffaf0"/><text x="130" y="112" text-anchor="middle" font-family="Baloo 2,sans-serif" font-size="78" font-weight="800" fill="#0e4a57">?</text></svg>`;

function render(){
  setStatus();
  const app=$('#app');
  if(!role){
    const noPhones=!T.ok;
    app.innerHTML=`<section class="hero pop">${icon}<h2>Who knows this family best?</h2>
    <div class="choose"><button class="go" id="bHost">Host on this screen</button><button id="bJoin" ${noPhones?'disabled':''}>Play on my phone</button></div>
    <p class="muted" style="color:inherit;opacity:.8">Open this page on the TV or laptop and pick “Host”. Everyone else opens it on their phone and picks “Play”.${noPhones?' Phones can’t connect in this view, so the host can run the game on one screen and tap who got it right.':''}</p></section>`;
    $('#bHost').onclick=()=>{role='host';save();hostConnect();loadSheet()};
    $('#bJoin').onclick=()=>{role='player';save();render()};
    return;
  }
  role==='host'?renderHost():renderPlayer();
}

// ---------- host ----------
function curAnswers(){
  const m={};
  for(const s of Object.values(PL)){if(s&&s.role==='player'&&s.name&&s.rid===H.rid&&s.ans!=null&&(!H.deadline||!(s.t>H.deadline+2000)))m[String(s.name).slice(0,40)]=s.ans}
  return m;
}
function answerTimes(){
  const m={};
  for(const s of Object.values(PL))if(s&&s.name&&s.rid===H.rid&&s.ans!=null&&s.t)m[String(s.name).slice(0,40)]=s.t;
  return m;
}
function ptsFor(n,q){
  q=q||H.qs[H.i];if(!q)return 0;
  if(q.type==='consensus')return H.agreed?BASE:0;
  const m=H.marks[n]|0;if(!m)return 0;
  const t=answerTimes()[n],dur=(H.timer|0)*1000;
  const bonus=dur&&t?Math.round(BONUS*Math.min(1,Math.max(0,(H.deadline-t)/dur))):0;
  return Math.round(m/maxPts(q)*(BASE+bonus));
}
function allPts(){const o={};for(const n of H.players)o[n]=ptsFor(n);return o}
function syncPlayers(){
  let ch=false;
  for(const s of Object.values(PL)){if(s&&s.role==='player'&&s.name){const n=String(s.name).trim().slice(0,40);if(n&&!H.players.includes(n)){H.players.push(n);ch=true}}}
  for(const n of H.players)if(!(n in H.scores)){H.scores[n]=0;ch=true}
  if(ch){save();if(H.phase==='setup')renderHost();pub()}
}
function pub(){
  if(role!=='host')return;
  const q=H.qs[H.i],rv=H.phase==='reveal',live=q&&H.phase!=='setup'&&H.phase!=='end';
  T.publish({code:H.code,phase:H.phase,i:H.i,n:H.qs.length,rid:H.rid,q:live?{text:q.text,type:q.type,parts:q.parts,choices:q.type==='qa'?q.choices:[]}:null,items:H.items,answer:rv?answerText(q):'',max:live?maxPts(q):1,marks:rv?H.marks:{},pts:rv?allPts():{},deadline:H.phase==='question'?H.deadline:0,timer:H.timer|0,agreed:rv?H.agreed:null,scores:H.scores});
}
function startQ(i){
  H.i=i;H.rid=rid();H.marks={};H.agreed=null;H.deadline=(H.timer|0)>0?now()+(H.timer|0)*1000:0;
  const q=H.qs[i];
  H.items=q?.type==='consensus'?(q.choices.length?[...q.choices]:[...H.players]):q?.type==='rank'?shuffle(q.answers):[];
  H.phase=i>=H.qs.length?'end':'question';
  save();pub();renderHost();
}
function award(){
  const q=H.qs[H.i];
  for(const n of H.players)H.scores[n]=(H.scores[n]||0)+ptsFor(n,q);
}
function joinBox(small){
  if(!T.ok)return `<section class="card"><h3>One-screen mode</h3><p class="muted">Phones can’t connect because the game’s connection isn’t set up. Add players by name and tap who got it right.</p></section>`;
  return `<section class="card join"><h3>Join on your phone</h3><div class="code">${esc(H.code)}</div><div id="qr" class="qr"></div><p class="muted" style="overflow-wrap:anywhere">${esc(joinURL().replace(/^https?:\/\//,''))}</p>${small?'':'<button class="ghost" id="bCode" type="button">New game code</button>'}</section>`;
}
function drawQR(){const el=$('#qr');if(el&&window.QRCode){el.innerHTML='';try{new QRCode(el,{text:joinURL(),width:180,height:180,correctLevel:QRCode.CorrectLevel.M})}catch(e){}}}
function sheetLine(){
  const s=H.sheet||{};
  if(s.state==='loading')return '<p class="muted">Loading questions from the Google Sheet…</p>';
  if(s.state==='ok')return `<p class="muted">Loaded from the <a href="${SHEET_URL}">Google Sheet</a> at ${new Date(s.at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}.</p>`;
  if(s.state==='err')return `<p class="note">${esc(s.why)} Using the last copy I have. You can reload, or paste rows below.</p>`;
  return '';
}
let lastHostKey='';
function renderHost(){
  const key=[H.phase,H.rid].join('|'),same=key===lastHostKey;lastHostKey=key;
  drawHost();
  if(same)document.querySelectorAll('#app .pop').forEach(e=>e.classList.remove('pop'));
}
function drawHost(){
  if(role!=='host')return;
  setStatus();
  const app=$('#app');
  const hostNote='';
  if(H.phase==='setup'){
    const qs=H.qs,busy=H.sheet?.state==='loading';
    app.innerHTML=`<div class="grid two pop"><div class="grid">
      <section class="card"><h2>Players</h2><p class="muted">People who join on their phone show up here by themselves. Add anyone playing without a phone.</p>
        <div class="row" id="chips">${H.players.map((n,k)=>`<span class="chip">${esc(n)}<button data-del="${k}" aria-label="Remove ${esc(n)}">×</button></span>`).join('')||'<span class="muted">Nobody yet.</span>'}</div>
        <form class="row" id="fAdd" style="margin-top:12px"><input id="newName" placeholder="Name" style="flex:1 1 180px" maxlength="40"><button>Add player</button></form></section>
      <section class="card"><div class="row" style="justify-content:space-between"><h2>Questions (${qs.length})</h2><button id="bLoad" ${busy?'disabled':''}>${busy?'Loading…':'Reload from sheet'}</button></div>
        ${sheetLine()}
        <ol>${qs.map(q=>`<li>${esc(q.text)}${q.type==='consensus'?' <b>(Consensus)</b>':''}${q.type==='rank'?' <b>(Put in order)</b>':''}<br><span class="muted">${q.type==='consensus'?'Rank: '+esc((q.choices.length?q.choices:['player names']).join(', ')):'Answer: '+esc(answerText(q))}${q.type==='qa'&&q.choices.length?' · Pick from: '+esc(q.choices.join(', ')):''}</span></li>`).join('')}</ol>
        <details><summary class="muted">Paste rows instead</summary><p class="muted">Copy rows from the sheet (Question, Type, Acceptable Answer(s), Choices) and paste them here.</p><textarea id="paste" spellcheck="false">${esc(H.paste)}</textarea><button type="button" id="bPaste" style="margin-top:8px">Use pasted rows</button></details></section>
      </div>
      <aside class="grid">${joinBox()}<section class="card"><h2>Ready?</h2><p class="muted">${H.players.length} player${H.players.length==1?'':'s'}, ${qs.length} questions.</p>
        <label for="timer" style="display:block;font-weight:800;margin-bottom:6px">Seconds per question</label>
        <div class="row" style="margin-bottom:14px"><input id="timer" type="number" min="0" max="600" step="5" inputmode="numeric" value="${H.timer|0}" style="width:110px">${[30,60,90].map(v=>`<button type="button" class="ghost" data-t="${v}">${v}</button>`).join('')}</div>
        <p class="muted" style="margin-top:-6px">0 turns the timer off. Answers lock when time runs out. Right answers earn ${BASE} points plus up to ${BONUS} more for speed.</p>
        <button class="go big" id="bStart" ${qs.length&&!busy?'':'disabled'}>Start the game</button>
        ${Object.values(H.scores).some(Boolean)?'<p><button class="ghost" id="bZero" type="button">Reset scores</button></p>':''}${hostNote}</section></aside></div>`;
    app.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const n=H.players.splice(+b.dataset.del,1)[0];delete H.scores[n];save();pub();renderHost()});
    $('#fAdd').onsubmit=e=>{e.preventDefault();const n=$('#newName').value.trim().slice(0,40);if(n&&!H.players.includes(n)){H.players.push(n);H.scores[n]=H.scores[n]||0;save();pub()}renderHost();$('#newName').focus()};
    $('#bLoad').onclick=loadSheet;
    $('#paste').oninput=e=>{H.paste=e.target.value;save()};
    $('#bPaste').onclick=()=>{const q=toQs(table(H.paste));if(q.length){H.qs=q;H.sheet={state:'idle'};save();renderHost()}};
    $('#timer').oninput=e=>{H.timer=Math.max(0,Math.min(600,parseInt(e.target.value,10)||0));save()};
    app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{H.timer=+b.dataset.t;$('#timer').value=H.timer;save()});
    $('#bStart').onclick=()=>{for(const n of H.players)H.scores[n]=H.scores[n]||0;startQ(0)};
    drawQR();const bc=$('#bCode');if(bc)bc.onclick=()=>{T.ref?.remove().catch(()=>{});H.code=newCode();save();hostConnect();renderHost()};
    const z=$('#bZero');if(z)z.onclick=()=>{for(const n in H.scores)H.scores[n]=0;save();pub();renderHost()};
    return;
  }
  if(H.phase==='end'){
    const top=Object.entries(H.scores).sort((a,b)=>b[1]-a[1]);
    app.innerHTML=`<section class="hero pop"><h2>${top.length?esc(top[0][0])+' wins!':'Game over'}</h2><div class="card" style="width:min(520px,100%);text-align:left">${scoresHTML(H.scores)}</div>
      <div class="row"><button class="go" id="bAgain">Play again</button><button class="ghost" id="bSetup">Back to setup</button></div></section>`;
    $('#bAgain').onclick=()=>{for(const n in H.scores)H.scores[n]=0;startQ(0)};
    $('#bSetup').onclick=()=>{H.phase='setup';save();pub();loadSheet()};
    return;
  }
  const q=H.qs[H.i],cons=q.type==='consensus',rv=H.phase==='reveal';
  const chips=a=>`<div class="row">${a.map(x=>`<span class="chip" style="padding-right:14px">${esc(x)}</span>`).join('')}</div>`;
  let extra='';
  if(cons)extra=`<p class="muted">Choices to rank:</p>${chips(H.items)}`;
  else if(q.type==='rank')extra=`<p class="muted">Put these in order:</p>${chips(H.items)}`;
  else if(q.parts)extra=`<p class="muted">One answer for each:</p>${chips(q.parts)}`;
  else if(q.choices.length)extra=`<p class="muted">Pick one:</p>${chips(q.choices)}`;
  app.innerHTML=`<div class="grid two pop"><div class="grid">
    <section class="card"><div class="qnum">Question ${H.i+1} of ${H.qs.length}${cons?'<span class="tag">Consensus: everyone must agree</span>':''}</div>
      ${!rv&&H.deadline?`<div class="row clockrow"><div class="clock" id="clock"></div><button class="ghost" id="bMore" type="button">+15 seconds</button></div>`:''}
      <h2 class="qtext">${esc(q.text)}</h2>${extra}
      ${rv&&!cons?`<p class="muted">Answer</p><div class="answer">${esc(answerText(q))}</div>`:''}
      <div id="live"></div>
      <div class="row" style="margin-top:18px">${rv?`<button class="go big" id="bNext">${H.i+1<H.qs.length?'Give points & next question':'Give points & see final scores'}</button>`:`<button class="go big" id="bReveal">Reveal</button>`}
        <button class="ghost" id="bSkip">Skip</button><button class="ghost" id="bSetup">Setup</button></div>${hostNote}</section>
    </div><aside class="grid"><section class="card"><h3>Scores</h3>${scoresHTML(H.scores)}</section>${joinBox(true)}</aside></div>`;
  drawQR();
  if(rv)$('#bNext').onclick=()=>{award();startQ(H.i+1)};
  else $('#bReveal').onclick=()=>{
    const ans=curAnswers();
    if(cons){const v=Object.values(ans).map(a=>JSON.stringify(a));H.agreed=v.length>=2&&v.every(x=>x===v[0])}
    else for(const n of H.players)H.marks[n]=autoPoints(q,ans[n]);
    H.phase='reveal';save();pub();renderHost()};
  const bm=$('#bMore');if(bm)bm.onclick=()=>{H.deadline=Math.max(H.deadline,now())+15000;save();pub();renderHost()};
  $('#bSkip').onclick=()=>startQ(H.i+1);
  $('#bSetup').onclick=()=>{H.phase='setup';save();pub();loadSheet()};
  renderLive();
}
function renderLive(){
  setStatus();
  const el=$('#live');if(!el||role!=='host'||H.phase==='setup'||H.phase==='end')return;
  const q=H.qs[H.i],cons=q.type==='consensus',rv=H.phase==='reveal',ans=curAnswers(),mx=maxPts(q);
  const fmt=a=>Array.isArray(a)?a.map((x,k)=>`${q.parts?esc(q.parts[k])+': ':(k+1)+'. '}${esc(x)}`).join(' · '):esc(a);
  let h='';
  if(cons&&rv)h+=`<div class="row" style="margin-top:14px"><span class="cookie">${H.agreed?'Everyone agrees! Cookies all round.':'No agreement this time.'}</span><button class="mark ${H.agreed?'on':''}" id="bAgree">${H.agreed?'Agreed ✓':'Count as agreed'}</button></div>`;
  if(!rv&&H.players.length&&H.players.every(n=>n in ans))h+=`<p class="cookie">Everyone’s locked in!</p>`;
  if(!rv&&H.deadline&&!timeLeft(H.deadline))h+=`<p class="cookie">Time’s up! Answers are locked.</p>`;
  h+=`<div class="plist">${H.players.map(n=>{const has=n in ans,m=H.marks[n]|0,pt=rv?ptsFor(n):0;
    const btn=(q.type==='rank'?`${m} of ${mx} in place`:mx>1?`${m} of ${mx} right`:(m?'Right ✓':'Mark right'))+(rv&&!cons&&m?` +${pt}`:'')+(rv&&m&&!cons&&!exact(q,ans[n])&&has?' ≈':'');
    return `<div class="prow"><b>${esc(n)}</b><span class="a">${rv?(has?fmt(ans[n]):'<span class="muted">no answer on phone</span>'):(has?'✓ locked in':'<span class="muted">thinking…</span>')}</span>${rv&&!cons?`<button class="mark ${m?'on':''}" data-m="${esc(n)}" aria-label="Points for ${esc(n)}, tap to change">${btn}</button>`:''}</div>`}).join('')||'<p class="muted">Add players in Setup.</p>'}</div>`;
  if(rv&&!cons)h+=`<p class="muted">Tap to change who’s right.${Object.keys(ans).some(n=>H.marks[n]&&!exact(q,ans[n]))?' ≈ means close enough, not an exact match.':''}</p>`;
  el.innerHTML=h;
  el.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const n=b.dataset.m;H.marks[n]=((H.marks[n]|0)+1)%(mx+1);save();pub();renderLive()});
  const ag=$('#bAgree');if(ag)ag.onclick=()=>{H.agreed=!H.agreed;save();pub();renderLive()};
}

// ---------- player ----------
let drag=null,lastPlayerKey='';
const rankItems=()=>P.order.map((x,k)=>`<li tabindex="0" aria-label="${k+1}. ${esc(x)}. Use the up and down arrow keys to move."><span>${k+1}. ${esc(x)}</span><i aria-hidden="true"></i></li>`).join('');
function bindRank(app){
  const lis=[...app.querySelectorAll('.rank li')];
  // Reorder only the list in place, so the rest of the question doesn't redraw or flash.
  const move=(from,to)=>{const [x]=P.order.splice(from,1);P.order.splice(to,0,x);if(from!==to)P.touched=true;const ol=app.querySelector('.rank');ol.innerHTML=rankItems();bindRank(app);ol.children[to]?.focus({preventScroll:true})};
  lis.forEach((li,k)=>{
    li.addEventListener('pointerdown',e=>{if(e.button>0||drag)return;e.preventDefault();li.setPointerCapture?.(e.pointerId);
      const rects=lis.map(x=>x.getBoundingClientRect());
      drag={li,k,to:k,y0:e.clientY,rects,step:lis.length>1?rects[1].top-rects[0].top:rects[0].height};li.classList.add('dragging')});
    li.addEventListener('pointermove',e=>{if(!drag||drag.li!==li)return;
      const dy=e.clientY-drag.y0,r=drag.rects[k],cy=r.top+r.height/2+dy;let to=k;
      li.style.transform=`translateY(${dy}px)`;
      drag.rects.forEach((q,j)=>{const mid=q.top+q.height/2;if(j<k&&cy<mid)to=Math.min(to,j);if(j>k&&cy>mid)to=Math.max(to,j)});
      drag.to=to;
      lis.forEach((o,j)=>{if(j!==k)o.style.transform=j>k&&j<=to?`translateY(${-drag.step}px)`:j<k&&j>=to?`translateY(${drag.step}px)`:''})});
    const end=()=>{if(!drag||drag.li!==li)return;const {k:from,to}=drag;drag=null;move(from,to)};
    li.addEventListener('pointerup',end);li.addEventListener('pointercancel',end);
    li.onkeydown=e=>{const j=e.key==='ArrowUp'?k-1:e.key==='ArrowDown'?k+1:-1;if(j<0||j>=lis.length)return;e.preventDefault();move(k,j)};
  });
}
function playerJoin(){P.state=null;lastState='';T.join(P.code,s=>onState(s));sendPres()}
function sendPres(){if(role==='player'&&P.name&&P.code)T.setMe({role:'player',name:P.name,rid:P.rid||'',ans:P.ans??null,t:P.t||0})}
function onState(s){
  if(!s||typeof s!=='object')return;
  const str=JSON.stringify(s);if(str===lastState){setStatus();return}lastState=str;
  const items=Array.isArray(s.items)?s.items.map(String):[];
  if(s.rid!==P.rid){P.rid=s.rid;P.ans=null;P.t=0;P.touched=false;P.draft={};P.order=items;sendPres()}
  else if(JSON.stringify([...P.order].sort())!==JSON.stringify([...items].sort()))P.order=items;
  P.state=s;if(!drag)renderPlayer();
}
function renderPlayer(){
  setStatus();
  const app=$('#app'),s=P.state;
  if(!P.name){
    app.innerHTML=`<section class="hero pop">${icon}<h2>Join the game</h2><form class="grid" id="fName" style="width:min(420px,100%);gap:12px"><input id="pname" maxlength="30" placeholder="Your name" value="${esc(P.lastName||'')}" autocomplete="given-name"><input id="pcode" maxlength="4" placeholder="Game code (on the TV)" value="${esc(P.code)}" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em;font-weight:800"><button class="go big">Join</button></form>
      ${!T.ok?'<p class="note">This phone can’t reach the game. Ask the host to run it on one screen.</p>':''}</section>`;
    $('#fName').onsubmit=e=>{e.preventDefault();const n=cleanName($('#pname').value),c=$('#pcode').value.toUpperCase().replace(/[^A-Z]/g,'');if(n&&c.length===4){P.name=n;P.code=c;save();playerJoin();renderPlayer()}};
    return;
  }
  const head=`<p class="muted" style="color:inherit;opacity:.8">Playing as <b>${esc(P.name)}</b> in game <b>${esc(P.code)}</b> · <button class="ghost" id="bRename" style="min-height:36px;padding:4px 12px">change</button></p>`;
  let body;
  if(!s||s.phase==='setup')body=`<section class="hero pop">${icon}<h2>You’re in!</h2><p>Waiting for the host to start the game.</p>${s?`<div class="card" style="width:min(420px,100%);text-align:left">${scoresHTML(s.scores,P.name)}</div>`:''}</section>`;
  else if(s.phase==='end')body=`<section class="hero pop"><h2>Final scores</h2><div class="card" style="width:min(420px,100%);text-align:left">${scoresHTML(s.scores,P.name)}</div></section>`;
  else{
    const q=s.q||{},cons=q.type==='consensus',rv=s.phase==='reveal',rk=q.type==='rank',parts=Array.isArray(q.parts)?q.parts.map(String):null,ch=Array.isArray(q.choices)?q.choices.map(String):[];
    let inner='';const over=!rv&&s.deadline&&!timeLeft(s.deadline);
    if(rv){
      const m=s.marks?.[P.name]|0,mx=s.max|0||1,pt=s.pts?.[P.name]|0;
      inner=cons?`<p class="cookie">${s.agreed?`Everyone agreed! Cookie time. +${pt}`:'No agreement this time.'}</p>`
        :`<p class="muted">Answer</p><div class="answer"${rk?' style="font-size:clamp(22px,4vw,34px)"':''}>${esc(s.answer)}</div><p style="font-weight:800;font-size:20px">${m?(rk?`${m} of ${mx} in the right spot! +${pt}`:mx>1?`${m} of ${mx} right! +${pt}`:`You got it! +${pt}`):'Not this time.'}</p>`;
      inner+=`<h3 style="margin-top:16px">Scores</h3>${scoresHTML(s.scores,P.name)}`;
    }else if(over){
      const shown=Array.isArray(P.ans)?P.ans.join(' · '):P.ans;
      inner=`<p class="cookie">Time’s up!</p><p>${P.ans!=null?`Your answer: <b>${esc(shown)}</b>`:'No answer locked in.'}</p><p class="muted">Waiting for the host to reveal…</p>`;
    }else if(cons||rk){
      inner=!P.order.length?'<p class="muted">Waiting for the choices…</p>':`<p class="muted">Drag to put them in order${cons?', top = most':', top to bottom'}. ${P.ans?'<b>Locked in.</b> You can still change it.':''}</p>
        <ol class="rank">${rankItems()}</ol>
        <button class="go big" id="bLock">${P.ans?'Update my ranking':'Lock in my ranking'}</button>`;
    }else if(ch.length){
      inner=`<div class="grid" style="margin-top:8px">${ch.map((c,k)=>`<button class="${P.ans===c?'go':''} big" data-pick="${k}">${esc(c)}${P.ans===c?' ✓':''}</button>`).join('')}</div>${P.ans!=null?'<p class="muted">Locked in. Tap another to change.</p>':''}`;
    }else{
      const fields=parts?parts.map((p,k)=>`<label style="display:block;margin-top:10px"><span class="muted">${esc(p)}</span><input data-k="${k}" value="${esc(P.draft[k]??'')}" autocomplete="off" inputmode="text"></label>`).join('')
        :`<input data-k="0" placeholder="Your answer" value="${esc(P.draft[0]??'')}" autocomplete="off">`;
      const shown=Array.isArray(P.ans)?P.ans.join(' · '):P.ans;
      inner=`<form id="fAns">${fields}<div class="row" style="margin-top:12px"><button class="go big">${P.ans!=null?'Change answer':'Lock in'}</button>${P.ans!=null?`<span>Locked in: <b>${esc(shown)}</b></span>`:''}</div></form>`;
    }
    body=`<section class="card pop"><div class="qnum">Question ${(s.i|0)+1} of ${s.n|0}${cons?'<span class="tag">Consensus</span>':''}</div>${!rv&&!over&&s.deadline?'<div class="clock small" id="clock"></div>':''}<h2 class="qtext" style="font-size:clamp(24px,6vw,40px)">${esc(q.text)}</h2>${inner}</section>`;
  }
  const key=[P.name,s?.phase,s?.rid].join('|');
  app.innerHTML=head+(key===lastPlayerKey?body.replace(/\bpop\b/g,''):body);lastPlayerKey=key;
  $('#bRename').onclick=()=>{P.lastName=P.name;P.name='';P.state=null;try{localStorage.removeItem('fam-trivia-name')}catch(e){}T.leave();renderPlayer()};
  const f=$('#fAns');
  if(f){
    f.querySelectorAll('[data-k]').forEach(i=>i.oninput=()=>P.draft[i.dataset.k]=i.value);
    f.onsubmit=e=>{e.preventDefault();const v=[...f.querySelectorAll('[data-k]')].map(i=>i.value.trim().slice(0,100));
      if(v.some(Boolean)){P.ans=v.length>1?v:v[0];P.t=now();sendPres();renderPlayer()}};
  }
  app.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{P.ans=String(P.state.q.choices[+b.dataset.pick]);P.t=now();sendPres();renderPlayer()});
  bindRank(app);
  const lk=$('#bLock');if(lk)lk.onclick=()=>{P.ans=[...P.order];P.t=now();sendPres();renderPlayer()};
}

// ---------- boot ----------
function start(){
  try{const s=JSON.parse(localStorage.getItem('fam-trivia-host2')||'null');if(s&&typeof s==='object')H={...H,...s}}catch(e){}
  try{P.name=localStorage.getItem('fam-trivia-name')||'';if(!P.code)P.code=localStorage.getItem('fam-trivia-code')||'';role=localStorage.getItem('fam-trivia-role')||null}catch(e){}
  if(urlCode)role='player';
  if(!H.qs.length)H.qs=toQs(table(BACKUP));
  if(H.sheet?.state==='loading')H.sheet={state:'idle'};
  T.init();
  if(role==='host'){hostConnect();if(H.phase==='setup')loadSheet();else renderHost()}
  else{if(role==='player'&&P.name&&P.code)playerJoin();render()}
  setInterval(setStatus,3000);
  let wasOver=false;
  setInterval(()=>{
    const dl=role==='host'?(H.phase==='question'?H.deadline:0):(P.state?.phase==='question'?P.state.deadline:0);
    const el=$('#clock');
    if(!dl){wasOver=false;return}
    const left=timeLeft(dl),sec=Math.ceil(left/1000);
    if(el){el.textContent=left?`${sec}s`:'0s';el.classList.toggle('low',sec<=10)}
    const over=!left;
    if(over&&!wasOver){
      if(role==='player'&&P.ans==null&&P.state.q?.type==='rank'&&P.touched){P.ans=[...P.order];P.t=dl;sendPres()}
      else if(role==='player'&&P.ans==null&&!['consensus','rank'].includes(P.state.q?.type)&&!(P.state.q?.choices||[]).length){const n=Array.isArray(P.state.q?.parts)?P.state.q.parts.length:1,v=Array.from({length:n},(_,k)=>String(P.draft[k]||'').trim().slice(0,100));if(v.some(Boolean)){P.ans=v.length>1?v:v[0];P.t=dl;sendPres()}}
      if(role==='host')renderHost();else if(!drag)renderPlayer();
    }
    wasOver=over;
  },250);
}
start();
}
