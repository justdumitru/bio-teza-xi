/* Bio XI — aplicație de pregătire pentru teză. Vanilla JS, date din data.js (window.DATA). */
(() => {
'use strict';
const D = window.DATA || {items:[],concepts:[],drills:{},schemas:[],notes:[]};
const $app = document.getElementById('app');
const EXAM = new Date('2026-12-08T09:00:00');
const MODS = {nervos:'Sistemul nervos', senzorial:'Recepția senzorială', umoral:'Reglarea umorală', locomotor:'Locomotor (sem. II?)'};
const CORE = ['nervos','senzorial','umoral'];

/* ---------- utilitare ---------- */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuffle = a => { a = a.slice(); for (let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];} return a; };
const pick = a => a[Math.random()*a.length|0];
const norm = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const STOP = new Set('si sau de la in cu pe din al ale a ai un o care este sunt prin pentru spre catre fiecare sa se ce lui lor ei'.split(' '));
function fuzzy(user, target){
  const u = norm(user).split(' ').filter(Boolean);
  if (!u.length) return 0;
  const alts = String(target).split(/\s*[\/;]\s*|\s+sau\s+|\(|\)/).map(norm).filter(Boolean);
  let best = 0;
  for (const t of alts.length?alts:[norm(target)]){
    const tw = t.split(' ').filter(w => w.length>2 && !STOP.has(w));
    if (!tw.length) continue;
    const hit = tw.filter(w => u.some(x => x===w || (x.length>=4 && w.length>=4 && x.slice(0,5)===w.slice(0,5)))).length;
    best = Math.max(best, hit/tw.length);
  }
  return best;
}
const pill = m => m ? `<span class="pill ${m}">${esc(MODS[m]||m)}</span>` : '';
const img = f => f ? `<div class="imgwrap"><img loading="lazy" src="img/${esc(f)}" alt="schemă"></div>` : '';

const confirm2 = (btn, fn) => { if (btn.dataset.sure) return fn(); btn.dataset.sure = 1; const t = btn.textContent; btn.textContent = 'Sigur? Apasă din nou'; setTimeout(()=>{ delete btn.dataset.sure; btn.textContent = t; }, 3000); };
const toast = msg => { const d=document.createElement('div'); d.textContent=msg; d.style.cssText='position:fixed;left:50%;top:60px;transform:translateX(-50%);background:#f4f4f5;color:#000;padding:12px 16px;border-radius:14px;z-index:9;max-width:90%;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.7)'; document.body.appendChild(d); setTimeout(()=>d.remove(),6000); };
/* ---------- stocare ---------- */
const LS = {
  get(k, d){ try { return JSON.parse(localStorage.getItem('bio:'+k)) ?? d; } catch { return d; } },
  set(k, v){ try { localStorage.setItem('bio:'+k, JSON.stringify(v)); } catch {} }
};
let SRS = LS.get('srs', {});
const saveSRS = () => LS.set('srs', SRS);
const IV = [0, 3, 20, 120, 600, 1440, 2880]; // minute, cutii Leitner 0..6
function grade(id, g){ // g: 0 greșit, 1 greu, 2 știu
  const s = SRS[id] || {b:0,n:0,w:0};
  s.n++;
  if (g===0){ s.b = 1; s.w++; }
  else if (g===1){ s.b = Math.max(1, s.b); }
  else { s.b = Math.min(6, s.b+1); }
  s.d = Date.now() + IV[s.b]*60000*(g===1?0.5:1);
  SRS[id] = s; saveSRS();
  logActivity();
}
function logActivity(){ const k=new Date().toISOString().slice(0,10); const a=LS.get('act',{}); a[k]=(a[k]||0)+1; LS.set('act',a); }

/* ---------- carduri (toate exercițiile scurte devin carduri SRS) ---------- */
function buildCards(){
  const C = [];
  (D.concepts||[]).forEach((c,i) => C.push({id:'c:'+norm(c.term).replace(/ /g,'_'), kind:'Definiție', module:c.module,
    front:`<b>Definește:</b> ${esc(c.term)}<div class="mut small">+ dă un exemplu</div>`,
    answer:c.definition, back:`<div class="ans">${esc(c.definition)}</div>${c.example?`<div class="why"><b>Exemplu:</b> ${esc(c.example)}</div>`:''}`}));
  (D.schemas||[]).forEach(s => (s.labels||[]).filter(l=>l.sure!==false).forEach(l => C.push({id:`s:${s.image}:${l.mark}`, kind:'Schemă', module:s.module,
    front:`${img(s.image)}<b>${esc(s.title)}</b> — ce este <b>nr./litera ${esc(l.mark)}</b>?${l.sure==='probabil'?' <span class="pill">numerotare probabilă</span>':''}`,
    answer:l.name, back:`<div class="ans">${esc(l.mark)} – ${esc(l.name)}</div>${l.role?`<div class="why">Rol: ${esc(l.role)}</div>`:''}`})));
  Object.entries(D.organe||{}).forEach(([w,O]) => O.items.forEach(c => C.push({id:`o:${w}:${c.id}`, kind:'Schemă', module:'senzorial',
    front:`<b>${w==='ochi'?'👁 Ochiul':'👂 Urechea'}</b> — ce este și ce rol are: <b>${esc(c.name)}</b>?`, answer:c.role,
    back:`<div class="ans">${esc(c.role)}</div><div class="why">Unde: ${esc(c.part)}</div>`})));
  const dr = D.drills||{};
  (dr.adevarat_fals||[]).forEach((a,i) => C.push({id:'af:'+i, kind:'A/F', module:a.module, af:a,
    front:`<b>Adevărat sau fals?</b><br>${esc(a.statement)}`,
    back:`<div class="ans">${a.answer?'ADEVĂRAT':'FALS'}</div>${a.answer?'':`<div class="why"><b>Corect:</b> ${esc(a.corrected)}</div>`}`}));
  (dr.intrus||[]).forEach((x,i) => C.push({id:'in:'+i, kind:'Intrus', module:x.module,
    front:`<b>Găsește intrusul</b> și spune din ce fac parte ceilalți:<div class="chips">${shuffle(x.items).map(t=>`<span class="chip">${esc(t)}</span>`).join('')}</div>`,
    answer:x.answer, back:`<div class="ans">Intrus: ${esc(x.answer)}</div><div class="why">${esc(x.why)}<br><b>Ceilalți:</b> ${esc(x.category)}</div>`}));
  (dr.greseli||[]).forEach((x,i) => C.push({id:'gr:'+i, kind:'Greșeală', module:x.module,
    front:`<b>Găsește greșeala/greșelile și corectează:</b><br>${esc(x.sentence)}`,
    answer:x.corrected, back:`<div class="wrong">Greșit: ${esc((x.errors||[]).join(', '))}</div><div class="ans">${esc(x.corrected)}</div>`}));
  const AF = [['organ','Organul'],['receptors','Receptori (segment periferic)'],['stimulus','Stimul adecvat'],['conduction','Segment de conducere'],['central','Segment central (aria, lobul)']];
  (D.analizatori||[]).forEach((a,i) => AF.forEach(([k,lbl]) => C.push({id:`an:${i}:${k}`, kind:'Analizatori', module:'senzorial',
    front:`<b>${esc(a.name)}</b> — ${esc(lbl)}?`, answer:a[k], back:`<div class="ans">${esc(a[k])}</div>`})));
  [...(D.lessons||[]), ...((D.sprint||{}).lessons||[])].forEach(l => (l.quiz||[]).forEach((q,i) => C.push({id:`L:${l.id}:${i}`, kind:'Lecții', module:l.module, lesson:l.id,
    front:`<div class="mut small">${l.id[0]==='S'?'Sprint':'Lecția'} ${l.order}: ${esc(l.title)}</div>${esc(q.q)}${q.type==='mcq'?`<div class="small mut">${q.options.map((o,k)=>'ABCD'[k]+'. '+esc(o)).join('<br>')}</div>`:''}`,
    answer: q.type==='mcq'?q.options[q.answer]:q.answer, back:`<div class="ans">${esc(q.type==='mcq'?q.options[q.answer]:q.answer)}</div>${q.why?`<div class="why">${esc(q.why)}</div>`:''}`})));
  (dr.arc_reflex||[]).forEach((x,i) => C.push({id:'ar:'+i, kind:'Arc reflex', module:'nervos', front:esc(x.q), answer:x.answer, back:`<div class="ans">${esc(x.answer)}</div>`}));
  const mal = (dr.maladii||{});
  (mal.endocrine||[]).forEach((g,i) => {
    C.push({id:'eh:'+i, kind:'Hormoni', module:'umoral', front:`Ce hormoni secretă <b>${esc(g.gland)}</b>?`, answer:(g.hormones||[]).join(', '), back:`<div class="ans">${esc((g.hormones||[]).join(', '))}</div>`});
    if (g.hypo) C.push({id:'eo:'+i, kind:'Hormoni', module:'umoral', front:`<b>${esc(g.gland)}</b>: ce provoacă <b>hiposecreția</b>?`, answer:g.hypo, back:`<div class="ans">${esc(g.hypo)}</div>`});
    if (g.hyper) C.push({id:'er:'+i, kind:'Hormoni', module:'umoral', front:`<b>${esc(g.gland)}</b>: ce provoacă <b>hipersecreția</b>?`, answer:g.hyper, back:`<div class="ans">${esc(g.hyper)}</div>`});
  });
  const bySys = {};
  (mal.patogene||[]).forEach(m => (bySys[m.system] ||= []).push(m));
  Object.entries(bySys).forEach(([sys, arr]) => C.push({id:'mp:'+sys, kind:'Maladii', module: sys==='nervos'?'nervos':sys==='endocrin'?'umoral':'senzorial',
    front:`Numește <b>2 maladii provocate de agenți patogeni</b> — <b>${esc(sys)}</b> (+ agentul)`,
    answer:arr.map(m=>m.name).join(', '), back:`<table><tr><th>Maladie</th><th>Agent</th><th>Profilaxie</th></tr>${arr.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(m.agent)}</td><td>${esc(m.prevention)}</td></tr>`).join('')}</table>`}));
  (D.items||[]).forEach(it => (it.parts||[]).forEach((p,k) => {
    if (!p.answer) return;
    C.push({id:`i:${it.id}:${p.label||k}`, kind:'Bancă', module:it.module,
      front:`<div class="mut small">Item ${it.id} · ${esc(it.unit||'')}</div>${(it.images||[]).slice(0,1).map(img).join('')}<details><summary class="small">enunțul itemului</summary><div class="small">${esc(it.prompt)}</div></details><b>${esc(p.label?p.label+') ':'')}</b>${esc(p.q)}${p.options?`<div class="small mut">${p.options.map(esc).join('<br>')}</div>`:''}`,
      answer:p.answer, back:`<div class="ans">${esc(p.answer)}</div>${p.why?`<div class="why">${esc(p.why)}</div>`:''}`});
  }));
  return C;
}
const CARDS = buildCards();
const CARD = Object.fromEntries(CARDS.map(c => [c.id, c]));

/* ---------- router ---------- */
const routes = {};
function go(){
  const [r, ...args] = (location.hash.slice(1) || 'home').split('/');
  document.querySelectorAll('.bottom a').forEach(a => a.classList.toggle('on', a.dataset.nav === r || (r!=='home' && a.dataset.nav==='drill' && (DRILLS[r] || r==='organ'))));
  (routes[r] || routes.home)(...args.map(decodeURIComponent));
  $app.style.animation='none'; void $app.offsetWidth; $app.style.animation='';
  window.scrollTo(0,0);
  if (typeof stepBar==='function') stepBar();
}
window.addEventListener('hashchange', go);

/* ---------- countdown + timer ---------- */
function tick(){
  const ms = EXAM - Date.now();
  const el = document.getElementById('countdown');
  if (ms <= 0) { el.textContent = 'Succes la teză! 🍀'; return; }
  const h = Math.floor(ms/3.6e6), m = Math.floor(ms%3.6e6/6e4);
  el.textContent = `Teza în ${Math.floor(h/24)}z ${h%24}h ${m}m`;
}
setInterval(tick, 30000); tick();
const T = {end:0, mode:'work', iv:null};
const tb = document.getElementById('timerBtn'), tt = document.getElementById('timerTxt');
function beep(){ try{ const a=new (window.AudioContext||window.webkitAudioContext)(); [0,.25,.5].forEach(t=>{const o=a.createOscillator();o.frequency.value=880;o.connect(a.destination);o.start(a.currentTime+t);o.stop(a.currentTime+t+.15);}); }catch{} navigator.vibrate?.([200,100,200]); }
function timerLoop(){
  const left = Math.max(0, T.end - Date.now());
  tt.textContent = `${String(Math.floor(left/6e4)).padStart(2,'0')}:${String(Math.floor(left/1e3)%60).padStart(2,'0')}`;
  if (left <= 0){
    beep();
    if (T.step){ T.step=false; clearInterval(T.iv); T.iv=null; tb.className='timer-btn'; tt.textContent='25:00'; toast('⏰ Timpul pasului s-a terminat. Încheie ideea și apasă „Gata → pasul următor”.'); return; }
    T.mode = T.mode==='work'?'break':'work';
    T.end = Date.now() + (T.mode==='work'?25:5)*6e4;
    tb.className = 'timer-btn ' + (T.mode==='work'?'run':'brk');
    toast(T.mode==='break' ? 'Pauză 5 min: ridică-te, apă, uită-te la perete. Fără telefon. 🙂' : 'Gata pauza — încă 25 min de focus! 💪');
  }
}
tb.onclick = () => { T.step=false;
  if (T.iv){ clearInterval(T.iv); T.iv=null; tb.className='timer-btn'; tt.textContent='25:00'; return; }
  T.mode='work'; T.end = Date.now()+25*6e4; tb.className='timer-btn run'; T.iv=setInterval(timerLoop,1000); timerLoop();
};

/* ---------- ACASĂ + ROADMAP ---------- */
const LESSONS = (D.lessons||[]).slice().sort((a,b)=>a.order-b.order);
const LDONE = () => LS.get('lessons', {});
const localDay = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const SPRINT = D.sprint||{}; const SL = (SPRINT.lessons||[]).slice().sort((a,b)=>a.order-b.order);
const BLOCKS = (SPRINT.blocks||[]).map(b=>({day:b.day, name:b.name, lessons:[], extra:b.steps}));
const SX = () => LS.get('sprintx', {});
const curStep = () => { let n=0, of=BLOCKS.reduce((a,b)=>a+b.extra.length,0);
  for (const [bi,b] of BLOCKS.entries()) for (const [k,[r,t]] of b.extra.entries()){ n++; if (!stepDone(bi,k,r)){ const m=/\((\d+)′\)\s*$/.exec(t); return {bi,k,r,t,n,of,min:m?+m[1]:0}; } }
  return null; };
function startStepTimer(min){ T.mode='work'; T.step=true; T.end=Date.now()+min*6e4; tb.className='timer-btn run'; if (!T.iv) T.iv=setInterval(timerLoop,1000); timerLoop(); }
function stepBar(){
  document.getElementById('stepbar')?.remove(); document.body.classList.remove('hasbar');
  const cs = curStep(); if (!cs) return;
  const h = location.hash, target = '#'+cs.r;
  const on = /^lectie\//.test(cs.r) ? h==='#'+cs.r.split('/').slice(0,2).join('/')+'/gata' : (h===target || (cs.r.startsWith('sprint/') && h.startsWith(target)));
  if (!on) return;
  const bar = document.createElement('div'); bar.id='stepbar'; bar.className='stepbar';
  bar.innerHTML = `<span class="small">Pasul ${cs.n}/${cs.of}</span><button class="btn">✓ Gata → pasul următor</button>`;
  bar.querySelector('button').onclick = () => { const e=SX(); e[`${cs.bi}:${cs.k}`]=true; LS.set('sprintx',e); const nx=curStep(); if (nx){ if (nx.min) startStepTimer(nx.min); location.hash='#'+nx.r; } else if (location.hash==='#sprint/final') go(); else location.hash='#sprint/final'; };
  document.body.appendChild(bar); document.body.classList.add('hasbar');
}
const stepDone = (bi,k,r) => !!SX()[`${bi}:${k}`];
function stats(){
  const per = {nervos:[0,0], senzorial:[0,0], umoral:[0,0]};
  let due = 0; const now = Date.now();
  CARDS.forEach(c => { const s=SRS[c.id]; if (per[c.module]) { per[c.module][1]++; if (s && s.b>=3) per[c.module][0]++; } if (s && s.b>0 && s.d<=now) due++; });
  return {per, due};
}
function nextStep(due){
  const ld = LDONE();
  const cs = curStep(); if (cs) return {href:'#'+cs.r, label:`▶ ${cs.t.replace(/\s*\(\d+′\)\s*$/,'')}`, sub:`Pasul ${cs.n}/${cs.of}${cs.min?` · ${cs.min} min, pornește timerul`:''}`, min:cs.min};
  if (BLOCKS.length) return {href:'#sprint/final', label:'✅ Gata! Ultimul ecran înainte de școală', sub:'Nimic nou. Doar recapitularea finală.'};
  const nl = LESSONS.find(l => !ld[l.id]);
  if (due >= 15) return {href:'#repeta', label:`🔁 Repetă ${due} carduri scadente`, sub:'Memoria se consolidează exact acum — 5–8 min.'};
  if (nl) return {href:`#lectie/${nl.id}`, label:`▶ Lecția ${nl.order}: ${nl.title}`, sub:`${nl.minutes||12} min · citește → scrie în caiet → quiz`};
  if (due) return {href:'#repeta', label:`🔁 Repetă (${due})`, sub:'Toate lecțiile gata. Acum exersează.'};
  return {href:'#simulare', label:'📝 Teză simulată', sub:'Toate lecțiile gata — testează-te ca la teză.'};
}
routes.home = () => {
  const {per, due} = stats();
  const ld = LDONE();
  const nDone = LESSONS.filter(l=>ld[l.id]).length;
  const ns = nextStep(due);
  const today = localDay();
  const ex = SX();
  const lessonRow = id => { const l = LESSONS.find(x=>x.id===id); if (!l) return ''; const d = ld[id];
    return `<a class="step" style="text-decoration:none" href="#lectie/${id}"><span class="chk ${d?'y':''}">${d?'✓':''}</span><span class="ttl ${d?'done':''}">${l.order}. ${esc(l.title)}</span><i class="dot ${l.module}" title="${esc(MODS[l.module]||'')}"></i><span class="small mut">${d?`${d.score}/${d.total}`:(l.minutes||12)+'′'}</span></a>`; };
  const ms = Math.max(0, EXAM - Date.now()), H = Math.floor(ms/3.6e6);
  const mastered = Object.values(per).reduce((a,[x])=>a+x,0), totalC = Object.values(per).reduce((a,[,y])=>a+y,0);
  const blockDone = b => b.extra.every(([r],k)=>stepDone(BLOCKS.indexOf(b),k,r));
  $app.innerHTML = `
  <div class="hero"><div class="lbl">Teza · marți 8 dec · 9:00</div>
    <div class="cd"><div><b>${Math.floor(H/24)}</b><small>zile</small></div><div><b>${H%24}</b><small>ore</small></div><div><b>${Math.floor(ms%3.6e6/6e4)}</b><small>min</small></div></div>
    <a class="next" href="${ns.href}" id="heroNext"><div><div class="t">${esc(ns.label)}</div><div class="s">${esc(ns.sub)}</div></div><span class="go">→</span></a></div>
  <div class="stats"><a class="stat" href="#lectii"><b>${nDone}<span class="mut" style="font-size:15px">/${LESSONS.length}</span></b><small>lecții</small></a><a class="stat" href="#repeta"><b style="color:${due?'var(--warn)':'inherit'}">${due}</b><small>scadente</small></a><a class="stat" href="#repeta"><b>${totalC?Math.round(100*mastered/totalC):0}%</b><small>stăpânit</small></a></div>
  <h2>☀️ Planul de dimineață</h2><div class="small mut" style="margin:-4px 0 8px">Apasă butonul mare de sus: te duce pas cu pas, cu timer. <a href="#sprint">Ce și de ce →</a> · <a href="#sprint/fisa">Fișa sprint</a> · <a href="#sprint/test">Mini-teză</a></div>
  ${BLOCKS.map((b,bi)=>{ const dn = blockDone(b); return `<div class="card block ${b.day===today?'today':''} ${dn?'complete':''}"><div class="hd"><b>${esc(b.name)}</b>${dn?'<span class="tag ok">gata</span>':b.day===today?'<span class="tag">azi</span>':''}</div>
    ${b.lessons.map(lessonRow).join('')}
    ${b.extra.map(([r,t],k)=>{ const key=`${bi}:${k}`, d=stepDone(bi,k,r); return `<label class="step"><input type="checkbox" data-x="${key}" ${d?'checked':''}><a href="#${r}" style="flex:1;color:inherit;text-decoration:none" class="${d?'done':''}">${esc(t)}</a></label>`; }).join('')}</div>`; }).join('')}
  <details class="card"><summary><b>Restul aplicației</b> (după teză sau dacă îți rămâne timp)</summary>
  <div class="card focus"><div class="row" style="justify-content:space-between"><span class="ttl">🎯 Ochiul + urechea</span><span class="tag">~80% la teză</span></div><div class="small mut" style="margin:4px 0 8px">Schema cu componente + rolul fiecăreia.</div>
    <div class="row"><a class="btn warn" href="#fise/0-ochi-ureche">Răspunsul-model</a><a class="btn sec" href="#organ/ochi">👁 Ochiul</a><a class="btn sec" href="#organ/ureche">👂 Urechea</a></div></div>
  <div class="card mods"><div class="row" style="justify-content:space-between"><b>Progres pe module</b><a href="#metoda" class="small">Metoda →</a></div>
  ${Object.entries(per).map(([m,[a,b]])=>`<div class="m ${m}">${pill(m)}<span class="small mut">${a}/${b}</span><div class="prog"><i style="width:${b?Math.round(100*a/b):0}%"></i></div></div>`).join('')}</div>
  <h2>Toate exercițiile</h2>
  <div class="grid">${Object.entries(DRILLS).map(([k,v])=>`<a class="tile" href="#${k}"><span class="big">${v.icon}</span><b>${v.name}</b><small>${v.sub}</small></a>`).join('')}</div>
  <div class="card small"><b>Progresul</b> e salvat pe acest dispozitiv. Ca să-l muți pe telefon: <button class="btn sec" id="exp">Copiază codul</button> apoi pe celălalt dispozitiv <button class="btn sec" id="imp">Lipește codul</button>
    <textarea id="codeBox" style="display:none" placeholder="Lipește aici codul de progres și apasă din nou «Lipește codul»"></textarea>
    <div><a href="#" id="reset" class="mut">Resetează tot</a></div></div></details>`;
  const hn=document.getElementById('heroNext'); if (hn && ns.min) hn.onclick=()=>{ if (!T.step) startStepTimer(ns.min); };
  $app.querySelectorAll('[data-x]').forEach(cb => cb.onchange = () => { const e = SX(); e[cb.dataset.x] = cb.checked; LS.set('sprintx', e); routes.home(); });
  document.getElementById('reset').onclick = e => { e.preventDefault(); confirm2(e.target, () => { SRS = {}; saveSRS(); LS.set('lessons', {}); LS.set('extra', {}); LS.set('sprintx', {}); routes.home(); }); };
  const box = document.getElementById('codeBox');
  document.getElementById('exp').onclick = async () => {
    const dump = {}; for (let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if (k.startsWith('bio:')) dump[k]=localStorage.getItem(k); }
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(dump))));
    box.style.display='block'; box.value = code; box.select();
    try { await navigator.clipboard.writeText(code); toast('Cod copiat ✓ — lipește-l pe celălalt dispozitiv'); } catch { toast('Selectează și copiază codul din căsuță'); }
  };
  document.getElementById('imp').onclick = () => {
    if (box.style.display==='none' || !box.value.trim()){ box.style.display='block'; box.value=''; box.focus(); return; }
    try { const dump = JSON.parse(decodeURIComponent(escape(atob(box.value.trim())))); Object.entries(dump).forEach(([k,v])=>localStorage.setItem(k,v)); SRS = LS.get('srs', {}); toast('Progres importat ✓'); routes.home(); }
    catch { toast('Cod invalid'); }
  };
};

