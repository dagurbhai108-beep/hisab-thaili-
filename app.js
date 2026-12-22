'use strict';
const $=i=>document.getElementById(i),V=$('v');
let DB,S={items:[],pin:'',lastBackup:''},cur='',hiddenAt=0;
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const get=(n,k)=>req(DB.transaction(n).objectStore(n).get(k));
const put=(n,k,v)=>new Promise((ok,no)=>{const t=DB.transaction(n,'readwrite');t.objectStore(n).put(v,k);t.oncomplete=ok;t.onabort=()=>no(t.error)});
async function save(){try{await put('kv','v2',S)}catch(e){alert('सेव नहीं हुआ! फ़ोन में जगह देखें।');throw e}}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const R=n=>Math.round(n*100)/100,rs=n=>'₹'+R(n).toLocaleString('en-IN');
const day=t=>{const d=new Date(t);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const dm=d=>d.split('-').reverse().join('-');
const tm=t=>new Date(t).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});
const T={mila:'पैसा मिला',kharch:'खर्च हुआ',wapas:'वापस दिया'};
const live=()=>S.items.filter(e=>!e.del).sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at);
const names=()=>[...new Set(live().map(e=>e.acc))];
function sum(l){const s={mila:0,kharch:0,wapas:0};l.forEach(e=>s[e.type]=R(s[e.type]+e.amt));s.bal=R(s.mila-s.kharch-s.wapas);return s}
const bal=s=>s.bal<0?'जेब से लगे '+rs(-s.bal):'बचा '+rs(s.bal);
/* पुरानी एंट्री को नए रूप में बदलना */
function old(list){const out=[];for(const e of list||[]){if(e.del||e.kind==='badla')continue;(e.splits||[]).forEach((s,i)=>{
 const type=e.kind==='aaya'||e.kind==='umila'?'mila':e.kind==='wapas'?'wapas':'kharch';
 out.push({id:e.id+'-'+i,at:e.at,date:e.date,acc:s.p,type,amt:s.amt,why:[e.note||(e.kind==='kharch'?e.cat:''),e.who&&e.who!==s.p?e.who:'',e.unpaid?'(दुकान को देना बाकी)':''].filter(Boolean).join(' '),photos:e.photos||[],log:[]})})}return out}
/* एक लाइन को समझना */
function parse(text){let t=' '+text.replace(/[०-९]/g,d=>'०१२३४५६७८९'.indexOf(d)).replace(/(\d),(?=\d)/g,'$1').replace(/रुपये|रुपया|रुपए|रूपये|रु\.?|₹/g,' ')+' ';
 const o={acc:'',type:'kharch',amt:0,rate:0,qty:0,why:''};
 if(/वापस|वापिस|लौटा/.test(t))o.type='wapas';else if(/घटा|खर्च|खरच/.test(t))o.type='kharch';else if(/जोड़|जोड|जमा|मिले|मिला|से [^।]*(लिए|लिये|लिया)/.test(t))o.type='mila';
 let m=t.match(/(?:^|\s)(.+?)\s+(के खाते|का खाता|के पैसे|के खाता)\s*(में से|में|से)?/);
 if(m){o.acc=m[1].trim();t=t.replace(m[0],' ')}
 else{const n=names().sort((a,b)=>b.length-a.length).find(n=>t.includes(' '+n+' '));
  if(n){o.acc=n;t=t.replace(new RegExp(' '+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'( (से|ने|को|के|का))? '),' ')}
  else if(m=t.match(/^\s*(\S+)\s+(से|ने)\s/)){o.acc=m[1];t=t.replace(m[0],' ')}}
 const num='(\\d+(?:\\.\\d+)?)';
 if(m=t.match(new RegExp(num+'\\s*(?:x|X|×|\\*|गुणा|इंटू|into)\\s*'+num))){o.rate=+m[1];o.qty=+m[2];o.amt=R(o.rate*o.qty);t=t.replace(m[0],' ')}
 else if(m=t.match(new RegExp(num+'\\s*(हजार|हज़ार|लाख)?'))){o.amt=R(+m[1]*(m[2]==='लाख'?1e5:m[2]?1e3:1));t=t.replace(m[0],' ')}
 t=t.replace(/(?<!के )(?<=\s)(लिए|लिये|लिया|मिले|मिला)(?=\s)/g,' ').replace(/(?<=\s)(वापस|वापिस|लौटाए|लौटाया|लौटा)(?=\s)/g,' ');
 if(o.type!=='kharch')t=t.replace(/(?<=\s)(दिए|दिये|दिया)(?=\s)/g,' ');
 o.why=t.replace(/(?<=\s)(जोड़ने|जोड़ना|जोड़ो|जोड़ें|जोड़|जोड दो|घटाने|घटाना|घटाओ|घटा|दो|दें|दे|हैं|है|कर|करो|कारण|खर्च हुए|खर्च हुआ|खर्च किए|खर्च)(?=\s)/g,' ').replace(/\s+/g,' ').trim().replace(/ को$/,'');
 return o}
