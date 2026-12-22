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
const T={mila:'मिला',kharch:'खर्च',wapas:'खर्च'};
const live=()=>S.items.filter(e=>!e.del).sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at);
const accs=()=>[...new Set([...(S.accs||[]),...live().map(e=>e.acc)])];
const names0=()=>[...new Set(live().map(e=>e.acc))];
function sum(l){let m=0,k=0;l.forEach(e=>e.type==='mila'?m+=e.amt:k+=e.amt);return{mila:R(m),kharch:R(k),bal:R(m-k)}}
const bal=s=>s.bal<0?'जेब से लगे '+rs(-s.bal):'बचा '+rs(s.bal);
/* 2400×15, 9000÷3, 100+50-20 जैसा हिसाब */
function calc(text){const t=String(text).replace(/[०-९]/g,d=>'०१२३४५६७८९'.indexOf(d)).replace(/[,\s₹]/g,'').replace(/[×xX]/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
 if(!/^\d*\.?\d+([-+*\/]\d*\.?\d+)*$/.test(t))return NaN;const p=t.split(/([-+*\/])/),a=[+p[0]];
 for(let i=1;i<p.length;i+=2){const o=p[i],n=+p[i+1];if(o==='*')a[a.length-1]*=n;else if(o==='/')a[a.length-1]/=n;else a.push(o==='-'?-n:n)}
 return R(a.reduce((x,y)=>x+y,0))}
/* पुरानी एंट्री को नए रूप में बदलना */
function old(list){const out=[];for(const e of list||[]){if(e.del||e.kind==='badla')continue;(e.splits||[]).forEach((s,i)=>{
 const type=e.kind==='aaya'||e.kind==='umila'?'mila':e.kind==='wapas'?'wapas':'kharch';
 out.push({id:e.id+'-'+i,at:e.at,date:e.date,acc:s.p,type,amt:s.amt,why:[e.note||(e.kind==='kharch'?e.cat:''),e.who&&e.who!==s.p?e.who:'',e.unpaid?'(दुकान को देना बाकी)':''].filter(Boolean).join(' '),photos:e.photos||[],log:[]})})}return out}
async function thumbs(ids){let h='';for(const i of ids||[]){const p=await get('photos',i);if(p)h+=`<img src="${esc(p)}" alt="बिल">`}return h}
const show=h=>{V.innerHTML=h;scrollTo(0,0)};
function home(){cur='home';
 show(accs().map(n=>{const s=sum(live().filter(e=>e.acc===n));return`<button class="card" data-open="${esc(n)}" style="text-align:left"><div class="line"><b>${esc(n)}</b><b class="${s.bal<0?'r':'g'}">${bal(s)}</b></div><div class="m">मिला ${rs(s.mila)} · खर्च ${rs(s.kharch)}</div></button>`}).join('')+
 `<form id="nf" class="card"><label>नया हिसाब</label><div class="row"><input id="nn" placeholder="नाम लिखें" required><button style="flex:0 0 90px">जोड़ें</button></div></form><button class="small" id="st">⚙️ बैकअप / PIN</button>`);
 $('nf').onsubmit=async ev=>{ev.preventDefault();const n=$('nn').value.trim();if(!n)return;S.accs=accs().includes(n)?accs():[...accs(),n];await save();account(n)};
 $('st').onclick=settings}
/* एक लाइन: पहले रुपये, फिर ब्योरा */
function line(t){const m=t.trim().match(/^\+?\s*((?:[0-9०-९,.₹]+\s*[-+×xX*÷\/−]\s*)*[0-9०-९,.₹]+)\s*(.*)$/);if(!m)return null;const amt=calc(m[1]),raw=m[1].replace(/[₹\s]/g,'');return amt>0?{amt,why:m[2].trim(),calc:/\d[-+×xX*÷\/−]/.test(raw)?raw:''}:null}
/* पेस्ट की हुई लाइन: खर्च, मिला, या छोड़ने वाली */
function smart(t){t=t.replace(/^\s*(?:[•*▪‣–—-]+|\d{1,3}[.)](?=\s))\s*/,'').trim();
 if(/^(total|टोटल|कुल|जोड़|शेष|बाकी बचा)/i.test(t))return null;
 const got=/^\+/.test(t)||/ने\s+दिए|ने\s+दिये|ने\s+दिया|से\s+(लिए|लिये|लिया|मिले|मिला)/.test(t),p=line(t);
 if(p)return{...p,type:got?'mila':''};
 const m=got&&t.match(/[0-9०-९][0-9०-९,]*/);if(!m)return null;const amt=calc(m[0]);
 return amt>0?{amt,why:t.replace(m[0],'').replace(/₹/g,'').replace(/\s+/g,' ').trim(),calc:'',type:'mila'}:null}