routes.lectii = () => { const ld = LDONE();
  $app.innerHTML = `<h1>📖 Lecții</h1><h2>⚡ Sprint: începe cu acestea</h2>
  ${SL.map(l=>{const d=ld[l.id]; return `<a class="tile" style="margin:8px 0" href="#lectie/${l.id}"><b>${d?'✅':'⬜'} S${l.order}. ${esc(l.title)}</b><small>${pill(l.module)} ${l.minutes||12} min${d?` · quiz ${d.score}/${d.total}`:''}</small></a>`;}).join('')}
  <h2>Toate lecțiile (aprofundare, dacă rămâne timp)</h2><p class="small mut">Fiecare: citește → caiet → quiz.</p>
  ${LESSONS.map(l=>{const d=ld[l.id]; return `<a class="tile" style="margin:8px 0" href="#lectie/${l.id}"><b>${d?'✅':'⬜'} ${l.order}. ${esc(l.title)}</b><small>${pill(l.module)} ${l.minutes||12} min${d?` · quiz ${d.score}/${d.total}`:''}</small></a>`;}).join('')}
  <a class="btn sec" href="#fise">Fișele complete (referință)</a> <a class="btn sec" href="#scheme">👁 Scheme</a>`; };

/* ---------- METODA ---------- */
routes.metoda = () => {
  $app.innerHTML = `<h1>Cum înveți (metoda)</h1>
  <div class="card md">
  <p><b>Problema:</b> nu poți face quiz-uri dacă nu știi materia, dar nici să citești fișe întregi „ca pe o poezie" nu merge: uiți tot până marți.</p>
  <p><b>Soluția: bucăți mici + test imediat.</b> Materia e împărțită în <b>14 lecții</b> de ~12 min, în ordinea în care aduc cele mai multe puncte. Fiecare lecție are 4 pași:</p>
  <ol>
  <li><b>Citește (4–5 min)</b> — o singură bucată mică, atent. Nu sublinia, nu reciti.</li>
  <li><b>Caiet (3 min)</b> — închizi ecranul și scrii/desenezi <b>din memorie</b> ce ți-a rămas. E cea mai eficientă metodă de memorare (retrieval / „blurting").</li>
  <li><b>Compară</b> — deschizi lecția și completezi cu <b>pixul roșu</b> ce ai uitat. Roșul e exact ce trebuie repetat.</li>
  <li><b>Quiz (3 min)</b> — 6–8 întrebări. Ce greșești intră automat în <b>Repetă</b>.</li>
  </ol>
  <p>După 2 lecții: <b>pauză 5 min</b> (fără telefon — apă, mișcare, uită-te la perete). După 4 lecții: <b>Repetă</b> 5–10 min (amestecă temele → se fixează mai bine).</p>
  <p><b>De ce merge:</b> testarea imediată (retrieval practice) + repetarea la intervale (spaced repetition) + somnul dintre zile sunt cele mai puternice 3 efecte demonstrate în psihologia învățării. Recititul dă doar <i>iluzia</i> că știi.</p>
  <p><b>Caietul:</b> nu copia fișele. Scrie doar ce ai uitat (roșu) + schemele desenate de mână. Marți dimineață reciteșți doar paginile roșii.</p>
  <p><b>Exercițiile</b> (Intrus, Greșeli, A/F, Comparații, Banca) vin <b>după</b> lecțiile modulului respectiv. Nu trebuie să le faci pe toate — fă câte 10 din fiecare format.</p>
  </div><a class="btn" href="#home">Înapoi la roadmap</a>`;
};