async function thumbs(ids){let h='';for(const i of ids||[]){const p=await get('photos',i);if(p)h+=`<img src="${esc(p)}" alt="बिल">`}return h}
async function cards(list,run){let h='',b=0;const after={};for(const e of list){b=R(b+(e.type==='mila'?e.amt:-e.amt));after[e.id]=b}
 for(const e of [...list].reverse().slice(0,300))h+=`<div class="card" data-id="${esc(e.id)}"><div class="line"><b>${esc(e.why||(e.type==='kharch'?'कारण नहीं लिखा':T[e.type]))}</b><b class="${e.type==='mila'?'g':'r'}">${e.type==='mila'?'+':'−'}${rs(e.amt)}</b></div><div class="m">${run?'':esc(e.acc)+' · '}${T[e.type]} · ${dm(e.date)}, ${tm(e.at)}${e.qty?' · '+rs(e.rate)+' × '+e.qty:''}${run?(after[e.id]<0?' · तब जेब से लगे '+rs(-after[e.id]):' · तब बचा '+rs(after[e.id])):''}${e.log?.length?' · बदली गई':''}</div><div class="thumbs">${await thumbs(e.photos)}</div><button class="small" data-a="edit">बदलें</button><button class="small" data-a="del">हटाएँ</button></div>`;
 return h||'<p class="m">अभी कोई एंट्री नहीं।</p>'}
const show=h=>{V.innerHTML=h;scrollTo(0,0)};
async function home(){cur='home';const miss=live().filter(e=>!e.why&&e.type==='kharch'),stale=S.items.length&&(!S.lastBackup||Date.now()-Date.parse(S.lastBackup)>7*864e5);
 show(`<form id="qf" class="card"><b>✍️ एक लाइन में लिखें</b><input id="q1" placeholder="माँ के खाते से 500 घटाओ पटवारी को"><button class="main">आगे</button></form>
 ${miss.length?`<div class="card r" data-id="${esc(miss[0].id)}">❓ ${esc(miss[0].acc)}: ${rs(miss[0].amt)} किस लिए थे? (${miss.length} बाकी)<br><button class="small" data-a="edit">कारण लिखें</button></div>`:''}
 ${stale?'<div class="card r">⚠️ बैकअप ले लें (सेटिंग में)।</div>':''}
 <h2>खाते</h2>${names().map(n=>{const s=sum(live().filter(e=>e.acc===n));return`<div class="card" data-acc="${esc(n)}"><div class="line"><b>${esc(n)}</b><b class="${s.bal<0?'r':'g'}">${bal(s)}</b></div><div class="m">मिला ${rs(s.mila)} · खर्च ${rs(s.kharch)}${s.wapas?' · वापस दिया '+rs(s.wapas):''}</div><button class="small main" data-a="open">खाता खोलें</button></div>`}).join('')||'<p class="m">पहले "नया खाता" बनाएँ।</p>'}
 <button class="main" data-a="new">➕ नया खाता / पैसा मिला</button>`);
 $('qf').onsubmit=ev=>{ev.preventDefault();if($('q1').value.trim())form(parse($('q1').value),true)}}
