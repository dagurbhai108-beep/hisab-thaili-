'use strict';
const $=i=>document.getElementById(i),V=$('v');
let DB,S={entries:[],jobs:[],pin:'',lastBackup:''};
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const st=(n,m='readonly')=>DB.transaction(n,m).objectStore(n);
const get=(n,k)=>req(st(n).get(k));
const put=(n,k,v)=>new Promise((ok,no)=>{const t=DB.transaction(n,'readwrite');t.objectStore(n).put(v,k);t.oncomplete=ok;t.onabort=()=>no(t.error)});
async function save(){try{await put('kv','state',S)}catch(e){alert('सेव नहीं हुआ! फ़ोन में जगह देखें।');throw e}}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const R=n=>Math.round(n*100)/100, rs=n=>'₹'+R(n).toLocaleString('en-IN');
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const dm=d=>d?d.split('-').reverse().join('-'):'';
const ME='मेरा पैसा';
const KINDS={kharch:'खर्च किया',aaya:'पैसा आया',udiya:'उधार दिया',umila:'उधार वापस मिला',wapas:'पैसा लौटाया',badla:'नकद ↔ बैंक'};
const CATS=['घर','खाना-पीना','पेट्रोल','मकान / निर्माण','सीमेंट-बजरी','लेबर','दुकान','कंपनी','दवाई','अन्य'];
const INTYPE={diya:'खर्च करने को दिया / मेरी कमाई',udhar:'मैंने उधार लिया',kaam:'काम के बदले कमाई'};
const live=()=>S.entries.filter(e=>!e.del).sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at);
const moves=e=>!(e.kind==='kharch'&&e.unpaid);
const sign=e=>e.kind==='aaya'||e.kind==='umila'?1:e.kind==='badla'?0:-1;
const purses=()=>[...new Set([ME,...live().flatMap(e=>(e.splits||[]).map(s=>s.p))])];
function purse(p){let inn=0,out=0,due=0;for(const e of live())for(const s of e.splits||[])if(s.p===p){if(!moves(e))due+=s.amt;else if(sign(e)>0)inn+=s.amt;else out+=s.amt}return{inn:R(inn),out:R(out),due:R(due),bal:R(inn-out)}}
function cash(){let c=0,b=0;for(const e of live()){if(!moves(e))continue;if(e.kind==='badla'){const x=e.mode==='नकद'?e.amt:-e.amt;c-=x;b+=x}else if(e.mode==='बैंक')b+=sign(e)*e.amt;else c+=sign(e)*e.amt}return{c:R(c),b:R(b)}}
function loans(){const o={},add=(k,n,v,d)=>{const x=o[k+n]||(o[k+n]={k,n,amt:0,date:''});x.amt=R(x.amt+v);if(d&&(!x.date||d<x.date))x.date=d};
 for(const e of live()){const p=e.splits?.[0]?.p;
  if(e.kind==='udiya')add('lena',e.who,e.amt,e.due);if(e.kind==='umila')add('lena',e.who,-e.amt);
  if(e.kind==='aaya'&&e.intype==='udhar')add('dena',e.who||p,e.amt,e.due);if(e.kind==='wapas')add('dena',p,-e.amt)}
 return Object.values(o).filter(x=>x.amt>0)}