/* ---------- LECȚIE ---------- */
const lessonCardId = (l, i) => `L:${l.id}:${i}`;
routes.lectie = (id, step='citeste', pg='0') => {
  const POOL = /^S/.test(id) ? SL : LESSONS, isS = POOL===SL;
  const l = POOL.find(x=>x.id===id); if (!l) return routes.home();
  const pos = POOL.indexOf(l), next = POOL[pos+1];
  const steps = [['citeste','1 Citește'],['caiet','2 Caiet'],['quiz','3 Quiz'],['gata','4 Gata']];
  const head = `<div class="small mut">${isS?'⚡ Sprint':'Lecția'} ${l.order}/${POOL.length} ${pill(l.module)}</div><h1>${esc(l.title)}</h1>
    <div class="tabs">${steps.map(([k,t])=>`<a href="#lectie/${id}/${k}" class="${k===step?'on':''}">${t}</a>`).join('')}</div>`;
  if (step==='citeste' && isS){
    const parts = (l.learn_md||'').split(/\n(?=## )/).filter(x=>x.trim()), p = Math.min(+pg||0, parts.length-1), last = p>=parts.length-1;
    $app.innerHTML = `${head}${p===0?`<div class="why small">🎯 ${esc(l.why||'')}</div>`:''}<div class="small mut">Bucata ${p+1}/${parts.length}: ${/^## [AB]\./.test(parts[p]) ? 'citește ~2 min, apoi <b>închide ecranul și scrie tabelul în caiet din memorie</b>; verifici și mergi mai departe.' : 'citește atent ~2 min, apoi închide ochii și spune-ți-o în gând.'}</div><div class="card md">${md(parts[p])}</div>
      <div class="row">${p>0?`<a class="btn sec" href="#lectie/${id}/citeste/${p-1}">← Înapoi</a>`:''}<a class="btn" href="${last?`#lectie/${id}/caiet`:`#lectie/${id}/citeste/${p+1}`}">${last?'Am citit → scriu din memorie':`Mai departe (${p+2}/${parts.length}) →`}</a></div>`;
  } else if (step==='citeste'){
    $app.innerHTML = `${head}<div class="why small">🎯 ${esc(l.why||'')}</div><div class="card md">${(l.images||[]).map(img).join('')}${md(l.learn_md||'')}</div>
      <p class="small mut">Citește o dată, atent (4–5 min). Apoi închizi și scrii din memorie.</p><a class="btn" href="#lectie/${id}/caiet">Am citit → Caiet</a>`;
  } else if (step==='caiet'){
    $app.innerHTML = `${head}<div class="card"><div style="font-size:18px">✍️ ${esc(l.blurt||'Scrie în caiet tot ce ții minte din lecție.')}</div>
      <p class="small mut">Fără să te uiți! 3 minute. Apoi apasă „Compară" și completează cu roșu ce ai uitat.</p>
      <button class="btn sec" id="cmp">Compară cu lecția</button><div id="cmpBox"></div></div><a class="btn" href="#lectie/${id}/quiz">→ Quiz</a>`;
    document.getElementById('cmp').onclick = () => { document.getElementById('cmpBox').innerHTML = `<div class="md">${md(l.learn_md||'')}</div>`; document.getElementById('cmp').remove(); };
  } else if (step==='quiz'){
    const Q = l.quiz||[]; let i=0, sc=0;
    const show = () => {
      if (i>=Q.length){
        const ld = LDONE(); ld[id] = {score:sc, total:Q.length, ts:Date.now()}; LS.set('lessons', ld); logActivity();
        location.hash = `#lectie/${id}/gata`; return;
      }
      const q = Q[i];
      $app.innerHTML = `${head}<div class="prog"><i style="width:${100*i/Q.length}%"></i></div>${isS && i===0 && l.pre_quiz ? `<div class="card" style="border-color:var(--warn)">✍️ ${esc(l.pre_quiz)}</div>` : ''}<div class="card"><div class="small mut">${i+1}/${Q.length}</div><p style="font-size:17px">${esc(q.q)}</p>
        ${q.type==='mcq' ? q.options.map((o,k)=>`<button class="opt" data-k="${k}">${esc(o)}</button>`).join('') : `<textarea id="ua" placeholder="Răspunsul tău…"></textarea><button class="btn" id="sh">Verifică</button>`}
        <div id="fb"></div></div>`;
      const finish = ok => {
        if (ok) sc++; grade(lessonCardId(l,i), ok?2:0);
        const fb = document.getElementById('fb');
        fb.innerHTML += `<div class="ans">${esc(q.type==='mcq'?q.options[q.answer]:q.answer)}</div>${q.why?`<div class="why">${esc(q.why)}</div>`:''}`;
        nextBtn(fb, () => { i++; show(); });
      };
      if (q.type==='mcq') $app.querySelectorAll('.opt').forEach(b => b.onclick = () => {
        const ok = +b.dataset.k === q.answer; $app.querySelectorAll('.opt').forEach(x => { x.disabled=true; if (+x.dataset.k===q.answer) x.classList.add('ok'); });
        if (!ok) b.classList.add('bad'); finish(ok); });
      else document.getElementById('sh').onclick = () => {
        const f = fuzzy(document.getElementById('ua').value, q.answer);
        document.getElementById('sh').remove();
        const fb = document.getElementById('fb');
        fb.innerHTML = `<div class="ans">${esc(q.answer)}</div>${q.why?`<div class="why">${esc(q.why)}</div>`:''}<div class="small mut">Potrivire automată ${Math.round(f*100)}% — tu decizi:</div><div class="row"><button class="btn bad" data-g="0">Greșit</button><button class="btn ok" data-g="1">Corect</button></div>`;
        fb.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const ok = b.dataset.g==='1'; if (ok) sc++; grade(lessonCardId(l,i), ok?2:0); i++; show(); });
      };
    };
    show();
  } else {
    const d = LDONE()[id];
    $app.innerHTML = `${head}<div class="card"><div class="score">${d?`${d.score}/${d.total}`:'—'}</div>
      <p style="text-align:center" class="mut">${d && d.score/d.total>=0.75 ? 'Bravo! Greșelile intră în Repetă.' : 'Recitește lecția rapid (doar ce ai greșit) — greșelile intră în Repetă.'}</p></div>
      ${(l.drills||[]).length && !isS?`<div class="card"><b>Exersează (opțional, 5 min):</b><div class="row">${l.drills.filter(r=>DRILLS[r]).map(r=>`<a class="btn sec" href="#${r}">${DRILLS[r].icon} ${DRILLS[r].name}</a>`).join('')}</div></div>`:''}
      <div class="row"><a class="btn" href="#home">→ Următorul pas din plan</a>${next && !isS?`<a class="btn sec" href="#lectie/${next.id}">▶ ${isS?'Sprint':'Lecția'} ${next.order}: ${esc(next.title)}</a>`:''}<a class="btn sec" href="#lectie/${id}/quiz">Refă quiz-ul</a></div>
      <p class="small mut">${pos%2===1?'⏸ Acum: pauză 5 min, fără telefon.':''}</p>`;
  }
};