async function account(n){cur='acc:'+n;const l=live().filter(e=>e.acc===n),s=sum(l);if(!l.length)return home();
 show(`<h2>${esc(n)} का खाता</h2><div class="card"><div class="line"><span>कुल मिला</span><b class="g">${rs(s.mila)}</b></div><div class="line"><span>कुल खर्च</span><b class="r">${rs(s.kharch)}</b></div><div class="line"><span>वापस दिया</span><b>${rs(s.wapas)}</b></div><div class="line"><b>${s.bal<0?'जेब से लगे':'बचा'}</b><b class="${s.bal<0?'r':'g'}">${rs(Math.abs(s.bal))}</b></div></div>
 <div data-acc="${esc(n)}"><button class="main" data-a="kharch">➖ खर्च हुआ</button><div class="row"><button data-a="mila">➕ और पैसा मिला</button><button data-a="wapas">↩️ वापस दिया</button></div><button data-a="pdf">📄 PDF बिल समेत</button></div>${await cards(l,true)}`)}
function form(e,fresh){const back=cur.startsWith('acc:')?cur.slice(4):'';cur='form';let photos=[...(e.photos||[])],busy=false;
 show(`<form id="f" class="card"><label>क्या हुआ?</label><select id="type">${Object.entries(T).map(([k,v])=>`<option value="${k}" ${k===e.type?'selected':''}>${v}</option>`).join('')}</select>
 <label>किसका खाता? (जैसे माँ, पत्नी)</label><input id="acc" list="names" required value="${esc(e.acc)}"><datalist id="names">${names().map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
 <label>किस लिए?</label><input id="why" value="${esc(e.why)}" placeholder="जैसे पटवारी, चाय, बस किराया">
 <label>कितने रुपये?</label><input id="amt" type="number" step="any" min="0.01" inputmode="decimal" required value="${e.amt||''}">
 <label>भाव × गिनती (चाहें तो, जैसे 2400 × 15)</label><div class="row"><input id="rate" type="number" step="any" min="0" placeholder="एक का भाव" value="${e.rate||''}"><input id="qty" type="number" step="any" min="0" placeholder="कितने" value="${e.qty||''}"></div>
 <label>तारीख</label><input id="date" type="date" required value="${e.date||day(Date.now())}">
 <label>📷 बिल की फ़ोटो (हो तो)</label><input id="pic" type="file" accept="image/*" multiple><div class="thumbs" id="th"></div>
 <button class="main" id="sv">${fresh?'हाँ, जोड़ो':'सेव करें'}</button><button type="button" id="no">रहने दें</button></form>`);
 const draw=async()=>{$('th').innerHTML=await thumbs(photos);$('th').querySelectorAll('img').forEach((im,i)=>im.onclick=()=>{if(confirm('यह फ़ोटो हटानी है?')){photos.splice(i,1);draw()}})};draw();
 $('rate').oninput=$('qty').oninput=()=>{if($('rate').value&&$('qty').value)$('amt').value=R($('rate').value*$('qty').value)};
 $('pic').onchange=async ev=>{busy=true;$('sv').disabled=true;for(const f of ev.target.files){try{const b=await createImageBitmap(f),k=Math.min(1,1280/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);const id=uid();await put('photos',id,c.toDataURL('image/jpeg',.7));photos.push(id)}catch(x){alert('फ़ोटो नहीं जुड़ी।')}}ev.target.value='';await draw();busy=false;$('sv').disabled=false};
 $('no').onclick=()=>back?account(back):home();
 $('f').onsubmit=async ev=>{ev.preventDefault();if(busy)return;const acc=$('acc').value.trim(),amt=R(+$('amt').value);if(!acc||!(amt>0))return alert('खाता और रुपये लिखें।');
  const x={id:e.id||uid(),at:e.at||Date.now(),date:$('date').value,acc,type:$('type').value,amt,why:$('why').value.trim(),rate:+$('rate').value||0,qty:+$('qty').value||0,photos,log:e.log||[]};
  if(x.rate&&x.qty&&R(x.rate*x.qty)!==amt){x.rate=0;x.qty=0}
  const i=S.items.findIndex(y=>y.id===x.id);if(i<0)S.items.push(x);else{const o=S.items[i];x.log=[...(o.log||[]),{when:Date.now(),amt:o.amt,why:o.why}];S.items[i]=x}
  await save();account(acc)}}