async function account(n,e){cur='acc:'+n;const l=live().filter(x=>x.acc===n),s=sum(l);let photos=[...(e?.photos||[])],busy=false,rows='';
 for(const x of l)rows+=`<div class="ln" data-id="${esc(x.id)}"><button data-a="edit"><b class="${x.type==='mila'?'g':''}">${x.type==='mila'?'+':''}${esc(x.calc||R(x.amt))}</b><span>${esc(x.why||(x.type==='mila'?'पैसा मिला':''))}<small>${dm(x.date)}${x.calc?' · = '+rs(x.amt):''}${x.photos.length?' · 📷':''}</small></span></button></div>`;
 show(`<button class="small" id="bk0">← वापस</button><h2>📒 ${esc(n)} का हिसाब</h2>
 <div class="card line"><b>पैसा मिला</b><b class="g">${rs(s.mila)}</b></div><div class="pad">${rows||'<p class="m" style="padding:10px">अभी कुछ नहीं लिखा।</p>'}</div>
 <div class="card"><div class="line"><span>कुल खर्च</span><b class="r">${rs(s.kharch)}</b></div><div class="line"><b>${s.bal<0?'जेब से लगे':'शेष बचा'}</b><b class="${s.bal<0?'r':'g'}">${rs(Math.abs(s.bal))}</b></div></div>
 <form id="f" class="card"><label>${e?'यह लाइन बदलें':'✏️ लिखें, या नोटपैड से कॉपी करके पेस्ट करें'}</label><textarea id="tx" rows="${e?2:3}" placeholder="30 कचोड़ी">${e?esc((e.calc||e.amt)+' '+e.why):''}</textarea>
 <div class="row"><button class="main" data-t="kharch">खर्च लिखो</button><button data-t="mila">➕ पैसा मिला</button></div>
 <label>📷 बिल की फ़ोटो (हो तो)</label><input id="pic" type="file" accept="image/*" multiple><div class="thumbs" id="th"></div></form>
 ${e?`<div data-id="${esc(e.id)}"><button data-a="del">🗑️ यह लाइन हटाओ</button></div><button id="no">रहने दें</button>`:''}${l.length?'<button id="pd">📄 PDF बनाएँ</button>':''}`);
 if(e)$('f').scrollIntoView();else if(l.length>6)$('f').scrollIntoView({block:'center'});
 $('bk0').onclick=home;if($('pd'))$('pd').onclick=()=>pdf(n);if($('no'))$('no').onclick=()=>account(n);
 const draw=async()=>{$('th').innerHTML=await thumbs(photos);$('th').querySelectorAll('img').forEach((im,i)=>im.onclick=()=>{if(confirm('यह फ़ोटो हटानी है?')){photos.splice(i,1);draw()}})};draw();
 $('pic').onchange=async ev=>{busy=true;for(const f of ev.target.files){try{const b=await createImageBitmap(f),k=Math.min(1,1280/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);const id=uid();await put('photos',id,c.toDataURL('image/jpeg',.7));photos.push(id)}catch(x){alert('फ़ोटो नहीं जुड़ी।')}}ev.target.value='';await draw();busy=false};
 $('f').onsubmit=async ev=>{ev.preventDefault();if(busy)return alert('फ़ोटो जुड़ रही है, फिर दबाएँ।');
  const texts=$('tx').value.split('\n').map(t=>t.trim()).filter(Boolean);
  if(!texts.length)return alert('पहले लाइन लिखें, जैसे: 30 कचोड़ी');
  const btn=ev.submitter.dataset.t,all=texts.map(smart),list=all.filter(Boolean).map(p=>({...p,type:btn==='mila'&&texts.length===1?'mila':p.type||btn})),skip=texts.filter((t,k)=>!all[k]);
  if(!list.length)return alert('लाइन में पहले रुपये लिखें, जैसे: 30 कचोड़ी');
  if(e&&texts.length>1)return alert('बदलते समय एक ही लाइन रखें।');
  if(texts.length>1){const k=sum(list);if(!confirm('खर्च: '+list.filter(x=>x.type!=='mila').length+' लाइन = '+rs(k.kharch)+'\nपैसा मिला: '+rs(k.mila)+(skip.length?'\n\nये लाइन नहीं जुड़ेंगी:\n'+skip.join('\n'):'')+'\n\nजोड़ दूँ?'))return}
  busy=true;const now=Date.now();
  list.forEach((p,k)=>{const x={id:e?.id||uid(),at:e?.at||now+k,date:e?.date||day(now),acc:n,type:p.type,amt:p.amt,why:p.why,calc:p.calc,photos:k===0?photos:[],log:e?.log||[]};
   if(e){x.log=[...(e.log||[]),{when:now,amt:e.amt,why:e.why}];S.items[S.items.findIndex(y=>y.id===e.id)]=x}else S.items.push(x)});
  await save();account(n)}}