/* ---------- REPETĂ (SRS) ---------- */
let session = null;
routes.repeta = (filter) => {
  const kinds = [...new Set(CARDS.map(c=>c.kind))];
  const f = LS.get('rf2', {mods:CORE, xk:[]});
  if (!session || filter==='nou') {
    const now = Date.now();
    const ok = c => f.mods.includes(c.module||'nervos') && !f.xk.includes(c.kind);
    const due = CARDS.filter(c => ok(c) && SRS[c.id] && SRS[c.id].b>0 && SRS[c.id].d<=now).sort((a,b)=>SRS[a.id].d-SRS[b.id].d);
    const ld = LS.get('lessons', {});
    const unlocked = new Set((D.lessons||[]).filter(l=>ld[l.id]).map(l=>l.module));
    const fresh = shuffle(CARDS.filter(c => ok(c) && !SRS[c.id] && (c.lesson ? ld[c.lesson] : (!(D.lessons||[]).length || unlocked.has(c.module)))));
    session = {q:[...due, ...fresh].slice(0, 25).map(c=>c.id), i:0, right:0};
  }
  const html = `
  <h1>🔁 Repetă</h1>
  <details class="card"><summary>Filtre (${f.mods.length} module, ${kinds.length-f.xk.length}/${kinds.length} tipuri)</summary>
    <div class="chips">${Object.entries(MODS).map(([k,v])=>`<label class="chip"><input type="checkbox" data-m="${k}" ${f.mods.includes(k)?'checked':''}> ${v}</label>`).join('')}</div>
    <div class="chips">${kinds.map(k=>`<label class="chip"><input type="checkbox" data-k="${esc(k)}" ${f.xk.includes(k)?'':'checked'}> ${esc(k)}</label>`).join('')}</div>
    <button class="btn" id="applyF">Aplică</button></details>
  <div id="rv"></div>`;
  $app.innerHTML = html;
  document.getElementById('applyF').onclick = () => {
    LS.set('rf2', {mods:[...$app.querySelectorAll('[data-m]:checked')].map(x=>x.dataset.m), xk:[...$app.querySelectorAll('[data-k]:not(:checked)')].map(x=>x.dataset.k)});
    session = null; routes.repeta('nou');
  };
  showCard();
};
function showCard(){
  const rv = document.getElementById('rv');
  if (!session.q.length){ rv.innerHTML = `<div class="card">Nimic de repetat acum. Repetă se umple pe măsură ce termini lecții (cardurile noi apar doar din modulele începute). <a href="#home">Mergi la roadmap →</a></div>`; return; }
  if (session.i >= session.q.length){
    rv.innerHTML = `<div class="card"><div class="score">${session.right}/${session.q.length}</div><p class="mut" style="text-align:center">Sesiune gata. Cardurile greșite revin în câteva minute.</p><a class="btn" href="#repeta/nou" onclick="setTimeout(()=>dispatchEvent(new HashChangeEvent('hashchange')),0)">Încă o sesiune</a></div>`;
    session = null; return;
  }
  const c = CARD[session.q[session.i]];
  const s = SRS[c.id];
  rv.innerHTML = `<div class="prog"><i style="width:${100*session.i/session.q.length}%"></i></div>
  <div class="card flash"><div class="row"><span class="pill">${esc(c.kind)}</span>${pill(c.module)}${s?`<span class="pill">cutia ${s.b}</span>`:'<span class="pill">nou</span>'}</div>
    <div>${c.front}</div>
    ${c.af ? `<div class="row"><button class="btn sec" data-af="1">Adevărat</button><button class="btn sec" data-af="0">Fals</button></div>` : `<textarea id="ua" placeholder="Scrie răspunsul din memorie (chiar și parțial)…"></textarea>`}
    <div class="row"><button class="btn" id="show">Arată răspunsul</button></div>
    <div id="back"></div></div>`;
  const reveal = (auto) => {
    const ua = document.getElementById('ua')?.value || '';
    let hint = '';
    if (auto !== undefined) hint = auto ? '<div class="ans">✅ Corect</div>' : '<div class="wrong">❌ Greșit</div>';
    else if (ua && c.answer) { const f = fuzzy(ua, c.answer); hint = `<div class="small mut">Potrivire automată: ${Math.round(f*100)}% (orientativ — decide tu)</div>`; }
    document.getElementById('back').innerHTML = `${hint}${c.back}
      <div class="row"><button class="btn bad" data-g="0">Nu știam</button><button class="btn warn" data-g="1">Greu / parțial</button><button class="btn ok" data-g="2">Știam</button></div>`;
    document.getElementById('show').remove();
    document.querySelectorAll('[data-af]').forEach(b=>b.disabled=true);
    document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      const g = +b.dataset.g; grade(c.id, g); if (g===2) session.right++;
      if (g===0) session.q.splice(Math.min(session.q.length, session.i+5), 0, c.id); // revine în aceeași sesiune
      session.i++; showCard();
    });
  };
  document.getElementById('show').onclick = () => reveal();
  document.querySelectorAll('[data-af]').forEach(b => b.onclick = () => reveal((b.dataset.af==='1') === !!c.af.answer));
  document.getElementById('ua')?.focus();
}

/* ---------- SCHEME ---------- */
routes.scheme = (idx) => {
  const S = D.schemas||[];
  if (idx === undefined){
    const groups = {};
    S.forEach((s,i)=> { if (s.labels?.some(l=>l.sure!==false)) (groups[s.module] ||= []).push([s,i]); });
    $app.innerHTML = `<h1>👁 Scheme</h1><p class="mut small">Teza: 2 imagini cu analizatori — scrii denumirea fiecărei cifre + rolul. Exersează până nu mai greșești nimic. <a href="#scheme/mix">Amestecă toate (analizatori)</a></p>` +
      Object.entries(groups).map(([m,arr])=>`<h2>${pill(m)}</h2><div class="grid">${arr.map(([s,i])=>{
        const sl = s.labels.filter(l=>l.sure!==false); const known = sl.filter(l=>SRS[`s:${s.image}:${l.mark}`]?.b>=3).length;
        return `<a class="tile" href="#scheme/${i}"><b>${esc(s.title)}</b><small>${known}/${sl.length} stăpânite</small><div class="prog"><i style="width:${100*known/sl.length}%"></i></div></a>`;}).join('')}</div>`).join('');
    return;
  }
  const list = idx==='mix' ? (()=>{ const seen=new Set(); return shuffle(S.filter(s=>s.module==='senzorial' && s.labels.filter(l=>l.sure!==false).length>=3)).filter(s=>!seen.has(s.title)&&seen.add(s.title)).slice(0,2); })() : [S[+idx]];
  let mode = LS.get('schemaMode','scrie');
  const render = () => {
    $app.innerHTML = `<h1>${idx==='mix'?'Mix: 2 analizatori (ca la teză)':esc(list[0].title)}</h1>
    <div class="tabs"><a href="#" data-mode="scrie" class="${mode==='scrie'?'on':''}">✍️ Scrie</a><a href="#" data-mode="alege" class="${mode==='alege'?'on':''}">☑️ Alege</a><a href="#" data-mode="invata" class="${mode==='invata'?'on':''}">📖 Învață</a></div>
    ${list.map((s,si)=>`<div class="card">${img(s.image)}<b>${esc(s.title)}</b>
      ${shuffle(s.labels.filter(l=>mode==='invata'||l.sure!==false)).map(l=>{
        const id=`${si}_${esc(l.mark)}`;
        if (mode==='invata') return `<div class="step"><b>${esc(l.mark)}</b><div><b>${esc(l.name)}</b>${l.sure===false?' <span class="pill">neconfirmat în barem</span>':''}<div class="small mut">${esc(l.role||'')}</div></div></div>`;
        if (mode==='alege'){ const opts = shuffle([l.name, ...shuffle(s.labels.filter(x=>x.name!==l.name)).slice(0,3).map(x=>x.name)]);
          return `<div class="step"><b>${esc(l.mark)}</b><div style="flex:1">${opts.map(o=>`<button class="opt" data-q="${id}" data-ok="${o===l.name?1:0}">${esc(o)}</button>`).join('')}<div class="small mut" id="r${id}"></div></div></div>`; }
        return `<div class="step"><b style="min-width:24px">${esc(l.mark)}</b>${l.sure==='probabil'?'<span class="pill" title="numerotare dedusă din imagine, nu din barem">?</span>':''}<div style="flex:1"><input type="text" data-in="${id}" data-name="${esc(l.name)}" data-role="${esc(l.role||'')}" data-card="s:${esc(s.image)}:${esc(l.mark)}" placeholder="denumirea…"><div class="small" id="r${id}"></div></div></div>`;
      }).join('')}</div>`).join('')}
    ${mode==='scrie'?'<button class="btn" id="check">Verifică</button>':''} <a class="btn warn" href="#scheme/${idx}" id="again">🔄 Resetează</a> <a class="btn sec" href="#scheme">Înapoi</a>`;
    $app.querySelectorAll('[data-mode]').forEach(a=>a.onclick=e=>{e.preventDefault();mode=a.dataset.mode;LS.set('schemaMode',mode);render();});
    document.getElementById('again').onclick = e => { e.preventDefault(); render(); };
    $app.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
      const q=b.dataset.q; $app.querySelectorAll(`[data-q="${q}"]`).forEach(x=>{x.disabled=true; if(x.dataset.ok==='1') x.classList.add('ok');});
      if (b.dataset.ok!=='1') b.classList.add('bad');
    });
    const ck = document.getElementById('check');
    if (ck) ck.onclick = () => {
      let ok=0, n=0;
      $app.querySelectorAll('[data-in]').forEach(inp => {
        n++; const f = fuzzy(inp.value, inp.dataset.name); const good = f>=0.6;
        if (good) ok++;
        grade(inp.dataset.card, good?2:0);
        document.getElementById('r'+inp.dataset.in).innerHTML = `${good?'✅':'❌'} <b>${esc(inp.dataset.name)}</b> <span class="mut">— ${esc(inp.dataset.role)}</span>`;
        inp.style.borderColor = good?'var(--ok)':'var(--bad)';
      });
      ck.outerHTML = `<div class="score">${ok}/${n}</div>`;
    };
  };
  render();
};