async function search(){cur='search';show('<input id="s" placeholder="🔍 चाय, पेट्रोल, माँ..."><div id="res"></div>');let run=0;
 const draw=async()=>{const n=++run,t=$('s').value.trim(),l=live().filter(e=>(e.acc+' '+e.why+' '+T[e.type]+' '+dm(e.date)).includes(t)),s=sum(l);const h=`<div class="card"><div class="line"><b>कुल खर्च</b><b class="r">${rs(s.kharch)}</b></div></div>`+await cards(l);if(n===run&&cur==='search')$('res').innerHTML=h};$('s').oninput=draw;await draw()}
async function pdf(n){const l=live().filter(e=>e.acc===n),s=sum(l);let pics='';
 const rows=l.map((e,i)=>`<tr><td>${i+1}</td><td>${dm(e.date)}<br><small>${tm(e.at)}</small></td><td>${esc(e.why||'—')}<br><small>${T[e.type]}${e.qty?' · '+rs(e.rate)+' × '+e.qty:''}${e.log?.length?' · बदली गई':''}</small></td><td>${e.type==='mila'?rs(e.amt):''}</td><td>${e.type==='mila'?'':rs(e.amt)}</td><td>${e.photos.length?'है':'नहीं'}</td></tr>`).join('');
 for(const[i,e]of l.entries())for(const id of e.photos){const p=await get('photos',id);if(p)pics+=`<figure><figcaption>नंबर ${i+1}: ${esc(e.why)}, ${rs(e.amt)}, ${dm(e.date)}</figcaption><img src="${esc(p)}"></figure>`}
 $('print').innerHTML=`<h2>${esc(n)} का हिसाब</h2><p>${dm(day(Date.now()))}</p><table><tr><th>#</th><th>तारीख</th><th>किस लिए</th><th>मिला</th><th>गया</th><th>बिल</th></tr>${rows}</table><h3>मिला ${rs(s.mila)} · खर्च ${rs(s.kharch)} · वापस ${rs(s.wapas)} · ${bal(s)}</h3>${pics}`;
 await Promise.all([...$('print').querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));print()}