async function pdf(n){const l=live().filter(e=>e.acc===n),s=sum(l);let pics='';
 const rows=l.map((e,i)=>`<tr><td>${i+1}</td><td>${dm(e.date)}</td><td>${esc(e.why||'—')}${e.calc?'<br><small>'+esc(e.calc)+'</small>':''}${e.log?.length?'<br><small>बदली गई</small>':''}</td><td>${e.type==='mila'?rs(e.amt):''}</td><td>${e.type==='mila'?'':rs(e.amt)}</td></tr>`).join('');
 for(const[i,e]of l.entries())for(const id of e.photos){const p=await get('photos',id);if(p)pics+=`<figure><figcaption>नंबर ${i+1}: ${esc(e.why)}, ${rs(e.amt)}</figcaption><img src="${esc(p)}"></figure>`}
 $('print').innerHTML=`<h2>${esc(n)} का हिसाब</h2><p>${dm(day(Date.now()))}</p><table><tr><th>#</th><th>तारीख</th><th>ब्योरा</th><th>मिला</th><th>खर्च</th></tr>${rows}</table><h3>मिला ${rs(s.mila)} · खर्च ${rs(s.kharch)} · ${bal(s)}</h3>${pics}`;
 await Promise.all([...$('print').querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));print()}
const hash=async p=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('thaili'+p)))].map(b=>b.toString(16).padStart(2,'0')).join('');
function merge(list){const have=new Set(S.items.map(x=>x.id));const add=list.filter(x=>x&&x.id&&!have.has(x.id)&&T[x.type]&&x.acc&&/^\d{4}-\d\d-\d\d$/.test(x.date)).map(x=>({...x,amt:+x.amt||0,at:+x.at||Date.now(),rate:+x.rate||0,qty:+x.qty||0,photos:x.photos||[],log:x.log||[]}));S.items.push(...add);return add.length}
function settings(){cur='set';show(`<button class="small" id="bk0">← वापस</button><div class="card"><b>बैकअप</b><div class="m">आखिरी: ${S.lastBackup?dm(S.lastBackup):'कभी नहीं'}</div><button class="main" id="bk">⬇️ बैकअप फ़ाइल (फ़ोटो समेत)</button><label>बैकअप वापस लाएँ</label><input id="rsf" type="file" accept=".json,application/json"></div>
 <div class="card"><b>ऐप लॉक</b><input id="np" type="password" inputmode="numeric" maxlength="6" placeholder="नया PIN (4 से 6 अंक)"><button id="sp">PIN लगाएँ</button>${S.pin?'<button id="rp">PIN हटाएँ</button>':''}<div class="m">PIN भूलने पर वापस नहीं मिलेगा।</div></div>
 <div class="card"><b>हटाई हुई एंट्री</b>${S.items.filter(e=>e.del).map(e=>`<div class="line m"><span>${esc(e.acc)} ${esc(e.why)} ${rs(e.amt)}</span><button class="small" data-r="${esc(e.id)}">वापस लाएँ</button></div>`).join('')||'<div class="m">कोई नहीं</div>'}</div>`);
 $('bk0').onclick=home;
 V.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{delete S.items.find(e=>e.id===b.dataset.r).del;await save();settings()});
 $('bk').onclick=async()=>{const photos={};for(const id of new Set(S.items.flatMap(e=>e.photos))){const p=await get('photos',id);if(p)photos[id]=p}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'thaili',v:2,items:S.items,accs:accs(),photos})],{type:'application/json'}));a.download='thaili-backup-'+day(Date.now())+'.json';a.click();S.lastBackup=day(Date.now());await save();settings()};
 $('rsf').onchange=async ev=>{try{const d=JSON.parse(await ev.target.files[0].text());if(d.app!=='thaili')throw 0;for(const[k,p]of Object.entries(d.photos||{}))if(String(p).startsWith('data:image/'))await put('photos',k,p);
   const n=merge(d.items||old(d.entries));S.accs=[...new Set([...accs(),...(d.accs||[]).map(String)])];await save();alert(n+' एंट्री वापस आईं।');settings()}catch(x){alert('यह बैकअप फ़ाइल सही नहीं है।')}};
 $('sp').onclick=async()=>{const p=$('np').value;if(!/^\d{4,6}$/.test(p))return alert('4 से 6 अंक लिखें।');S.pin=await hash(p);await save();alert('PIN लग गया।');settings()};
 if($('rp'))$('rp').onclick=async()=>{S.pin='';await save();settings()}}