/* ---------- SCHEME DESENATE: ochi + ureche, numerotare nouă la fiecare reset ---------- */
const PT = (cx,cy,r,a) => [cx + r*Math.cos(a*Math.PI/180), cy + r*Math.sin(a*Math.PI/180)];
const ARC = (cx,cy,r,a1,a2) => { const [x1,y1]=PT(cx,cy,r,a1), [x2,y2]=PT(cx,cy,r,a2); return `M${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${a2-a1>180?1:0} 1 ${x2.toFixed(1)},${y2.toFixed(1)}`; };
const SPIRAL = (cx,cy,r0,r1,turns) => { let d=''; for (let i=0;i<=120;i++){ const t=i/120, a=-90+360*turns*t, r=r0+(r1-r0)*t, [x,y]=PT(cx,cy,r,a); d+=(i?'L':'M')+x.toFixed(1)+','+y.toFixed(1); } return d; };
const DRAW = {
  ochi: { W:760, H:420, split:340, x0:122, x1:668,
    anchors:{sclerotica:PT(380,205,138,50), coroida:PT(380,205,129,-45), retina:PT(380,205,122,-80), corneea:[226,168], camera_ant:[246,240], iris:[275,145], pupila:[268,205], cristalin:[292,214], corp_ciliar:[293,288], ligamente:[292,152], vitros:[390,235], pata_galbena:[499,199], pata_oarba:[490,250], nerv_optic:[590,268], muschi:[405,390]},
    svg: () => `
      <circle cx="380" cy="205" r="120" fill="#e3edf6"/>
      <path d="M258.3,129 Q170,205 258.3,281 L282,281 L282,129 Z" fill="#cfe7fa"/>
      <path d="${ARC(380,205,122,-118,17)}" stroke="#f0a34e" stroke-width="6" fill="none"/>
      <path d="${ARC(380,205,122,27,118)}" stroke="#f0a34e" stroke-width="6" fill="none"/>
      <path d="${ARC(380,205,129,-132,132)}" stroke="#7b2b2b" stroke-width="7" fill="none"/>
      <path d="${ARC(380,205,138,-148,148)}" stroke="#f4f0e8" stroke-width="10" fill="none"/>
      <path d="${ARC(380,205,143.5,-148,148)}" stroke="#8d8273" stroke-width="1.5" fill="none"/>
      <path d="${ARC(380,205,132.5,-148,148)}" stroke="#8d8273" stroke-width=".8" fill="none" opacity=".5"/>
      <path d="M258.3,129 Q170,205 258.3,281" stroke="#7fb8e0" stroke-width="5" fill="none"/>
      <polygon points="300,102 276,116 290,142 306,126" fill="#8e3535"/><polygon points="300,308 276,294 290,268 306,284" fill="#8e3535"/>
      <g stroke="#a07050" stroke-width="1.2"><path d="M291,140 L284.5,167.4 M297,134 L290,165 M303,128 L295.5,167.4 M291,270 L284.5,242.6 M297,276 L290,245 M303,282 L295.5,242.6"/></g>
      <ellipse cx="290" cy="205" rx="16" ry="40" fill="#f8f4d8" stroke="#c4b062" stroke-width="1.5"/>
      <path d="M281,117 L268,177 M281,293 L268,233" stroke="#3f6ea8" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="499" cy="199" rx="3.5" ry="8" fill="#e8b400"/>
      <path d="M492,238 L620,248 L616,290 L484,262 Z" fill="#f3d58a" stroke="#b89b4c" stroke-width="1.5"/>
      <path d="M498,252 L617,268" stroke="#c0504d" stroke-width="1.6"/>
      <path d="M312.6,331.7 L355.1,346.3 L440,405 L402,412 Z" fill="#c9665f" stroke="#8e3b36" stroke-width="1.2"/>`},
  ureche: { W:760, H:420, split:400, x0:32, x1:752,
    anchors:{pavilion:[112,150], conduct:[270,214], timpan:[368,226], ciocanas:[378,193], nicovala:[410,163], scarita:[432,201], trompa:[470,330], cohlee:[528,272], canale:[492,93], nerv:[640,212], casa:[395,256], fer_ovala:[455,189], fer_rotunda:[460,238], vestibul:[490,203]},
    svg: () => `
      <rect x="183" y="50" width="535" height="340" rx="34" fill="#efe9dd"/>
      <path d="M178,70 C120,58 72,110 78,180 C82,240 112,268 120,318 C126,352 162,360 172,332 C178,312 178,290 182,270 L182,150 C182,115 195,74 178,70 Z" fill="#f3c9a8" stroke="#b8876a" stroke-width="2"/>
      <path d="M168,92 C125,88 100,130 104,180 C108,225 130,250 140,280" stroke="#c9967a" stroke-width="3" fill="none"/>
      <path d="M182,178 C260,184 310,188 362,190 L372,242 C310,238 260,240 182,248 Z" fill="#f6d7c3" stroke="#c9a089" stroke-width="1.5"/>
      <path d="M374,150 C400,135 440,138 455,160 L458,262 C440,275 400,275 378,262 Z" fill="#fff7e3" stroke="#c8b98f" stroke-width="1.5"/>
      <path d="M415,266 L440,266 L530,392 L505,402 Z" fill="#f6d7c3" stroke="#c9a089" stroke-width="1.5"/>
      <path d="M362,188 L373,244" stroke="#b5473f" stroke-width="4" stroke-linecap="round"/>
      <g fill="#e7d39b" stroke="#8f7a3e" stroke-width="1.5">
        <path d="M388,172 L368,214" stroke-width="5" stroke-linecap="round"/><circle cx="390" cy="165" r="9"/>
        <path d="M411,168 L416,198" stroke-width="5" stroke-linecap="round"/><circle cx="409" cy="162" r="9"/>
        <path d="M416,199 L450,189 M416,203 L450,213" fill="none" stroke-width="3.5"/><path d="M452,185 L452,217" stroke-width="5"/></g>
      <path d="M456,226 L486,236 L486,256 L456,250 Z" fill="#cfe3f5"/>
      <path d="M456,228 Q464,238 456,248" stroke="#4f79a8" stroke-width="3" fill="none"/>
      <g fill="none"><ellipse cx="492" cy="132" rx="22" ry="40" stroke="#4f79a8" stroke-width="12"/><ellipse cx="528" cy="150" rx="38" ry="20" stroke="#4f79a8" stroke-width="12"/>
        <ellipse cx="492" cy="132" rx="22" ry="40" stroke="#cfe3f5" stroke-width="8"/><ellipse cx="528" cy="150" rx="38" ry="20" stroke="#cfe3f5" stroke-width="8"/></g>
      <ellipse cx="492" cy="200" rx="26" ry="22" fill="#cfe3f5" stroke="#4f79a8" stroke-width="2"/>
      <circle cx="522" cy="264" r="40" fill="#cfe3f5" stroke="#4f79a8" stroke-width="2"/>
      <path d="${SPIRAL(522,264,34,5,2.6)}" stroke="#4f79a8" stroke-width="2" fill="none"/>
      <path d="M515,188 C570,190 600,200 705,196 L705,222 C620,226 585,248 556,258 L548,240 C568,226 556,210 515,210 Z" fill="#f3d58a" stroke="#b89b4c" stroke-width="1.5"/>`},
};
function organSVG(which, nums, flip, bw){
  const G = DRAW[which], W = G.W, H = G.H;
  const pts = Object.entries(nums).map(([id,n]) => { let [x,y] = G.anchors[id]; if (flip) x = W - x; return {id, n, x, y, left: x < (flip ? W - G.split : G.split)}; });
  const place = arr => { arr.sort((a,b)=>a.y-b.y); arr.forEach((p,i)=>{ p.ly = Math.max(p.y, i ? arr[i-1].ly + 32 : 18); }); for (let i=arr.length-1;i>=0;i--){ const lim = i===arr.length-1 ? H-14 : arr[i+1].ly-32; if (arr[i].ly > lim) arr[i].ly = lim; } };
  const L = pts.filter(p=>p.left), R = pts.filter(p=>!p.left); place(L); place(R);
  const X0 = flip ? W-G.x1 : G.x0, X1 = flip ? W-G.x0 : G.x1;
  const lab = p => { const cx = p.left ? X0+16 : X1-16, ex = p.left ? cx+14 : cx-14;
    return `<line x1="${p.x}" y1="${p.y}" x2="${ex}" y2="${p.ly}" stroke="#111" stroke-width="1.1"/><circle cx="${p.x}" cy="${p.y}" r="2.4" fill="#111"/>
      <circle cx="${cx}" cy="${p.ly}" r="14" fill="#fff" stroke="#111" stroke-width="1.6"/><text x="${cx}" y="${p.ly+5.5}" text-anchor="middle" font-size="16" font-weight="700" font-family="system-ui,sans-serif" fill="#111">${p.n}</text>`; };
  return `<svg viewBox="${X0-2} 0 ${X1-X0+4} ${H}" class="osvg ${which}" role="img" aria-label="schemă ${which}"><rect x="${X0-2}" width="${X1-X0+4}" height="${H}" fill="#fff"/>
    <g ${flip?`transform="translate(${W},0) scale(-1,1)"`:''} ${bw?'style="filter:grayscale(1) contrast(1.15)"':''}>${G.svg()}</g>${pts.map(lab).join('')}</svg>`;
}
routes.organ = (which, mode) => {
  if (!DRAW[which] || !(D.organe||{})[which]) which = 'ochi';
  const O = D.organe[which];
  const st = Object.assign({grp:'esential', roles:false, bw:false, mode:'scrie'}, LS.get('organSt', {}));
  const save = () => LS.set('organSt', st);
  if (mode==='invata' || mode==='scrie'){ st.mode = mode; st.grp = 'esential'; if (mode==='scrie') st.roles = (which==='ureche'); save(); }
  const ids = O.items.map(c=>c.id);
  let V = {flip:false, order: ids.slice()};
  const fresh = () => { V = {flip: Math.random() < .5, order: shuffle(ids)}; };
  fresh();
  const GUIDE = which==='ureche' ? `<div class="card"><b>🧭 Drumul sunetului (învață-l ca pe o poveste)</b>
    <p class="small">pavilion → conduct auditiv → <b>timpan</b> → ciocănaș → nicovală → scăriță → fereastra ovală → lichidul din <b>cohlee</b> → organul Corti (receptori) → <b>nervul vestibulo-cohlear</b> → <b>lobul temporal</b> (aici „auzim”).</p>
    <p class="small"><b>Truc:</b> urechea <b>externă ADUNĂ</b> sunetul (aer) · <b>medie AMPLIFICĂ</b> (oscioare) · <b>internă TRANSFORMĂ</b> (lichid + receptori) vibrația în impuls nervos. Plus echilibrul: canalele semicirculare.</p>
    <p class="small mut">Cum lucrezi: citește o secțiune → acoperă cu mâna textul → spune cu voce tare numele + rolul → treci mai departe. Numerele de pe desen sunt în ordinea drumului.</p></div>` : '';
  const render = () => {
    const learnOrd = st.mode==='invata' && which==='ureche';
    if (learnOrd) V = {flip:false, order: ids.slice()};
    const comps = O.items.filter(c => st.grp==='toate' || c.group==='esential');
    const nums = {}; V.order.filter(id => comps.some(c=>c.id===id)).forEach((id,i) => nums[id] = i+1);
    const rows = comps.slice().sort((a,b)=>nums[a.id]-nums[b.id]);
    const nE = O.items.filter(c=>c.group==='esential').length;
    $app.innerHTML = `<h1>${O.icon} ${esc(O.title)}</h1>
      <div class="tabs"><a href="#organ/ochi" class="${which==='ochi'?'on':''}">👁 Ochiul</a><a href="#organ/ureche" class="${which==='ureche'?'on':''}">👂 Urechea</a></div>
      <div class="tabs"><a href="#" data-k="grp" data-v="esential" class="${st.grp==='esential'?'on':''}">⭐ Esențiale (${nE})</a><a href="#" data-k="grp" data-v="toate" class="${st.grp==='toate'?'on':''}">Toate (${O.items.length})</a>
        <a href="#" data-k="mode" data-v="scrie" class="${st.mode==='scrie'?'on':''}">✍️ Scrie</a><a href="#" data-k="mode" data-v="invata" class="${st.mode==='invata'?'on':''}">📖 Învață</a></div>
      <div class="row small"><label class="row" style="gap:6px"><input type="checkbox" id="oRoles" ${st.roles?'checked':''}> scriu și rolul</label><label class="row" style="gap:6px;margin-left:10px"><input type="checkbox" id="oBw" ${st.bw?'checked':''}> alb-negru (ca la xerox)</label></div>
      <div class="imgwrap oscroll">${organSVG(which, nums, V.flip, st.bw)}</div>
      ${learnOrd ? GUIDE : '<button class="btn warn" id="oNew">🔄 Schemă nouă (alte numere)</button>'}
      <div class="card">${rows.map(c => {
        const n = nums[c.id], ex = c.group==='extra' ? ' <span class="pill">suplimentar</span>' : '';
        if (learnOrd){ const prev = rows[rows.indexOf(c)-1], hd = (!prev || prev.part.split(' (')[0]!==c.part.split(' (')[0]) ? `<h3 style="margin:14px 0 4px">${esc(c.part.split(' (')[0].replace(/^./,x=>x.toUpperCase()))}</h3>` : '';
          return hd + `<div class="step"><b style="min-width:26px">${n}</b><div><b>${esc(c.name)}</b>${ex}<div class="small"><b>Rol:</b> ${esc(c.role)}</div>${c.how?`<div class="small mut">💡 ${esc(c.how)}</div>`:''}</div></div>`; }
        if (st.mode==='invata') return `<div class="step"><b style="min-width:26px">${n}</b><div><b>${esc(c.name)}</b>${ex}<div class="small mut">${esc(c.part)}</div><div class="small">${esc(c.role)}</div></div></div>`;
        return `<div class="step" style="align-items:flex-start"><b style="min-width:26px;margin-top:10px">${n}</b><div style="flex:1"><input type="text" data-o="${c.id}" placeholder="denumirea…" autocomplete="off">${st.roles?`<input type="text" data-or="${c.id}" placeholder="rolul…" autocomplete="off" style="margin-top:6px">`:''}<div class="small" id="or_${c.id}"></div></div></div>`;
      }).join('')}</div>
      ${st.mode==='scrie'?'<button class="btn" id="oCheck">Verifică</button>':''}${learnOrd?'<button class="btn" id="oGoW">Le știu → ✍️ Scrie din memorie (numere amestecate)</button>':''}
      <p class="small mut">Fiecare „Schemă nouă” schimbă numerotarea și uneori întoarce desenul (oglindă), ca să înveți <b>structura</b>, nu cifrele. ${which==='ochi'?'Schema din bancă: <a href="#scheme/'+(D.schemas||[]).findIndex(x=>x.image==='EX_p7_0.png')+'">globul ocular</a>.':'Schema din bancă: <a href="#scheme/'+(D.schemas||[]).findIndex(x=>x.image==='A_p17_0.png')+'">urechea</a>.'}</p>`;
    $app.querySelectorAll('[data-k]').forEach(a => a.onclick = e => { e.preventDefault(); st[a.dataset.k] = a.dataset.v; save(); render(); });
    document.getElementById('oRoles').onchange = e => { st.roles = e.target.checked; save(); render(); };
    document.getElementById('oBw').onchange = e => { st.bw = e.target.checked; save(); render(); };
    const gw = document.getElementById('oGoW'); if (gw) gw.onclick = e => { e.preventDefault(); st.mode='scrie'; st.roles=true; save(); fresh(); render(); window.scrollTo(0,0); };
    const on = document.getElementById('oNew'); if (on) on.onclick = () => { fresh(); render(); window.scrollTo(0,0); };
    const ck = document.getElementById('oCheck');
    if (ck) ck.onclick = () => {
      let ok = 0, n = 0;
      rows.forEach(c => {
        const inp = $app.querySelector(`[data-o="${c.id}"]`), rin = $app.querySelector(`[data-or="${c.id}"]`);
        const good = fuzzy(inp.value, c.accept || c.name) >= 0.6; n++; if (good) ok++;
        grade(`o:${which}:${c.id}`, good ? 2 : 0);
        inp.style.borderColor = good ? 'var(--ok)' : 'var(--bad)';
        let rr = '';
        if (rin){ const rg = fuzzy(rin.value, c.key) >= 0.34; rin.style.borderColor = rg ? 'var(--ok)' : 'var(--warn)'; rr = rg ? ' · rol ✅' : ' · rol: verifică'; }
        document.getElementById('or_'+c.id).innerHTML = `${good?'✅':'❌'} <b>${esc(c.name)}</b>${rr}<div class="mut">${esc(c.role)}</div>`;
      });
      ck.outerHTML = `<div class="score">${ok}/${n}</div><p class="small mut" style="text-align:center">Rolul e verificat orientativ (cuvinte-cheie) — compară cu textul gri.</p>`;
    };
  };
  render();
};