const hash=async p=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('thaili'+p)))].map(b=>b.toString(16).padStart(2,'0')).join('');
function merge(list){const have=new Set(S.items.map(x=>x.id));const add=list.filter(x=>x&&x.id&&!have.has(x.id)&&T[x.type]&&x.acc&&/^\d{4}-\d\d-\d\d$/.test(x.date)).map(x=>({...x,amt:+x.amt||0,at:+x.at||Date.now(),rate:+x.rate||0,qty:+x.qty||0,photos:x.photos||[],log:x.log||[]}));S.items.push(...add);return add.length}
function settings(){cur='set';show(`<div class="card"><b>बैकअप</b><div class="m">आखिरी: ${S.lastBackup?dm(S.lastBackup):'कभी नहीं'}</div><button class="main" id="bk">⬇️ बैकअप फ़ाइल (फ़ोटो समेत)</button><label>बैकअप वापस लाएँ</label><input id="rsf" type="file" accept=".json,application/json"></div>
 <div class="card"><b>ऐप लॉक</b><input id="np" type="password" inputmode="numeric" maxlength="6" placeholder="नया PIN (4 से 6 अंक)"><button id="sp">PIN लगाएँ</button>${S.pin?'<button id="rp">PIN हटाएँ</button>':''}<div class="m">PIN भूलने पर वापस नहीं मिलेगा।</div></div>
 <div class="card"><b>हटाई हुई एंट्री</b>${S.items.filter(e=>e.del).map(e=>`<div class="line m"><span>${esc(e.acc)} ${esc(e.why)} ${rs(e.amt)}</span><button class="small" data-r="${esc(e.id)}">वापस लाएँ</button></div>`).join('')||'<div class="m">कोई नहीं</div>'}</div>`);
 V.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{delete S.items.find(e=>e.id===b.dataset.r).del;await save();settings()});
 $('bk').onclick=async()=>{const photos={};for(const id of new Set(S.items.flatMap(e=>e.photos))){const p=await get('photos',id);if(p)photos[id]=p}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'thaili',v:2,items:S.items,photos})],{type:'application/json'}));a.download='thaili-backup-'+day(Date.now())+'.json';a.click();S.lastBackup=day(Date.now());await save();settings()};
 $('rsf').onchange=async ev=>{try{const d=JSON.parse(await ev.target.files[0].text());if(d.app!=='thaili')throw 0;for(const[k,p]of Object.entries(d.photos||{}))if(String(p).startsWith('data:image/'))await put('photos',k,p);
   const n=merge(d.items||old(d.entries));await save();alert(n+' एंट्री वापस आईं।');settings()}catch(x){alert('यह बैकअप फ़ाइल सही नहीं है।')}};
 $('sp').onclick=async()=>{const p=$('np').value;if(!/^\d{4,6}$/.test(p))return alert('4 से 6 अंक लिखें।');S.pin=await hash(p);await save();alert('PIN लग गया।');settings()};
 if($('rp'))$('rp').onclick=async()=>{S.pin='';await save();settings()}}
document.querySelector('nav').innerHTML=[['home','🏠','घर'],['add','➕','एंट्री'],['search','🔍','खोज'],['set','⚙️','सेटिंग']].map(([k,i,n])=>`<button data-go="${k}">${i}<br>${n}</button>`).join('');
document.addEventListener('click',async ev=>{const t=ev.target.closest('button');if(!t||!DB)return;
 if(t.dataset.go)return t.dataset.go==='add'?form({type:'kharch',acc:cur.startsWith('acc:')?cur.slice(4):''},true):({home,search,set:settings})[t.dataset.go]();
 const a=t.dataset.a;if(!a)return;const n=t.closest('[data-acc]')?.dataset.acc,id=t.closest('[data-id]')?.dataset.id,e=S.items.find(x=>x.id===id);
 if(a==='new')return form({type:'mila',acc:''},true);
 if(a==='open')return account(n);
 if(a==='pdf')return pdf(n);
 if(T[a]){cur='acc:'+n;return form({type:a,acc:n},true)}
 if(a==='edit'){if(cur.startsWith('acc:'))cur='acc:'+e.acc;return form(e)}
 if(a==='del'){if(!confirm('यह एंट्री हटानी है?'))return;e.del=true;await save();return cur.startsWith('acc:')?account(e.acc):search()}});
$('pinGo').onclick=async()=>{if(await hash($('pinIn').value)===S.pin){$('lock').hidden=true;$('pinIn').value=''}else alert('गलत PIN')};
document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now();else if(S.pin&&hiddenAt&&Date.now()-hiddenAt>60000)$('lock').hidden=false});
(async()=>{const o=indexedDB.open('thaili',1);o.onupgradeneeded=()=>{o.result.createObjectStore('kv');o.result.createObjectStore('photos')};DB=await req(o);
 const now=await get('kv','v2');if(now)S=now;else{const p=await get('kv','state');if(p){S.items=old(p.entries);S.pin=p.pin||'';S.lastBackup=p.lastBackup||''}}
 if(S.pin)$('lock').hidden=false;navigator.storage?.persist?.();
 if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js');
 await home()})();