const title=e=>e.kind==='kharch'?(e.note||e.cat):e.kind==='aaya'?(e.who||e.splits[0].p)+' से आया':e.kind==='udiya'?e.who+' को उधार':e.kind==='umila'?e.who+' से वापस':e.kind==='wapas'?e.splits[0].p+' को लौटाया':e.mode+' से '+(e.mode==='नकद'?'बैंक':'नकद');
const detail=e=>[e.kind!=='kharch'&&e.note,e.kind==='kharch'&&e.cat,e.qty&&e.rate?e.qty+' × '+rs(e.rate):'',e.kind==='kharch'&&e.who,(e.splits||[]).map(s=>s.p+' '+rs(s.amt)).join(' + '),S.jobs.find(j=>j.id===e.job)?.name,e.mode,e.unpaid&&'⏳ पैसा देना बाकी',e.kind==='kharch'&&!e.photos.length&&'बिना बिल',e.log?.length&&'✏️ '+e.log.length+' बार बदली'].filter(Boolean).join(' · ');
async function thumbs(ids){let h='';for(const i of ids||[]){const p=await get('photos',i);if(p)h+=`<img src="${esc(p)}" alt="बिल">`}return h}
async function cards(list){let h='';for(const e of [...list].reverse().slice(0,200))h+=`<div class="card" data-id="${esc(e.id)}"><div class="line"><b>${esc(title(e))}</b><b class="${sign(e)>0?'g':sign(e)<0?'r':''}">${rs(e.amt)}</b></div><div class="m">${dm(e.date)} · ${esc(detail(e))}</div><div class="thumbs">${await thumbs(e.photos)}</div>${e.unpaid?'<button class="small" data-a="paid">पैसा दे दिया</button>':''}<button class="small" data-a="edit">बदलें</button><button class="small" data-a="del">हटाएँ</button></div>`;return h||'<p class="m">कोई एंट्री नहीं।</p>'}
let cur='home';
async function go(n,arg){cur=n;await({home,add,search,jobs,set})[n](arg);scrollTo(0,0)}
async function home(){const c=cash(),soon=new Date(Date.now()+3*864e5).toISOString().slice(0,10),L=loans();
 const stale=S.entries.length&&(!S.lastBackup||Date.now()-Date.parse(S.lastBackup)>7*864e5);
 V.innerHTML=`${stale?'<div class="card r">⚠️ बैकअप लिए 7 दिन हो गए या अभी लिया ही नहीं। सेटिंग में जाकर लें।</div>':''}
 ${L.filter(x=>x.date&&x.date<=soon).map(x=>`<div class="card r">⏰ ${esc(x.n)} ${x.k==='lena'?'से लेने हैं':'को देने हैं'} ${rs(x.amt)} (${dm(x.date)})</div>`).join('')}
 <div class="card"><div class="line"><span>नकद</span><b>${rs(c.c)}</b></div><div class="line"><span>बैंक</span><b>${rs(c.b)}</b></div></div>
 <button class="main" data-go="add">➕ नई एंट्री</button><h2>थैलियाँ (किसका पैसा)</h2>
 ${purses().map(p=>{const x=purse(p);return`<div class="card" data-p="${esc(p)}"><div class="line"><b>${esc(p)}</b><b class="${x.bal<0?'r':'g'}">${x.bal<0?(p===ME?'कम पड़े ':'लेने हैं ')+rs(-x.bal):'बचा '+rs(x.bal)}</b></div><div class="m">आया ${rs(x.inn)} · गया ${rs(x.out)}${x.due?' · देना बाकी '+rs(x.due):''}</div><button class="small" data-a="pdf">📄 PDF बिल समेत</button><button class="small" data-a="see">एंट्री देखें</button></div>`}).join('')}
 <h2>उधार</h2>${L.map(x=>`<div class="card line"><span>${esc(x.n)} ${x.k==='lena'?'से लेना है':'को देना है'}</span><b class="${x.k==='lena'?'g':'r'}">${rs(x.amt)}</b></div>`).join('')||'<p class="m">कोई उधार बाकी नहीं।</p>'}
 <h2>आज</h2>${await cards(live().filter(e=>e.date===today()))}`}