/* ---------- EXERCIȚII (formatele profesoarei) ---------- */
const DRILLS = {
  sprint:{icon:'⚡', name:'Sprint: doar esențialul', sub:'5 mini-lecții + mini-teză'},
  analizatori:{icon:'👂', name:'Analizatori: 3 segmente', sub:'2 aleatorii, ca la teză'},
  intrus:{icon:'🕵️', name:'Intrusul', sub:'găsește + explică'},
  greseli:{icon:'🔍', name:'Greșeli științifice', sub:'apasă pe cuvântul greșit'},
  af:{icon:'✔️', name:'Adevărat / Fals', sub:'+ corectează'},
  comparatii:{icon:'⚖️', name:'Deosebiri / „Ambele…"', sub:'tabel cu criterii'},
  maladii:{icon:'🦠', name:'Maladii', sub:'agenți patogeni + endocrine'},
  definitii:{icon:'📘', name:'Definiții + exemple', sub:'exercițiul 1'},
  arc:{icon:'⚡', name:'Arc reflex', sub:'receptor → efector'},
  'organ/ochi':{icon:'🧿', name:'Ochi + ureche: toate componentele', sub:'schemă nouă la fiecare reset'},
  scheme:{icon:'👁', name:'Scheme', sub:'analizatori, neuron, encefal'},
  banca:{icon:'📚', name:'Banca 100 itemi', sub:'oficială MEC'},
  simulare:{icon:'📝', name:'Teză simulată', sub:'90 min, 75 p'},
  fise:{icon:'📖', name:'Fișe de sinteză', sub:'citește 1×'},
};
routes.drill = () => {
  $app.innerHTML = `<h1>🎯 Exerciții</h1><p class="mut small">Exact formatele anunțate de profesoară. Tot ce greșești intră automat în „Repetă".</p>
  <div class="grid">${Object.entries(DRILLS).map(([k,v])=>`<a class="tile" href="#${k}"><span class="big">${v.icon}</span><b>${v.name}</b><small>${v.sub}</small></a>`).join('')}</div>`;
};
function modFilter(cur, base){
  return `<div class="tabs">${[['all','Toate'],...Object.entries(MODS)].map(([k,v])=>`<a href="#${base}/${k}" class="${cur===k?'on':''}">${v}</a>`).join('')}</div>`;
}
function runner(base, title, list, renderOne, mod){
  let i = 0, score = 0; list = shuffle(list);
  const next = () => {
    if (i >= list.length){ $app.innerHTML = `<h1>${title}</h1>${modFilter(mod,base)}<div class="card"><div class="score">${score}/${list.length}</div><a class="btn" href="#${base}/${mod}" onclick="setTimeout(()=>dispatchEvent(new HashChangeEvent('hashchange')),0)">Din nou</a></div>`; return; }
    $app.innerHTML = `<h1>${title}</h1>${modFilter(mod,base)}<div class="prog"><i style="width:${100*i/list.length}%"></i></div><div class="small mut">${i+1}/${list.length}</div><div class="card" id="dc"></div>`;
    renderOne(list[i], document.getElementById('dc'), ok => { if (ok) score++; }, () => { i++; next(); });
  };
  next();
}
const nextBtn = (el, cb) => { const b=document.createElement('button'); b.className='btn'; b.textContent='Următorul →'; b.onclick=cb; el.appendChild(b); b.focus(); };
const byMod = (arr, m) => (m && m!=='all') ? arr.filter(x=>x.module===m) : arr;

routes.intrus = (m='all') => runner('intrus','🕵️ Intrusul', byMod(D.drills?.intrus||[], m), (x, el, done, next) => {
  const idx = (D.drills.intrus).indexOf(x);
  el.innerHTML = `${pill(x.module)}<p>Care este <b>intrusul</b>?</p><div class="chips">${shuffle(x.items).map(t=>`<button class="chip">${esc(t)}</button>`).join('')}</div>
    <input type="text" id="cat" placeholder="Ceilalți fac parte din… (scrie înainte să alegi)"><div id="fb"></div>`;
  el.querySelectorAll('.chip').forEach(b => b.onclick = () => {
    const ok = norm(b.textContent)===norm(x.answer);
    el.querySelectorAll('.chip').forEach(c => { c.disabled=true; if (norm(c.textContent)===norm(x.answer)) c.classList.add('ok'); });
    if (!ok) b.classList.add('bad');
    done(ok); grade('in:'+idx, ok?2:0);
    document.getElementById('fb').innerHTML = `<div class="${ok?'ans':'wrong'}">${ok?'✅':'❌'} Intrus: <b>${esc(x.answer)}</b></div><div class="why">${esc(x.why)}<br><b>Ceilalți:</b> ${esc(x.category)}</div>`;
    nextBtn(el, next);
  });
}, m);

routes.greseli = (m='all') => runner('greseli','🔍 Greșeli științifice', byMod(D.drills?.greseli||[], m), (x, el, done, next) => {
  const idx = (D.drills.greseli).indexOf(x);
  const words = x.sentence.split(/(\s+)/);
  el.innerHTML = `${pill(x.module)}<p class="small mut">Apasă pe cuvintele greșite, apoi „Verifică". Scrie și varianta corectă.</p>
    <p style="font-size:17px">${words.map((w,i)=>/\s+/.test(w)?w:`<span class="word" data-i="${i}">${esc(w)}</span>`).join('')}</p>
    <textarea id="cor" placeholder="Propoziția corectată…"></textarea><button class="btn" id="vf">Verifică</button><div id="fb"></div>`;
  el.querySelectorAll('.word').forEach(w => w.onclick = () => w.classList.toggle('sel'));
  document.getElementById('vf').onclick = () => {
    const errWords = new Set((x.errors||[]).join(' ').split(/\s+/).map(norm).filter(w=>w.length>1));
    let hit=0, falseSel=0;
    el.querySelectorAll('.word').forEach(w => {
      const isErr = errWords.has(norm(w.textContent));
      if (isErr && w.classList.contains('sel')) { w.className='word ok'; hit++; }
      else if (isErr) w.className='word miss';
      else if (w.classList.contains('sel')) { w.className='word bad'; falseSel++; }
    });
    const ok = hit>0 && falseSel===0;
    done(ok); grade('gr:'+idx, ok?2:0);
    document.getElementById('vf').remove();
    document.getElementById('fb').innerHTML = `<div class="wrong">Greșeli: <b>${esc((x.errors||[]).join(' · '))}</b></div><div class="ans">${esc(x.corrected)}</div>`;
    nextBtn(el, next);
  };
}, m);

routes.af = (m='all') => runner('af','✔️ Adevărat / Fals', byMod(D.drills?.adevarat_fals||[], m), (x, el, done, next) => {
  const idx = (D.drills.adevarat_fals).indexOf(x);
  el.innerHTML = `${pill(x.module)}<p style="font-size:17px">${esc(x.statement)}</p><div class="row"><button class="btn sec" data-v="1">A — Adevărat</button><button class="btn sec" data-v="0">F — Fals</button></div><div id="fb"></div>`;
  el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
    const ok = (b.dataset.v==='1') === !!x.answer;
    el.querySelectorAll('[data-v]').forEach(c=>c.disabled=true);
    b.classList.add(ok?'ok':'bad');
    const fb = document.getElementById('fb');
    const fin = () => { done(ok); grade('af:'+idx, ok?2:0); fb.innerHTML += `<div class="${ok?'ans':'wrong'}">${ok?'✅':'❌'} ${x.answer?'ADEVĂRAT':'FALS'}</div>${x.answer?'':`<div class="why"><b>Corect:</b> ${esc(x.corrected)}</div>`}`; nextBtn(el, next); };
    if (b.dataset.v==='0'){ fb.innerHTML = `<textarea id="cor" placeholder="Scrie propoziția corectată (la teză dă puncte!)"></textarea><button class="btn sec" id="sv">Verifică</button>`; document.getElementById('sv').onclick = () => { document.getElementById('sv').remove(); fin(); }; }
    else fin();
  });
}, m);