document.querySelector('nav').remove();document.head.insertAdjacentHTML('beforeend','<style>.pad{margin-bottom:10px;background:#fffdf5;border-radius:12px;border:1px solid #ded9cd;overflow:hidden}.ln button{display:flex;gap:10px;text-align:left;margin:0;border:0;border-bottom:1px solid #cfd9e6;border-radius:0;background:none;font-weight:400;padding:8px 12px}.ln b{min-width:80px}.ln span{flex:1;overflow-wrap:anywhere}.ln small{display:block;color:#66716b;font-size:12px}textarea{font:inherit;width:100%;padding:12px;border-radius:10px;border:1px solid #ccc6b8;margin-bottom:8px}</style>');document.body.style.paddingBottom='20px';
document.addEventListener('click',async ev=>{const t=ev.target.closest('button');if(!t||!DB)return;
 if(t.dataset.open!==undefined)return account(t.dataset.open);
 const a=t.dataset.a;if(!a)return;const e=S.items.find(x=>x.id===t.closest('[data-id]').dataset.id);
 if(a==='edit')return account(e.acc,e);
 if(a==='del'){if(!confirm('यह एंट्री हटानी है?'))return;e.del=true;await save();account(e.acc)}});
$('pinGo').onclick=async()=>{if(await hash($('pinIn').value)===S.pin){$('lock').hidden=true;$('pinIn').value=''}else alert('गलत PIN')};
document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now();else if(S.pin&&hiddenAt&&Date.now()-hiddenAt>60000)$('lock').hidden=false});
(async()=>{const o=indexedDB.open('thaili',1);o.onupgradeneeded=()=>{o.result.createObjectStore('kv');o.result.createObjectStore('photos')};DB=await req(o);
 const now=await get('kv','v2');if(now)S=now;else{const p=await get('kv','state');if(p){S.items=old(p.entries);S.pin=p.pin||'';S.lastBackup=p.lastBackup||''}}
 if(!S.accs){S.accs=names0();if(!S.accs.length)S.accs=['माँ','पत्नी','मेरा']}
 if(S.pin)$('lock').hidden=false;navigator.storage?.persist?.();
 if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js');
 home()})();