const mic=id=>window.SpeechRecognition||window.webkitSpeechRecognition?`<button type="button" class="mic" data-mic="${id}">🎤</button>`:'';
function add(old){const e=old||{kind:'kharch',date:today(),mode:'नकद',splits:[{p:ME}],photos:[]};let photos=[...(e.photos||[])];
 const opt=(a,v)=>a.map(([k,t])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(t)}</option>`).join('');
 const s=e.splits||[{p:ME}];
 V.innerHTML=`<form id="f" class="card"><label>क्या हुआ?</label><select id="kind">${opt(Object.entries(KINDS),e.kind)}</select>
 <label>तारीख</label><input id="date" type="date" required value="${e.date}">
 <div data-k="kharch"><label>किस तरह का</label><select id="cat">${opt(CATS.map(c=>[c,c]),e.cat)}</select>
  <div class="row"><input id="qty" type="number" step="any" min="0" placeholder="कितना (कट्टे/दिन)" value="${e.qty||''}"><input id="rate" type="number" step="any" min="0" placeholder="भाव / रेट" value="${e.rate||''}"></div></div>
 <label>रुपये</label><input id="amt" type="number" step="any" min="0.01" required value="${e.amt||''}">
 <div data-k="aaya"><label>कैसा पैसा</label><select id="intype">${opt(Object.entries(INTYPE),e.intype)}</select></div>
 <div data-k="kharch aaya udiya umila"><label id="wl">नाम</label><div class="row"><input id="who" list="names" value="${esc(e.who)}">${mic('who')}</div></div>
 <datalist id="names">${[...new Set([...purses(),...live().map(x=>x.who).filter(Boolean)])].map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
 <div data-k="kharch udiya umila wapas"><label id="pl">किसके पैसे से? (खाली = मेरा पैसा)</label><input id="p1" list="names" value="${esc(s[0].p===ME?'':s[0].p)}">
  <div class="row"><input id="p2" list="names" placeholder="दूसरा आदमी (आधा-आधा हो तो)" value="${esc(s[1]?.p)}"><input id="a2" type="number" step="any" min="0" placeholder="उसके रुपये" value="${s[1]?.amt||''}"></div></div>
 <label>ब्योरा (क्या लिया / क्या काम)</label><div class="row"><input id="note" value="${esc(e.note)}">${mic('note')}</div>
 <div data-k="kharch aaya"><label>किस काम का (चाहें तो)</label><select id="job">${opt([['','—'],...S.jobs.map(j=>[j.id,j.name])],e.job||'')}</select></div>
 <label id="ml">नकद या बैंक</label><select id="mode">${opt([['नकद','नकद'],['बैंक','बैंक / UPI']],e.mode)}</select>
 <div data-k="kharch"><label><input type="checkbox" id="unpaid" ${e.unpaid?'checked':''}>अभी पैसा नहीं दिया (दुकान से उधार)</label></div>
 <div data-k="udiya aaya"><label>कब लौटाना है (उधार हो तो)</label><input id="due" type="date" value="${e.due||''}"></div>
 <label>📷 बिल / सामान की फ़ोटो</label><input id="pic" type="file" accept="image/*" multiple><div class="thumbs" id="th"></div>
 <button class="main" id="sv">सेव करें</button></form>`;
 const show=async()=>{$('th').innerHTML=await thumbs(photos);$('th').querySelectorAll('img').forEach((im,i)=>im.onclick=()=>{if(confirm('यह फ़ोटो हटानी है?')){photos.splice(i,1);show()}})};show();
 const vis=()=>{const k=$('kind').value;V.querySelectorAll('[data-k]').forEach(d=>d.hidden=!d.dataset.k.split(' ').includes(k));
  $('wl').textContent=k==='aaya'?'किससे आया (खाली = मेरा पैसा)':k==='kharch'?'किसको दिया / दुकान':'किसका नाम';
  $('pl').textContent=k==='wapas'?'किसको लौटाया':k==='umila'?'किसकी थैली में आया (खाली = मेरा पैसा)':'किसके पैसे से? (खाली = मेरा पैसा)';
  $('ml').textContent=k==='badla'?'पैसा कहाँ से निकाला':'नकद या बैंक'};$('kind').onchange=vis;vis();
 const calc=()=>{if($('qty').value&&$('rate').value)$('amt').value=R($('qty').value*$('rate').value)};$('qty').oninput=$('rate').oninput=calc;
 let busy=false;$('pic').onchange=async ev=>{busy=true;$('sv').disabled=true;for(const f of ev.target.files){try{const b=await createImageBitmap(f),k=Math.min(1,1280/Math.max(b.width,b.height)),cv=document.createElement('canvas');cv.width=b.width*k;cv.height=b.height*k;cv.getContext('2d').drawImage(b,0,0,cv.width,cv.height);const id=uid();await put('photos',id,cv.toDataURL('image/jpeg',.7));photos.push(id)}catch(x){alert('फ़ोटो नहीं जुड़ी।')}}ev.target.value='';await show();busy=false;$('sv').disabled=false};
 $('f').onsubmit=async ev=>{ev.preventDefault();if(busy)return;
  const k=$('kind').value,amt=R(+$('amt').value),who=$('who').value.trim(),p1=$('p1').value.trim()||ME,p2=$('p2').value.trim(),a2=R(+$('a2').value);
  if(!(amt>0))return alert('रुपये लिखें।');
  if((k==='udiya'||k==='umila')&&!who)return alert('नाम लिखें।');
  if(k==='wapas'&&p1===ME)return alert('किसको लौटाया, नाम लिखें।');
  let splits;
  if(k==='aaya')splits=[{p:$('intype').value!=='kaam'&&who?who:ME,amt}];
  else if(k!=='badla'){if(!!p2!==(a2>0)||a2>=amt&&p2||p2===p1)return alert('दूसरे आदमी का नाम और रुपये सही भरें (कुल से कम)।');splits=p2?[{p:p1,amt:R(amt-a2)},{p:p2,amt:a2}]:[{p:p1,amt}]}
  const x={id:e.id||uid(),at:e.at||Date.now(),kind:k,date:$('date').value,amt,splits,who,note:$('note').value.trim(),mode:$('mode').value,photos,log:e.log||[],job:k==='kharch'||k==='aaya'?$('job').value:'',
   cat:k==='kharch'?$('cat').value:'',qty:k==='kharch'?+$('qty').value||0:0,rate:k==='kharch'?+$('rate').value||0:0,unpaid:k==='kharch'&&$('unpaid').checked,intype:k==='aaya'?$('intype').value:'',due:k==='udiya'||k==='aaya'?$('due').value:''};
  const i=S.entries.findIndex(y=>y.id===x.id);
  if(i<0)S.entries.push(x);else{const o=S.entries[i];x.log=[...x.log,{when:today(),date:o.date,amt:o.amt,note:o.note}];S.entries[i]=x}
  await save();go('home')}}
async function search(q=''){V.innerHTML=`<input id="q" placeholder="पेट्रोल, सीमेंट, नाम..." value="${esc(q)}"><label>महीना (खाली = सब)</label><input id="mon" type="month" value="${today().slice(0,7)}"><div id="res"></div>`;
 let run=0;const draw=async()=>{const n=++run,t=$('q').value.trim().toLowerCase(),m=$('mon').value,l=live().filter(e=>e.date.startsWith(m)&&(title(e)+' '+detail(e)+' '+e.who).toLowerCase().includes(t)),k=l.filter(e=>e.kind==='kharch'),by={};k.forEach(e=>by[e.cat]=(by[e.cat]||0)+e.amt);
  const h=`<div class="card"><div class="line"><b>कुल खर्च</b><b class="r">${rs(k.reduce((a,e)=>a+e.amt,0))}</b></div>${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div class="line m"><span>${esc(c)}</span><span>${rs(v)}</span></div>`).join('')}</div>`+await cards(l);if(n===run&&cur==='search')$('res').innerHTML=h};
 $('q').oninput=$('mon').oninput=draw;await draw()}
function jobs(){V.innerHTML=`<form id="jf" class="card"><b>नया काम</b><input id="jn" placeholder="जैसे: गांव की दीवार" required><select id="jt"><option value="apna">अपना काम</option><option value="kamai">कमाई वाला काम</option></select><input id="jb" type="number" min="0" placeholder="सोचा हुआ बजट (चाहें तो)"><button class="main">जोड़ें</button></form>`+
 S.jobs.map(j=>{const l=live().filter(e=>e.job===j.id),cost=l.filter(e=>e.kind==='kharch').reduce((a,e)=>a+e.amt,0),inc=l.filter(e=>e.intype==='kaam').reduce((a,e)=>a+e.amt,0),p=R(inc-cost);
  return`<div class="card" data-j="${esc(j.id)}"><b>${esc(j.name)}</b><div class="line"><span>कुल खर्च</span><b class="r">${rs(cost)}</b></div>${j.budget?`<div class="line"><span>बजट में बचा</span><b>${rs(j.budget-cost)}</b></div>`:''}${j.type==='kamai'?`<div class="line"><span>मिला</span><b>${rs(inc)}</b></div><div class="line"><b>${p<0?'हानि':'लाभ'}</b><b class="${p<0?'r':'g'}">${rs(Math.abs(p))}</b></div>`:''}<button class="small" data-a="jpdf">📄 PDF</button></div>`}).join('');
 $('jf').onsubmit=async e=>{e.preventDefault();S.jobs.push({id:uid(),name:$('jn').value.trim(),type:$('jt').value,budget:+$('jb').value||0});await save();jobs()}}
async function report(head,list,share,sum){const rows=list.map((e,i)=>`<tr><td>${i+1}</td><td>${dm(e.date)}</td><td>${esc(title(e))}<br><small>${esc([e.kind==='kharch'?e.cat:e.note,e.qty&&e.rate?e.qty+' × '+rs(e.rate):'',e.unpaid?'पैसा देना बाकी':'',e.log.length?'बदली गई':''].filter(Boolean).join(' · '))}</small></td><td>${sign(e)>0?rs(share(e)):''}</td><td>${sign(e)<0?rs(share(e))+(share(e)!==e.amt?'<br><small>कुल '+rs(e.amt)+' में से</small>':''):''}</td><td>${e.photos.length?'है':'नहीं'}</td></tr>`).join('');
 let pics='';for(const[i,e]of list.entries())for(const id of e.photos){const p=await get('photos',id);if(p)pics+=`<figure><figcaption>नंबर ${i+1}: ${esc(title(e))}, ${rs(e.amt)}, ${dm(e.date)}</figcaption><img src="${esc(p)}"></figure>`}
 $('print').innerHTML=`<h2>${esc(head)}</h2><p>${dm(today())}</p><table><tr><th>#</th><th>तारीख</th><th>ब्योरा</th><th>आया</th><th>गया</th><th>बिल</th></tr>${rows}</table><h3>${sum}</h3>${pics}`;
 await Promise.all([...$('print').querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));print()}
document.addEventListener('click',async ev=>{const t=ev.target.closest('button');if(!t)return;const card=t.closest('.card');
 if(t.dataset.go)return go(t.dataset.go);
 if(t.dataset.mic){const r=new(window.SpeechRecognition||window.webkitSpeechRecognition)();r.lang='hi-IN';r.onresult=x=>$(t.dataset.mic).value=x.results[0][0].transcript;r.onerror=()=>alert('आवाज़ नहीं पकड़ी। इंटरनेट और माइक की इजाज़त देखें।');return r.start()}
 const a=t.dataset.a;if(!a)return;
 if(a==='pdf'){const p=card.dataset.p,x=purse(p),mine=e=>e.splits.find(s=>s.p===p).amt;return report(p+' का हिसाब',live().filter(e=>e.splits?.some(s=>s.p===p)),mine,`आया ${rs(x.inn)} · गया ${rs(x.out)} · ${x.bal<0?'लेने हैं '+rs(-x.bal):'बचा '+rs(x.bal)}${x.due?' · दुकान को देना बाकी '+rs(x.due):''}`)}
 if(a==='see'){const p=card.dataset.p;V.innerHTML=`<h2>${esc(p)}</h2>`+await cards(live().filter(e=>e.splits?.some(s=>s.p===p)));cur='see';return scrollTo(0,0)}
 if(a==='jpdf'){const j=S.jobs.find(x=>x.id===card.dataset.j),l=live().filter(e=>e.job===j.id),c=l.filter(e=>e.kind==='kharch').reduce((s,e)=>s+e.amt,0),i=l.filter(e=>e.kind==='aaya').reduce((s,e)=>s+e.amt,0),p=l.filter(e=>e.intype==='kaam').reduce((s,e)=>s+e.amt,0)-c;return report(j.name,l,e=>e.amt,`आया ${rs(i)} · खर्च ${rs(c)}${j.type==='kamai'?' · '+(p<0?'हानि ':'लाभ ')+rs(Math.abs(p)):''}`)}
 const e=S.entries.find(x=>x.id===card.dataset.id);
 if(a==='edit'){cur='add';add(e);return scrollTo(0,0)}
 if(a==='paid'){if(!confirm('पैसा आज दे दिया?'))return;e.log.push({when:today(),date:e.date,amt:e.amt,note:'उधार चुकाया'});e.unpaid=false}
 if(a==='del'){if(!confirm('हटाएँ? यह "हटाई हुई एंट्री" में रहेगी।'))return;e.del=today()}
 await save();go('home')});
const hash=async p=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('thaili'+p)))].map(b=>b.toString(16).padStart(2,'0')).join('');
function set(){V.innerHTML=`<div class="card"><b>बैकअप</b><div class="m">आखिरी: ${S.lastBackup?dm(S.lastBackup):'कभी नहीं'}</div><button class="main" id="bk">⬇️ बैकअप फ़ाइल (फ़ोटो समेत)</button><label>बैकअप वापस लाएँ</label><input id="rs" type="file" accept=".json,application/json"></div>
 <div class="card"><b>ऐप लॉक</b><input id="np" type="password" inputmode="numeric" maxlength="6" placeholder="नया PIN (4 से 6 अंक)"><button id="sp">PIN लगाएँ</button>${S.pin?'<button id="rp">PIN हटाएँ</button>':''}<div class="m">PIN भूलने पर वापस नहीं मिलेगा। बैकअप रखें।</div></div>
 <div class="card"><b>हटाई हुई एंट्री</b>${S.entries.filter(e=>e.del).map(e=>`<div class="line m"><span>${dm(e.date)} ${esc(title(e))} ${rs(e.amt)}</span><button class="small" data-r="${esc(e.id)}">वापस लाएँ</button></div>`).join('')||'<div class="m">कोई नहीं</div>'}</div>`;
 V.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{delete S.entries.find(e=>e.id===b.dataset.r).del;await save();set()});
 $('bk').onclick=async()=>{const photos={};for(const id of new Set(S.entries.flatMap(e=>e.photos))){const p=await get('photos',id);if(p)photos[id]=p}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'thaili',v:1,entries:S.entries,jobs:S.jobs,photos})],{type:'application/json'}));a.download='thaili-backup-'+today()+'.json';a.click();S.lastBackup=today();await save();set()};
 $('rs').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(d.app!=='thaili'||!Array.isArray(d.entries))throw 0;
   for(const[k,p]of Object.entries(d.photos||{}))if(String(p).startsWith('data:image/'))await put('photos',k,p);
   let n=0;for(const key of['entries','jobs']){const have=new Set(S[key].map(x=>x.id));for(const x of d[key]||[])if(!have.has(x.id)){S[key].push(x);if(key==='entries')n++}}
   await save();alert(n+' एंट्री वापस आईं।');set()}catch(x){alert('यह बैकअप फ़ाइल सही नहीं है।')}};
 $('sp').onclick=async()=>{const p=$('np').value;if(!/^\d{4,6}$/.test(p))return alert('4 से 6 अंक लिखें।');S.pin=await hash(p);await save();alert('PIN लग गया।');set()};
 if($('rp'))$('rp').onclick=async()=>{S.pin='';await save();set()}}
$('pinGo').onclick=async()=>{if(await hash($('pinIn').value)===S.pin){$('lock').hidden=true;$('pinIn').value=''}else alert('गलत PIN')};
document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now();else if(S.pin&&hiddenAt&&Date.now()-hiddenAt>60000)$('lock').hidden=false});
let hiddenAt=0;
(async()=>{const o=indexedDB.open('thaili',1);o.onupgradeneeded=()=>{o.result.createObjectStore('kv');o.result.createObjectStore('photos')};DB=await req(o);
 S=await get('kv','state')||S;if(S.pin)$('lock').hidden=false;navigator.storage?.persist?.();
 if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js');
 await go('home')})();