routes.comparatii = (m='all') => runner('comparatii','⚖️ Deosebiri și asemănări', byMod(D.drills?.comparatii||[], m), (x, el, done, next) => {
  el.innerHTML = `${pill(x.module)}<table><tr><th>${esc(x.a)}</th><th>Criteriul</th><th>${esc(x.b)}</th></tr>
    ${x.criteria.map((c,i)=>`<tr><td><textarea rows="2" data-c="${i}a"></textarea><div class="small" id="ra${i}"></div></td><td><b>${esc(c.criterion)}</b></td><td><textarea rows="2" data-c="${i}b"></textarea><div class="small" id="rb${i}"></div></td></tr>`).join('')}</table>
    <p><b>Asemănări</b> (2–3, fiecare începe cu „Ambele…"):</p><textarea id="sim">Ambele </textarea>
    <button class="btn" id="vf">Arată răspunsul</button><div id="fb"></div>`;
  document.getElementById('vf').onclick = () => {
    x.criteria.forEach((c,i)=>{ document.getElementById('ra'+i).innerHTML=`<div class="ans">${esc(c.a)}</div>`; document.getElementById('rb'+i).innerHTML=`<div class="ans">${esc(c.b)}</div>`; });
    document.getElementById('vf').remove();
    const fb = document.getElementById('fb');
    fb.innerHTML = `<div class="ans">${x.similarities.map(esc).join('<br>')}</div><p class="small mut">Cât ai avut corect?</p><div class="row"><button class="btn bad" data-g="0">Puțin</button><button class="btn ok" data-g="1">Aproape tot</button></div>`;
    fb.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{ done(b.dataset.g==='1'); fb.querySelector('.row').remove(); nextBtn(el,next); });
  };
}, m);

routes.maladii = (tab='patogene') => {
  const M = D.drills?.maladii || {};
  const tabs = `<div class="tabs"><a href="#maladii/patogene" class="${tab==='patogene'?'on':''}">Agenți patogeni</a><a href="#maladii/neinfectioase" class="${tab==='neinfectioase'?'on':''}">Neinfecțioase</a><a href="#maladii/endocrine" class="${tab==='endocrine'?'on':''}">Endocrine</a><a href="#maladii/quiz" class="${tab==='quiz'?'on':''}">🎲 Quiz</a></div>`;
  if (tab==='quiz'){
    const qs = CARDS.filter(c=>c.kind==='Maladii'||c.kind==='Hormoni');
    session = {q:shuffle(qs).slice(0,20).map(c=>c.id), i:0, right:0};
    $app.innerHTML = `<h1>🦠 Maladii</h1>${tabs}<div id="rv"></div>`; showCard(); return;
  }
  const rows = M[tab] || [];
  const cols = tab==='patogene' ? [['system','Sistem'],['name','Maladie'],['agent','Agent'],['symptoms','Simptome'],['prevention','Profilaxie']]
    : tab==='neinfectioase' ? [['system','Sistem'],['name','Maladie'],['cause','Cauză'],['symptoms','Simptome'],['prevention','Profilaxie']]
    : [['gland','Glandă'],['hormones','Hormoni'],['hypo','Hiposecreție'],['hyper','Hipersecreție']];
  $app.innerHTML = `<h1>🦠 Maladii</h1>${tabs}<p class="small mut">Citește tabelul 1×, apoi treci la 🎲 Quiz. La teză: tabel cu 2 maladii provocate de agenți patogeni.</p>
  <div class="card md"><table><tr>${cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr>${rows.map(r=>`<tr>${cols.map(c=>`<td>${esc(Array.isArray(r[c[0]])?r[c[0]].join(', '):r[c[0]])}</td>`).join('')}</tr>`).join('')}</table></div>`;
};

routes.definitii = (m='all') => { session = {q:shuffle(CARDS.filter(c=>c.kind==='Definiție' && (m==='all'||c.module===m))).slice(0,25).map(c=>c.id), i:0, right:0};
  $app.innerHTML = `<h1>📘 Definiții + exemple</h1>${modFilter(m,'definitii')}<p class="small mut">Scrie definiția din memorie + un exemplu. Apoi compară cu barem-ul.</p><div id="rv"></div>`; showCard(); };
routes.arc = () => { session = {q:shuffle(CARDS.filter(c=>c.kind==='Arc reflex')).map(c=>c.id), i:0, right:0};
  $app.innerHTML = `<h1>⚡ Arc reflex</h1><div class="card small">Receptor → cale aferentă (senzitivă) → centru nervos → cale eferentă (motorie) → organ efector.</div><div id="rv"></div>`; showCard(); };

routes.analizatori = () => {
  const A = shuffle(D.analizatori||[]).slice(0,2);
  const F = [['organ','Organul'],['receptors','Segment periferic: receptori + localizare'],['stimulus','Stimul adecvat'],['conduction','Segment de conducere (nervul)'],['central','Segment central (aria, lobul)'],['sensation','Senzația']];
  $app.innerHTML = `<h1>👂 Analizatori — ca la teză</h1><p class="small mut">Pentru fiecare analizator scrie schema: <b>segment periferic → de conducere → central</b> + ce face fiecare. Apoi verifică.</p>
  ${A.map((a,ai)=>`<div class="card"><h2>${esc(a.name)}</h2>${F.map(([k,l])=>`<div style="margin:8px 0"><b class="small">${l}</b><input type="text" data-a="${ai}" data-k="${k}"><div class="small" id="an${ai}${k}"></div></div>`).join('')}</div>`).join('')}
  <button class="btn" id="vf">Verifică</button> <a class="btn sec" href="#drill">Înapoi</a> <button class="btn sec" id="again">Alți 2</button>`;
  document.getElementById('again').onclick = () => routes.analizatori();
  document.getElementById('vf').onclick = () => { let ok=0,n=0;
    $app.querySelectorAll('[data-a]').forEach(inp => { const a=A[+inp.dataset.a], k=inp.dataset.k; n++; const g = fuzzy(inp.value, a[k])>=0.5; if(g) ok++;
      const idx = D.analizatori.indexOf(a); if (k!=='sensation') grade(`an:${idx}:${k}`, g?2:0);
      inp.style.borderColor = g?'var(--ok)':'var(--bad)'; document.getElementById(`an${inp.dataset.a}${k}`).innerHTML = `<div class="ans">${esc(a[k])}</div>`; });
    document.getElementById('vf').outerHTML = `<div class="score">${ok}/${n}</div><p class="small mut" style="text-align:center">Verificarea automată e orientativă — compară cu răspunsul verde.</p>`; };
};

/* ---------- BANCA ---------- */
routes.banca = (m='all', id) => {
  const items = D.items||[];
  if (id){ const it = items.find(x=>String(x.id)===id); if (it) return showItem(it, m); }
  const list = byMod(items, m);
  $app.innerHTML = `<h1>📚 Banca oficială (${items.length} itemi)</h1>${modFilter(m,'banca')}
  <div class="row"><a class="btn" href="#banca/${m}/${pick(list)?.id}">🎲 Item aleatoriu</a></div>
  ${list.map(it=>{ const parts=(it.parts||[]); const known=parts.filter((p,k)=>SRS[`i:${it.id}:${p.label||k}`]?.b>=2).length;
    return `<a class="tile" style="margin:8px 0" href="#banca/${m}/${it.id}"><b>Item ${it.id} · ${esc(it.unit||'')}</b><small>${pill(it.module)} ${esc(it.type||'')} · ${it.points||'?'} p · ${known}/${parts.length}</small></a>`;}).join('')}`;
};
function showItem(it, m){
  const list = byMod(D.items, m); const pos = list.indexOf(it);
  $app.innerHTML = `<h1>Item ${it.id}</h1><div>${pill(it.module)}<span class="pill">${esc(it.level||'')}</span><span class="pill">${it.points||'?'} p</span></div>
  <div class="card"><p>${esc(it.prompt)}</p>${(it.images||[]).map(img).join('')}
  ${(it.parts||[]).map((p,k)=>`<div class="card" style="background:var(--card2)"><b>${esc(p.label?p.label+') ':'')}</b>${esc(p.q)}
    ${p.options?p.options.map(o=>`<button class="opt" data-k="${k}">${esc(o)}</button>`).join(''):`<textarea placeholder="Răspunsul tău…"></textarea>`}
    <button class="btn sec" data-show="${k}">Arată</button><div id="pa${k}"></div></div>`).join('')}
  <details><summary class="small">Barem + fapte-cheie</summary><div class="small">${esc(it.barem||'')}</div><ul class="small">${(it.key_facts||[]).map(f=>`<li>${esc(f)}</li>`).join('')}</ul></details></div>
  <div class="row">${pos>0?`<a class="btn sec" href="#banca/${m}/${list[pos-1].id}">← Anterior</a>`:''}${pos<list.length-1?`<a class="btn" href="#banca/${m}/${list[pos+1].id}">Următorul →</a>`:''}<a class="btn sec" href="#banca/${m}">Listă</a></div>`;
  const reveal = k => { const p = it.parts[k]; const id=`i:${it.id}:${p.label||k}`;
    const box = document.getElementById('pa'+k);
    box.innerHTML = `<div class="ans">${esc(p.answer)}</div>${p.why?`<div class="why">${esc(p.why)}</div>`:''}<div class="row"><button class="btn bad" data-g="0">Greșit</button><button class="btn warn" data-g="1">Parțial</button><button class="btn ok" data-g="2">Corect</button></div>`;
    box.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{ grade(id,+b.dataset.g); box.querySelector('.row').innerHTML='<span class="small mut">salvat ✓</span>'; });
    $app.querySelector(`[data-show="${k}"]`)?.remove();
  };
  $app.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>reveal(+b.dataset.show));
  $app.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{ const k=+b.dataset.k; const p=it.parts[k];
    const letter = (b.textContent.trim().match(/^([A-Da-d])[\.\)]/)||[])[1];
    const ansL = (String(p.answer).trim().match(/^([A-Da-d])\b/)||[])[1];
    const ok = letter && ansL ? letter.toUpperCase()===ansL.toUpperCase() : fuzzy(b.textContent, p.answer)>=0.6;
    b.classList.add(ok?'ok':'bad'); $app.querySelectorAll(`.opt[data-k="${k}"]`).forEach(x=>x.disabled=true); reveal(k);
  });
}

/* ---------- TEZĂ SIMULATĂ ---------- */
routes.simulare = () => {
  const saved = LS.get('sim', null);
  if (!saved){
    $app.innerHTML = `<h1>📝 Teză simulată</h1><div class="card"><p>10 itemi din banca oficială, distribuiți ca la teza-model: <b>Nervos ~29 p · Senzorial ~26 p · Umoral ~20 p</b>. 90 de minute.</p>
    <p><b>Cel mai bine:</b> scrie răspunsurile <b>pe hârtie</b> (ca la teză), apoi corectează-te aici după barem.</p><button class="btn" id="start">Începe (90 min)</button></div>
    ${(LS.get('simHist',[])).map(h=>`<div class="small mut">${h.date}: ${h.pts}/${h.max} p → nota ${h.nota}</div>`).join('')}`;
    document.getElementById('start').onclick = () => {
      const target = {nervos:29, senzorial:26, umoral:20}; const chosen=[];
      for (const [mod,t] of Object.entries(target)){ let sum=0; for (const it of shuffle(D.items.filter(x=>x.module===mod))){ const p=+it.points||5; if (sum+p<=t+2){ chosen.push(it.id); sum+=p; } if (sum>=t-1) break; } }
      LS.set('sim', {ids:chosen, start:Date.now(), graded:false}); routes.simulare();
    };
    return;
  }
  const items = saved.ids.map(id=>D.items.find(x=>x.id===id)).filter(Boolean);
  const max = items.reduce((s,it)=>s+(+it.points||0),0);
  const left = Math.max(0, saved.start + 90*6e4 - Date.now());
  $app.innerHTML = `<h1>📝 Teză simulată</h1><div class="card row"><b id="simT">${Math.ceil(left/6e4)} min rămase</b><span class="mut">· ${max} p total</span></div>
  ${items.map((it,n)=>`<div class="card"><b>${n+1}.</b> ${pill(it.module)}<span class="pill">${it.points} p</span><p>${esc(it.prompt)}</p>${(it.images||[]).map(img).join('')}
    ${(it.parts||[]).map(p=>`<div><b>${esc(p.label?p.label+') ':'')}</b>${esc(p.q)}${p.options?`<div class="small">${p.options.map(esc).join('<br>')}</div>`:''}${saved.graded?`<div class="ans">${esc(p.answer)}</div>`:''}</div>`).join('')}
    ${saved.graded?`<div class="why small"><b>Barem:</b> ${esc(it.barem||'')}</div><label class="small">Punctele tale: <input type="number" min="0" max="${it.points}" data-pts="${it.id}" value="${(saved.pts||{})[it.id]??''}" style="width:70px"> / ${it.points}</label>`:''}</div>`).join('')}
  ${saved.graded?`<button class="btn" id="calc">Calculează nota</button><div id="res"></div>`:`<button class="btn" id="grade">Am terminat → corectează după barem</button>`}
  <button class="btn sec" id="abandon">Teză nouă</button>`;
  if (!saved.graded){ const iv=setInterval(()=>{ const el=document.getElementById('simT'); if(!el){clearInterval(iv);return;} const l=saved.start+90*6e4-Date.now(); el.textContent = l>0?`${Math.ceil(l/6e4)} min rămase`:'⏰ Timpul a expirat'; },15000); }
  document.getElementById('abandon').onclick = e => confirm2(e.target, () => { LS.set('sim', null); routes.simulare(); });
  const g = document.getElementById('grade'); if (g) g.onclick = () => { saved.graded = true; LS.set('sim', saved); routes.simulare(); };
  const c = document.getElementById('calc'); if (c) c.onclick = () => {
    const pts = {}; let tot=0; $app.querySelectorAll('[data-pts]').forEach(i=>{ pts[i.dataset.pts]=+i.value||0; tot+=Math.min(+i.max, +i.value||0); });
    saved.pts = pts; LS.set('sim', saved);
    const s75 = Math.round(tot/max*75);
    const scale = [[72,10],[68,9],[56,8],[44,7],[32,6],[19,5],[13,4],[7,3],[1,2],[0,1]];
    const nota = scale.find(([p])=>s75>=p)[1];
    const h = LS.get('simHist',[]); h.push({date:new Date().toLocaleString('ro'), pts:tot, max, nota}); LS.set('simHist',h);
    document.getElementById('res').innerHTML = `<div class="card"><div class="score">Nota ${nota}</div><p style="text-align:center">${tot}/${max} p (≈ ${s75}/75)</p><p class="small mut">Refă itemii unde ai pierdut puncte din 📚 Banca — marchează-i „Greșit" ca să revină în Repetă.</p></div>`;
  };
};

/* ---------- FIȘE ---------- */
function md(src){
  const lines = esc(src).split('\n'); let out=[], i=0;
  const inline = s => s.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g,'$1<i>$2</i>').replace(/`(.+?)`/g,'<code>$1</code>');
  while (i<lines.length){
    const l = lines[i];
    if (/^\s*\|/.test(l)){ const rows=[]; while(i<lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = r => r.trim().replace(/^\||\|$/g,'').split('|').map(c=>inline(c.trim()));
      const body = rows.filter(r=>!/^\s*\|[\s:\-|]+\|\s*$/.test(r));
      out.push(`<table><tr>${cells(body[0]).map(c=>`<th>${c}</th>`).join('')}</tr>${body.slice(1).map(r=>`<tr>${cells(r).map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>`); continue; }
    let m;
    if ((m=l.match(/^(#{1,4})\s+(.*)/))){ const n=Math.min(4,m[1].length+1); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^\s*[-*]\s+/.test(l) || /^\s*\d+[.)]\s+/.test(l)){ const ord=/^\s*\d/.test(l); const it=[]; while(i<lines.length && (/^\s*[-*]\s+/.test(lines[i])||/^\s*\d+[.)]\s+/.test(lines[i]))) it.push(lines[i++].replace(/^\s*([-*]|\d+[.)])\s+/,''));
      out.push(`<${ord?'ol':'ul'}>${it.map(x=>`<li>${inline(x)}</li>`).join('')}</${ord?'ol':'ul'}>`); continue; }
    if (/^&gt;\s?/.test(l)){ out.push(`<blockquote>${inline(l.replace(/^&gt;\s?/,''))}</blockquote>`); i++; continue; }
    if (/^---+\s*$/.test(l)){ out.push('<hr>'); i++; continue; }
    if (!l.trim()){ i++; continue; }
    const p=[]; while(i<lines.length && lines[i].trim() && !/^(#|\s*[-*]\s|\s*\d+[.)]\s|\s*\||&gt;)/.test(lines[i])) p.push(lines[i++]);
    if (!p.length) { out.push(inline(l)); i++; continue; }
    out.push(`<p>${inline(p.join(' '))}</p>`);
  }
  return out.join('\n');
}
routes.sprint = (sub) => {
  const tabs = `<div class="tabs"><a href="#sprint" class="${!sub?'on':''}">Plan</a><a href="#sprint/fisa" class="${sub==='fisa'?'on':''}">📄 Fișa</a><a href="#sprint/test" class="${sub==='test'?'on':''}">📝 Mini-teză</a></div>`;
  if (sub==='start'){
    $app.innerHTML = `<h1>☀️ Bună dimineața!</h1><div class="card"><p><b>5 minute, înainte de orice:</b></p><p>💡 Aprinde toate luminile.<br>💧 Apă rece pe față + un pahar de apă.<br>🚶 2 minute de mișcare (prin cameră, sărituri).<br>🍳 Mic dejun cu ceva proteic (ou, brânză, iaurt). Cafea doar dacă o bei de obicei.<br>📵 Fără rețele sociale până la teză.</p>
    <p><b>Pe masă:</b> caiet, pix albastru, <b>pix roșu</b>, o foaie albă.</p><p class="small mut">Regula: scrii mereu de mână, din memorie, apoi verifici. Recititul dă doar impresia că știi.</p></div>`; return;
  }
  if (sub==='pauza'){
    $app.innerHTML = `<h1>⏸ Pauză 3 minute</h1><div class="card"><p>Ridică-te. Apă. Uită-te pe geam. <b>Fără telefon.</b></p><p class="small mut">Creierul fixează ce ai învățat exact în pauze ca asta.</p></div>`; return;
  }
  if (sub==='recall'){
    const secs = SL.flatMap(l => (l.learn_md||'').split(/\n(?=## )/).filter(x => /^## .*(Urechea|Tabelul de aur|Glande|[AB]\.)/.test(x)));
    $app.innerHTML = `<h1>🧠 Foaie albă (8′)</h1><div class="card"><p><b>Fără să te uiți</b>, scrie pe foaie:</p><p>1. Urechea: cele 10 componente + rolul fiecăreia.<br>2. Tabelul glandelor: glandă → 2 hormoni → boala la hipo → boala la hiper.</p><p class="small mut">Abia după aceea apasă butonul și corectează <b>cu roșu</b>. Asta e repetarea cu pauză: cea mai puternică metodă de memorare.</p><button class="btn sec" id="rv1">Arată răspunsurile</button><div id="rvBox"></div></div>`;
    document.getElementById('rv1').onclick = e => { e.target.remove(); document.getElementById('rvBox').innerHTML = secs.map(x=>`<div class="md">${md(x)}</div>`).join(''); };
    return;
  }
  if (sub==='final'){
    const wrong = Object.entries(SRS).filter(([id,s])=>s.b===1 && s.w>0 && CARD[id]).sort((a,b)=>b[1].d-a[1].d).slice(0,6).map(([id])=>CARD[id]);
    $app.innerHTML = `<h1>✅ Gata. Nu mai învăța nimic nou.</h1>
    <div class="card"><b>Capcanele (citește-le o dată):</b><p class="small">• Diabet <b>zaharat</b> = pancreas (insulina) · diabet <b>insipid</b> = hipofiza (ADH)<br>• STH în exces: copil → <b>gigantism</b>, adult → <b>acromegalie</b><br>• Intrus endocrin: caută <b>hipo</b> printre <b>hiper</b>; dacă toate sunt hiper, compară <b>glanda</b> și scrie criteriul. Model: „Intrusul este sindromul Cushing, deoarece e provocat de hipersecreția corticosuprarenalei; celelalte, de hipersecreția hipofizei sau a tiroidei.”<br>• Arcul reflex: <b>receptor → cale aferentă → centru nervos → cale eferentă → efector</b><br>• Tunicile ochiului: <b>S-C-R</b> · oscioarele: <b>C-N-S</b> · occipital = ochi, temporal = ureche<br>• Definiție = definiția + <b>exemplu</b> · A/F fals = rescrii propoziția corectă · asemănări = <b>„Ambele…”</b></p></div>
    ${wrong.length?`<div class="card"><b>Ce ai greșit azi (privește o dată):</b>${wrong.map(c=>`<div style="border-top:1px solid var(--line);margin-top:8px;padding-top:8px" class="small">${c.front}${c.back}</div>`).join('')}</div>`:''}
    <div class="card"><b>La teză:</b><p class="small">9:00 · 90 min · 75 p. Pix + pix de rezervă. Începe cu ce știi sigur (schema ochiului 👁). Citește fiecare cerință de 2 ori. La final, 5 minute de verificare.</p></div>
    <p style="text-align:center" class="mut">Închide telefonul. Ești pregătit. 💪</p>`; return;
  }
  if (sub==='fisa'){
    $app.innerHTML = `<h1>📄 Fișa sprint</h1>${tabs}<p class="small mut">Tot esențialul pe o pagină. Seara: citește o dată. Dimineața: întâi scrii din memorie, abia apoi verifici aici.</p>${SL.map(l=>`<div class="card md"><h2>${l.order}. ${esc(l.title)}</h2>${md(l.learn_md||'')}</div>`).join('')}`; return;
  }
  if (sub==='test'){
    const ids = SL.flatMap(l => (l.quiz||[]).map((_,i)=>`L:${l.id}:${i}`)).filter(id=>CARD[id]);
    session = {q:shuffle(ids).slice(0,15), i:0, right:0};
    $app.innerHTML = `<h1>📝 Mini-teză sprint</h1>${tabs}<div class="card small">15 întrebări amestecate din toate temele sprint. <b>Răspunde întâi pe foaie sau în cap</b>, apoi întoarce cardul și fii sincer. Ce greșești intră în „Repetă”.</div><div id="rv"></div>`; showCard(); return;
  }
  const ld = LDONE();
  $app.innerHTML = `<h1>${esc(SPRINT.title||'⚡ Sprint')}</h1>${tabs}<div class="card small">${esc(SPRINT.intro||'')}</div>
  ${SL.map(l=>{const d=ld[l.id]; return `<a class="tile" style="margin:8px 0" href="#lectie/${l.id}"><b>${d?'✅':'⬜'} ${l.order}. ${esc(l.title)}</b><small>${pill(l.module)} ${l.minutes} min · ${esc(l.why||'')}${d?` · quiz ${d.score}/${d.total}`:''}</small></a>`;}).join('')}
  <div class="card small"><b>Metoda (de ce funcționează):</b> citești o dată → închizi → <b>scrii din memorie</b> în caiet → compari și completezi <b>cu roșu</b> ce ai uitat → quiz. Să scoți din memorie te ajută mult mai mult decât să recitești. Ce e roșu în caiet recitești dimineața.</div>
  <a class="btn" href="#home">Înapoi la plan</a>`;
};
routes.fise = (id) => {
  const N = D.notes||[];
  if (!id){ $app.innerHTML = `<h1>📖 Fișe de sinteză</h1><p class="small mut">Citește o fișă O SINGURĂ DATĂ, atent. Apoi doar exerciții — recititul dă iluzia că știi.</p>${N.map(n=>`<a class="tile" style="margin:8px 0" href="#fise/${n.id}"><b>${esc(n.title)}</b></a>`).join('')}`; return; }
  const n = N.find(x=>x.id===id); if (!n) return routes.fise();
  $app.innerHTML = `<div class="tabs">${N.map(x=>`<a href="#fise/${x.id}" class="${x.id===id?'on':''}">${esc(x.title)}</a>`).join('')}</div><div class="card md">${md(n.md)}</div>`;
};

go();
})();
