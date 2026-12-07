'use strict';
const SB_URL='https://xnqhbicvmjzqxzqnatqp.supabase.co',SB_KEY='sb_publishable_mVvI7bFqNltSEXdX_qjPGw_zyK8v6Q4';
const $=x=>document.getElementById(x),sb=window.supabase?.createClient(SB_URL,SB_KEY,{auth:{storageKey:'pauta-auth-v1'}});
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),today=()=>iso(new Date()),uid=()=>crypto.randomUUID().replace(/-/g,'');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const parse=s=>{let [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)},addDays=(s,n)=>{let d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
const weekStart=s=>{let d=parse(s),w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return iso(d)},monthOf=s=>s.slice(0,7),shiftMonth=(m,n)=>{let [y,k]=m.split('-').map(Number),d=new Date(y,k-1+n,1);return d.getFullYear()+'-'+pad(d.getMonth()+1)};
const fmtDay=s=>parse(s).toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'}),fmtShort=s=>parse(s).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}),cap=s=>s.charAt(0).toUpperCase()+s.slice(1),fmtMonth=m=>cap(parse(m+'-01').toLocaleDateString('pt-BR',{month:'long',year:'numeric'}));
const CH=[['ig_story','Stories','#c2577a'],['ig_feed','Feed','#8a5bb0'],['li','LinkedIn','#2f6f9f'],['x','X','#2b2b2b']],chName=c=>CH.find(x=>x[0]===c)?.[1]||c,chColor=c=>CH.find(x=>x[0]===c)?.[2]||'#7d3a2a';
const ST=[['ideia','Ideia'],['producao','Em produção'],['agendado','Agendado'],['publicado','Publicado']],stName=s=>ST.find(x=>x[0]===s)?.[1]||s;
const initial=()=>({version:1,goals:{ig_story:{target:5,period:'week'},ig_feed:{target:3,period:'week'},li:{target:2,period:'week'},x:{target:5,period:'week'}},posts:[],drive:{folder:''}});
const okId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(x),okDate=x=>x===''||/^\d{4}-\d{2}-\d{2}$/.test(x);
const validPost=p=>p&&okId(p.id)&&typeof p.title==='string'&&typeof p.text==='string'&&Array.isArray(p.channels)&&p.channels.every(c=>CH.some(x=>x[0]===c))&&ST.some(x=>x[0]===p.status)&&okDate(p.date)&&Array.isArray(p.tags)&&p.tags.every(t=>typeof t==='string')&&typeof p.created==='string'&&(p.link===undefined||p.link===''||typeof p.link==='string'&&/^https?:\/\/\S+$/i.test(p.link)&&p.link.length<=600);
const okGoals=G=>G&&typeof G==='object'&&CH.every(([c])=>{let g=G[c];return g&&Number.isInteger(g.target)&&g.target>=0&&g.target<=500&&['week','month'].includes(g.period)});
const valid=s=>s?.version===1&&okGoals(s.goals)&&(s.goalHistory===undefined||Array.isArray(s.goalHistory)&&s.goalHistory.every(e=>e&&/^\d{4}-\d{2}-\d{2}$/.test(e.from)&&okGoals(e.goals)))&&Array.isArray(s.posts)&&s.posts.every(validPost)&&s.drive&&typeof s.drive.folder==='string'&&(s.about===undefined||typeof s.about==='string');
let gen={list:[],source:'',busy:false,theme:'',chan:''},state=initial(),user=null,revision=null,tab='home',busy=false,week=weekStart(today()),month=monthOf(today()),fStatus='',fChan='',search='',media=[],editing=null,pending=[],removed=[],dMode='mes',dMonth=monthOf(today()),dYear=today().slice(0,4),dChan='',dShown=36;
const status=s=>$('status').textContent=s;
const tabs=[['home','Painel'],['ideas','Ideias'],['done','Feitos'],['agenda','Agenda'],['goals','Metas'],['settings','Ajustes']];

/* ---------- Nuvem ---------- */
async function load(u){user=u;revision=null;state=initial();media=[];$('login').hidden=true;$('app').hidden=true;
 let {data,error}=await sb.from('pauta_state').select('data,updated_at').eq('user_id',u.id).maybeSingle();
 if(error){$('login').hidden=false;$('loginmsg').textContent='Erro ao carregar: '+error.message;return}
 if(data){if(!valid(data.data)){$('login').hidden=false;$('loginmsg').textContent='Dados incompatíveis. Nenhum dado foi substituído.';return}state=data.data;revision=data.updated_at}
 $('app').hidden=false;status('✓ Dados carregados da nuvem');render();loadMedia()}
async function loadMedia(){let {data,error}=await sb.from('pauta_media').select('id,post_id,drive_id,name,thumb,created_at').eq('user_id',user.id).order('created_at');if(error){status('⚠ Fotos não carregadas: '+error.message);return}media=data||[];render()}
async function persist(next){if(!user||busy)throw Error('Aguarde a operação anterior.');busy=true;status('Salvando…');
 try{let updated_at=new Date().toISOString(),q=revision?sb.from('pauta_state').update({data:next,updated_at}).eq('user_id',user.id).eq('updated_at',revision):sb.from('pauta_state').insert({user_id:user.id,data:next,updated_at});
  let {data,error}=await q.select('updated_at').maybeSingle();if(error)throw error;if(!data)throw Error('Os dados mudaram em outro aparelho. Recarregue antes de editar.');
  state=next;revision=data.updated_at;status('✓ Salvo na nuvem · '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));render()}
 catch(e){status('⚠ Alteração não salva: '+e.message);throw e}finally{busy=false}}
async function modify(fn){let next=structuredClone(state);fn(next);await persist(next)}

/* ---------- Login ---------- */
$('loginform').onsubmit=async e=>{e.preventDefault();$('loginmsg').textContent='Entrando…';try{let {data,error}=await sb.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)throw error;await load(data.user)}catch(e){$('loginmsg').textContent=e.message}};
$('signup').onclick=async()=>{try{let {data,error}=await sb.auth.signUp({email:$('email').value,password:$('password').value,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;if(data.session)await load(data.user);else $('loginmsg').textContent='Confira seu e-mail para confirmar a conta.'}catch(e){$('loginmsg').textContent=e.message}};
$('google').onclick=async()=>{try{let {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)throw error}catch(e){$('loginmsg').textContent=e.message}};
async function logout(){if(busy)return;let {error}=await sb.auth.signOut();if(error){status(error.message);return}user=null;state=initial();revision=null;media=[];drive.token=null;$('app').hidden=true;$('login').hidden=false;$('password').value='';$('loginmsg').textContent=''}

/* ---------- Google Drive ---------- */
const drive={token:null,exp:0,email:''};
async function driveToken(){if(drive.token&&Date.now()<drive.exp)return drive.token;
 let {data:{session}}=await sb.auth.getSession();if(!session)throw Error('Entre novamente no Pauta.');
 let r=await fetch(SB_URL+'/functions/v1/pauta-drive',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+session.access_token},body:JSON.stringify({action:'token'})}).catch(()=>{throw Error('Sem conexão. Tente de novo.')});
 let j=await r.json().catch(()=>({}));if(!r.ok||!j.access_token){let e=Error(j.error||'Não foi possível falar com o Google Drive.');e.code=j.code;throw e}
 drive.token=j.access_token;drive.exp=Date.now()+Math.max(60,(j.expires_in||3600)-120)*1000;drive.email=j.email||'';return drive.token}
async function driveFetch(url,opt={},retry=true){let t=await driveToken(),r;try{r=await fetch(url,{...opt,headers:{...(opt.headers||{}),Authorization:'Bearer '+t}})}catch{throw Error('Sem conexão com o Google Drive. Tente de novo.')}
 if(r.status===401&&retry){drive.token=null;return driveFetch(url,opt,false)}
 if(!r.ok){let j=await r.json().catch(()=>({}));let e=Error(j.error?.message||'Erro do Google Drive ('+r.status+').');e.status=r.status;throw e}return r}
async function ensureFolder(){let f=state.drive.folder;
 if(f){try{let j=await (await driveFetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(f)+'?fields=id,trashed')).json();if(!j.trashed)return f}catch(e){if(e.status!==404)throw e}}
 let q=encodeURIComponent("name='Pauta' and mimeType='application/vnd.google-apps.folder' and 'root' in parents and trashed=false");
 let found=(await (await driveFetch('https://www.googleapis.com/drive/v3/files?q='+q+'&fields=files(id)&pageSize=1')).json()).files?.[0]?.id;
 if(!found)found=(await (await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Pauta',mimeType:'application/vnd.google-apps.folder'})})).json()).id;
 if(!okId(found))throw Error('O Google não retornou a pasta Pauta.');
 if(found!==f)await modify(s=>{s.drive.folder=found});return found}
async function driveUpload(file,name,folder){let mime=file.type||'application/octet-stream',meta={name,parents:[folder]};
 if(file.size>5*1024*1024){let init=await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name',{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':mime,'X-Upload-Content-Length':String(file.size)},body:JSON.stringify(meta)});
  let url=init.headers.get('Location');if(!url||!/^https:\/\/www\.googleapis\.com\//.test(url))throw Error('O Google não abriu o envio do arquivo.');
  return (await driveFetch(url,{method:'PUT',headers:{'Content-Type':mime},body:file})).json()}
 let b='pauta'+uid(),body=new Blob(['--'+b+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+b+'\r\nContent-Type: '+mime+'\r\n\r\n',file,'\r\n--'+b+'--\r\n']);
 return (await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body})).json()}
async function makeThumb(file){try{let bmp;try{bmp=await createImageBitmap(file)}catch{bmp=await new Promise((ok,no)=>{let i=new Image(),u=URL.createObjectURL(file);i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);no()};i.src=u})}
 let w=bmp.width,h=bmp.height,s=Math.min(1,320/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);let d=c.toDataURL('image/jpeg',.72);return d.length<190000?d:''}catch{return ''}}
const safeName=s=>String(s||'post').replace(/[\\/:*?"<>|#%]+/g,' ').replace(/\s+/g,' ').trim().slice(0,60)||'post';
async function uploadPhotos(post,files){if(!files.length)return 0;let folder=await ensureFolder(),n=0,base=(post.date||today())+' '+safeName(post.title),have=media.filter(m=>m.post_id===post.id).length;
 for(let f of files){status('Enviando foto '+(n+1)+' de '+files.length+' para o Drive…');let ext=(f.name.match(/\.[a-zA-Z0-9]{1,5}$/)||['.jpg'])[0].toLowerCase();
  let up=await driveUpload(f,base+' - '+(have+n+1)+ext,folder);if(!up?.id)throw Error('O Google não confirmou o envio.');
  let thumb=await makeThumb(f),{data,error}=await sb.from('pauta_media').insert({user_id:user.id,post_id:post.id,drive_id:up.id,name:up.name||f.name,thumb}).select('id,post_id,drive_id,name,thumb,created_at').single();
  if(error)throw Error('Foto enviada ao Drive, mas não registrada no app: '+error.message);media.push(data);n++}
 return n}

/* ---------- Cálculos ---------- */
const postsOf=(c,from,to)=>state.posts.filter(p=>p.status==='publicado'&&p.date>=from&&p.date<=to&&p.channels.includes(c));
const planned=(c,from,to)=>state.posts.filter(p=>p.status!=='publicado'&&p.date&&p.date>=from&&p.date<=to&&p.channels.includes(c));
function range(period,ref){if(period==='week'){let a=weekStart(ref);return [a,addDays(a,6)]}let m=monthOf(ref),[y,k]=m.split('-').map(Number);return [m+'-01',m+'-'+pad(new Date(y,k,0).getDate())]}
const titleOf=p=>p.title||(p.text?p.text.split('\n')[0].slice(0,80):'')||(p.channels.length?'Post no '+chName(p.channels[0]):'Sem título'),late=p=>p.status!=='publicado'&&p.date&&p.date<today();
const photosOf=id=>media.filter(m=>m.post_id===id);
const hist=s=>(s.goalHistory?.length?s.goalHistory:[{from:'2000-01-01',goals:s.goals}]).slice().sort((x,y)=>x.from.localeCompare(y.from));
const goalsAt=(s,day)=>{let h=hist(s);return (h.filter(e=>e.from<=day).pop()||h[0]).goals},goalAt=(c,day)=>goalsAt(state,day)[c];
const fmtFull=s=>parse(s).toLocaleDateString('pt-BR');

/* ---------- Renderização ---------- */
const chips=p=>p.channels.map(c=>`<span class="chip" style="--c:${chColor(c)}">${esc(chName(c))}</span>`).join('')+`<span class="chip st ${p.status}">${esc(stName(p.status))}</span>`+(late(p)?'<span class="chip late">Atrasado</span>':'');
const thumbs=(id,edit)=>{let ph=photosOf(id);return ph.length?`<div class="thumbs">${ph.map(m=>`<a href="https://drive.google.com/file/d/${encodeURIComponent(m.drive_id)}/view" target="_blank" rel="noopener" title="${esc(m.name)}">${m.thumb&&m.thumb.startsWith('data:image/jpeg;base64,')?`<img src="${m.thumb}" alt="" loading="lazy">`:'🖼'}${edit?`<span class="x" data-rm="${esc(m.id)}" title="Tirar do app">×</span>`:''}</a>`).join('')}</div>`:''};
function postRow(p){let next=ST.findIndex(s=>s[0]===p.status)+1;return `<div class="post"><div class="body"><div>${chips(p)}</div><h3>${esc(titleOf(p))}</h3>${p.text&&p.title?`<p>${esc(p.text)}</p>`:''}<small>${p.date?(p.status==='publicado'?'Publicado em ':'Para ')+fmtDay(p.date):'Sem data'}${p.tags.length?' · #'+p.tags.map(esc).join(' #'):''}</small>${p.link?`<div style="margin-top:6px"><a href="${esc(p.link)}" target="_blank" rel="noopener" style="color:#7d3a2a;font-weight:600;font-size:13px">↗ Ver post</a></div>`:''}${thumbs(p.id)}</div><div class="side"><button data-edit="${p.id}">Editar</button>${next<ST.length?`<button data-next="${p.id}" class="primary">→ ${esc(ST[next][1])}</button>`:''}</div></div>`}
function render(){if(!user)return;
 $('nav').innerHTML=tabs.map(([k,n])=>`<button class="${tab===k?'on':''}" data-tab="${k}">${n}</button>`).join('');$('heading').textContent=tabs.find(t=>t[0]===tab)[1];
 $('newpost').hidden=$('newdone').hidden=tab==='settings'||tab==='goals';if(tab==='done')$('newpost').hidden=true;
 $('content').innerHTML=({home,ideas,done,agenda,goals,settings})[tab]()}
function home(){let [a,b]=[week,addDays(week,6)],isNow=week===weekStart(today()),tot=0,goal=0;
 let tiles=CH.map(([c,n,col])=>{let g=goalAt(c,b),[f,t]=g.period==='week'?[a,b]:range('month',a<=today()&&today()<=b?today():a),done=postsOf(c,f,t).length,plan=planned(c,f,t).length;if(g.period==='week'){tot+=done;goal+=g.target}
  let pct=g.target?Math.min(100,done/g.target*100):0,pp=g.target?Math.min(100-pct,plan/g.target*100):0;
  return `<div class="tile" style="--c:${col}"><small>${n} · ${g.period==='week'?'semana':'mês'}</small><strong>${done}${g.target?' / '+g.target:''}</strong><div class="bar"><i style="width:${pct}%"></i><b style="left:${pct}%;width:${pp}%"></b></div><small>${g.target?(done>=g.target?'Meta batida ✓':'Faltam '+(g.target-done)):'Sem meta'}${plan?' · '+plan+' na fila':''}</small></div>`}).join('');
 let up=state.posts.filter(p=>p.status!=='publicado'&&p.date&&p.date>=today()).sort((x,y)=>x.date.localeCompare(y.date)).slice(0,6),lt=state.posts.filter(late).sort((x,y)=>x.date.localeCompare(y.date)),ideas=state.posts.filter(p=>p.status==='ideia').length;
 return `<div class="card hero"><div class="row"><small>${isNow?'Esta semana':'Semana'} · ${fmtShort(a)} a ${fmtShort(b)}</small><div class="weeknav"><button id="prevw" aria-label="Semana anterior">‹</button><button id="nextw" aria-label="Próxima semana">›</button></div></div><h2>${tot} de ${goal} posts</h2><small>publicados nas metas semanais · ${ideas} ideia${ideas===1?'':'s'} no banco</small></div>
 <div class="grid four">${tiles}</div>
 <div class="card"><form class="quick" id="quick"><input id="quicktitle" placeholder="Anotar ideia rápida…" maxlength="200"><button class="primary">Salvar</button></form></div>
 ${lt.length?`<div class="card"><h3>Atrasados</h3>${lt.map(postRow).join('')}</div>`:''}
 <div class="card"><h3>Próximos</h3>${up.length?up.map(postRow).join(''):'<p class="empty">Nada agendado. Que tal dar data a uma ideia?</p>'}</div>`}
function ideas(){let q=search.trim().toLowerCase(),list=state.posts.filter(p=>(!fStatus||p.status===fStatus)&&(!fChan||p.channels.includes(fChan))&&(!q||(p.title+' '+p.text+' '+p.tags.join(' ')).toLowerCase().includes(q)));
 list.sort((x,y)=>(x.status==='publicado')-(y.status==='publicado')||(x.date||'9999').localeCompare(y.date||'9999')||String(y.created).localeCompare(String(x.created)));
 return genCard()+`<div class="filters">${[['','Todas'],...ST].map(([k,n])=>`<button data-fs="${k}" class="${fStatus===k?'on':''}">${n} <small>${k?state.posts.filter(p=>p.status===k).length:state.posts.length}</small></button>`).join('')}</div>
 <div class="filters">${[['','Todas as redes'],...CH].map(([k,n])=>`<button data-fc="${k}" class="${fChan===k?'on':''}">${n}</button>`).join('')}</div>
 <input id="search" type="search" placeholder="Buscar por título, texto ou #tag" value="${esc(search)}">
 <div class="card">${list.length?list.map(postRow).join(''):'<p class="empty">Nenhum post por aqui ainda.</p>'}</div>`}
function agenda(){let [y,k]=month.split('-').map(Number),last=new Date(y,k,0).getDate(),days=[];
 for(let d=1;d<=last;d++){let s=month+'-'+pad(d),ps=state.posts.filter(p=>p.date===s);if(ps.length)days.push(`<div class="day"><h3 class="${s===today()?'today':''}">${fmtDay(s)}${s===today()?' · hoje':''}</h3>${ps.map(postRow).join('')}</div>`)}
 let nodate=state.posts.filter(p=>!p.date&&p.status!=='publicado').length;
 return `<div class="card"><div class="row"><h3>${fmtMonth(month)}</h3><div class="weeknav"><button id="prevm" aria-label="Mês anterior">‹</button><button id="todaym">Hoje</button><button id="nextm" aria-label="Próximo mês">›</button></div></div>${days.length?days.join(''):'<p class="empty">Nada com data neste mês.</p>'}${nodate?`<p class="note">${nodate} ideia${nodate===1?'':'s'} ainda sem data — veja na aba Ideias.</p>`:''}</div>`}
function goals(){let rows=[];for(let i=7;i>=0;i--){let a=addDays(weekStart(today()),-7*i);rows.push(`<tr><td>${fmtShort(a)}</td>${CH.map(([c])=>{let g=goalAt(c,addDays(a,6)),n=postsOf(c,a,addDays(a,6)).length;return g.period==='week'&&g.target?`<td class="${n>=g.target?'ok':'no'}">${n}/${g.target}</td>`:`<td>${n}</td>`}).join('')}</tr>`)}
 let mrows=[];for(let i=5;i>=0;i--){let m=shiftMonth(monthOf(today()),-i),[f,t]=range('month',m+'-01');mrows.push(`<tr><td>${cap(parse(m+'-01').toLocaleDateString('pt-BR',{month:'short'}).replace('.',''))}/${m.slice(2,4)}</td>${CH.map(([c])=>{let g=goalAt(c,t),n=postsOf(c,f,t).length;return g.period==='month'&&g.target?`<td class="${n>=g.target?'ok':'no'}">${n}/${g.target}</td>`:`<td>${n}</td>`}).join('')}</tr>`)}
 let G=goalsAt(state,today()),H=hist(state),desc=g=>CH.map(([c,n])=>n+' '+g[c].target+(g[c].period==='week'?'/sem':'/mês')).join(' · ');
 return `<div class="card"><h3>Suas metas</h3><form id="goalform">${CH.map(([c,n,col])=>`<label style="color:${col}">${n}</label><div class="quick"><input type="number" min="0" max="500" step="1" name="t_${c}" value="${G[c].target}" aria-label="Meta ${n}"><select name="p_${c}" aria-label="Período ${n}"><option value="week" ${G[c].period==='week'?'selected':''}>por semana</option><option value="month" ${G[c].period==='month'?'selected':''}>por mês</option></select></div>`).join('')}<label for="g_from">Valendo a partir de</label><input id="g_from" name="from" type="date" required value="${weekStart(today())}"><button class="primary" style="margin-top:14px;width:100%">Salvar metas</button></form>
 <p class="note">A meta nova vale da data escolhida em diante. Semanas e meses anteriores continuam comparados com a meta que valia na época. Para registrar uma meta antiga, escolha uma data no passado.</p></div>
 <div class="card"><h3>Histórico de metas</h3>${H.slice().reverse().map(e=>`<div class="post"><div class="body"><small><b>${e.from==='2000-01-01'?'Desde o início':'A partir de '+fmtFull(e.from)}</b></small><p style="-webkit-line-clamp:unset">${esc(desc(e.goals))}</p></div>${H.length>1?`<div class="side"><button data-delgoal="${e.from}" class="danger">Apagar</button></div>`:''}</div>`).join('')}<p class="note">Conta como feito o post marcado como <b>Publicado</b>, na data de publicação. Um post em várias redes conta uma vez para cada rede. Semanas vão de segunda a domingo.</p></div>
 <div class="card"><h3>Últimas semanas</h3><table><tr><th>Semana</th>${CH.map(c=>`<th>${c[1]}</th>`).join('')}</tr>${rows.join('')}</table></div>
 <div class="card"><h3>Últimos meses</h3><table><tr><th>Mês</th>${CH.map(c=>`<th>${c[1]}</th>`).join('')}</tr>${mrows.join('')}</table></div>`}
function settings(){return `<div class="card"><h3>Google Drive</h3><p class="note">As fotos originais vão para a pasta <b>Pauta</b> no seu Google Drive. O app guarda só uma miniatura e o link. Usa a mesma conexão com o Drive feita no Postal.</p><p id="drivestate" class="note">${drive.email?'Conectado como '+esc(drive.email):'Ainda não testado nesta sessão.'}</p><div class="row"><button id="drivetest">Testar conexão</button>${state.drive.folder?`<a href="https://drive.google.com/drive/folders/${encodeURIComponent(state.drive.folder)}" target="_blank" rel="noopener"><button type="button">Abrir pasta no Drive</button></a>`:''}<a href="https://ventinjadi.github.io/Postal/" target="_blank" rel="noopener"><button type="button">Abrir Postal</button></a></div></div>
 <div class="card"><h3>Backup</h3><p class="note">Exporta ideias, posts e metas em JSON. As fotos continuam no Drive.</p><div class="row"><button id="export">Exportar</button><label class="ghost" style="margin:0"><input type="file" id="import" accept="application/json" hidden><span class="chip st" style="padding:10px 14px;font-size:14px;cursor:pointer">Importar backup</span></label></div></div>
 <div class="card"><div class="row"><small>${esc(user.email||'')}</small><button id="logout">Sair</button></div></div>`}

/* ---------- Feitos (no estilo do Garimpo) ---------- */
const PASTEL={ig_story:'#f2c2db',ig_feed:'#dccdf0',li:'#bdd9f4',x:'#f7dc83'},pastel=c=>PASTEL[c]||'#cbdcaf';
const okThumb=m=>m&&typeof m.thumb==='string'&&m.thumb.startsWith('data:image/jpeg;base64,');
const doneList=()=>state.posts.filter(p=>p.status==='publicado'&&p.date);
const byNew=(x,y)=>y.date.localeCompare(x.date)||String(y.created).localeCompare(String(x.created));
const cover=p=>photosOf(p.id).find(okThumb);
const face=(p,n=70)=>{let m=cover(p);return m?`<img src="${m.thumb}" alt="" loading="lazy">`:`<span class="ph" style="background:${pastel(p.channels[0])}">${esc([...titleOf(p)].slice(0,n).join(''))}</span>`};
function dtile(p,big){let n=photosOf(p.id).length;return `<button type="button" class="dtile${big?' big':''}" data-view="${esc(p.id)}" title="${esc(titleOf(p))}">${face(p,big?140:70)}<span class="dots">${p.channels.map(c=>`<i style="background:${chColor(c)}"></i>`).join('')}</span>${n>1?`<span class="cnt">${n} fotos</span>`:p.link&&!n?'<span class="cnt">↗</span>':''}</button>`}
function dfolder(c,n,l){let cov=[...l].sort((x,y)=>!!cover(y)-!!cover(x)||byNew(x,y)).slice(0,4);return `<button type="button" class="dfolder" data-dc="${c}" style="--p:${pastel(c)}"><div class="cover n${cov.length}">${cov.map(p=>`<span>${face(p,40)}</span>`).join('')}</div><div class="fname"><b>${esc(n)}</b><small>${l.length} post${l.length===1?'':'s'}${l[0]?' · último em '+fmtShort(l[0].date):''}</small></div></button>`}
function done(){let all=doneList(),inP=dMode==='ano'?p=>p.date.startsWith(dYear):dMode==='mes'?p=>p.date.startsWith(dMonth):()=>true;
 let a=all.filter(inP).sort(byNew),list=a.filter(p=>!dChan||p.channels.includes(dChan)),photos=a.reduce((n,p)=>n+photosOf(p.id).length,0);
 let label=dMode==='mes'?fmtMonth(dMonth):dMode==='ano'?dYear:'Todos os posts',shown=list.slice(0,dShown);
 let hero=`<div class="card dhero"><div class="row"><span class="eyebrow">Posts feitos</span>${dMode!=='tudo'?`<div class="weeknav"><button id="dprev" aria-label="Anterior">‹</button><button id="dnext" aria-label="Próximo">›</button></div>`:''}</div><h2>${esc(label)}</h2><p>${a.length} post${a.length===1?'':'s'} publicado${a.length===1?'':'s'} · ${photos} foto${photos===1?'':'s'}</p></div>`;
 let seg=`<div class="seg">${[['mes','Mês'],['ano','Ano'],['tudo','Tudo']].map(([k,n])=>`<button data-dm="${k}" class="${dMode===k?'on':''}">${n}</button>`).join('')}</div>`;
 let stats=`<div class="dstats">${CH.map(([c,n])=>`<button class="dstat${dChan===c?' on':''}" data-dc="${dChan===c?'':c}" style="--p:${pastel(c)}"><small>${n}</small><b>${a.filter(p=>p.channels.includes(c)).length}</b></button>`).join('')}</div>`;
 let bars='';if(dMode==='ano'){let ms=Array.from({length:12},(_,i)=>dYear+'-'+pad(i+1)),cnt=ms.map(m=>list.filter(p=>p.date.startsWith(m)).length),mx=Math.max(1,...cnt),best=Math.max(...cnt);
  bars=`<div class="months">${ms.map((m,i)=>`<button class="mbar" data-dmonth="${m}" title="${esc(fmtMonth(m))}"><b>${cnt[i]||''}</b><span class="${cnt[i]&&cnt[i]===best?'top':''}" style="height:${cnt[i]/mx*100}%"></span><small>${cap(parse(m+'-01').toLocaleDateString('pt-BR',{month:'short'}).replace('.','')).slice(0,3)}</small></button>`).join('')}</div>`}
 let chipsRow=`<div class="dchips">${[['','Todas as redes'],...CH].map(([k,n])=>`<button data-dc="${k}" class="${dChan===k?'on':''}">${n}</button>`).join('')}</div>`;
 let mural=list.length?`<div class="dmural">${shown.map((p,i)=>dtile(p,i%9===0&&!!cover(p))).join('')}</div>${list.length>shown.length?`<button id="dmore" style="width:100%;margin-top:12px">Mostrar mais (${list.length-shown.length})</button>`:''}`:`<p class="empty">${a.length?'Nenhum post nesta rede no período.':'Nenhum post publicado neste período. Use “＋ Post feito” para registrar.'}</p>`;
 let folders=!dChan&&a.length?`<h3 class="dh3">Por rede</h3><div class="dfolders">${CH.map(([c,n])=>[c,n,a.filter(p=>p.channels.includes(c))]).filter(x=>x[2].length).map(x=>dfolder(...x)).join('')}</div>`:'';
 return hero+seg+stats+bars+chipsRow+mural+folders}
function openView(id){let p=state.posts.find(x=>x.id===id);if(!p)return;let ph=photosOf(id);
 $('viewer').innerHTML=`<button class="vclose" id="vclose">Fechar</button>${ph.length?`<div class="vpics${ph.length>1?' multi':''}">${ph.map((m,i)=>`<a href="https://drive.google.com/file/d/${encodeURIComponent(m.drive_id)}/view" target="_blank" rel="noopener" title="Abrir no Drive">${okThumb(m)?`<img src="${m.thumb}" alt="">`:'<span class="ph">🖼</span>'}${ph.length>1?`<span>${i+1}/${ph.length}</span>`:''}</a>`).join('')}</div>`:`<div class="vph" style="background:${pastel(p.channels[0])}">${esc(titleOf(p))}</div>`}
 <div class="vin"><div>${chips(p)}</div><h2>${esc(titleOf(p))}</h2><small>${p.date?(p.status==='publicado'?'Publicado em ':'Para ')+fmtDay(p.date):'Sem data'}${p.tags.length?' · #'+p.tags.map(esc).join(' #'):''}</small>${p.text?`<p class="vtext">${esc(p.text)}</p>`:''}
 <div class="row section">${p.link?`<a class="btnlink" href="${esc(p.link)}" target="_blank" rel="noopener">Ver post ↗</a>`:'<span></span>'}<button id="vedit">Editar</button></div>${ph.length?'<p class="note">Toque na foto para abrir o original no Drive.</p>':''}</div>`;
 $('viewer').dataset.id=id;$('viewer').showModal()}
$('viewer').addEventListener('click',ev=>{let v=$('viewer');if(ev.target===v||ev.target.id==='vclose'){v.close();return}if(ev.target.id==='vedit'){v.close();openPost(state.posts.find(p=>p.id===v.dataset.id))}});

/* ---------- Editor ---------- */
function openPost(p,preset){editing=p?structuredClone(p):{id:uid(),title:'',text:'',channels:[],status:'ideia',date:'',tags:[],link:'',created:new Date().toISOString(),...(preset||{})};if(editing.link===undefined)editing.link='';pending=[];removed=[];
 $('dt').textContent=p?'Editar post':editing.status==='publicado'?'Registrar post feito':'Nova ideia';$('delete').hidden=!p;$('err').textContent='';drawFields();$('dlg').showModal();$('f_title').focus()}
function drawFields(){let e=editing,keep=photosOf(e.id).filter(m=>!removed.includes(m.id));
 $('fields').innerHTML=`<label for="f_title">Título</label><input id="f_title" maxlength="200" value="${esc(e.title)}" placeholder="Ex.: Bastidores da obra">
 <label for="f_text">Legenda / roteiro</label><textarea id="f_text" maxlength="5000" placeholder="Texto, ganchos, chamada…">${esc(e.text)}</textarea>
 <label>Onde vai sair</label><div class="chans">${CH.map(([c,n,col])=>`<label><input type="checkbox" name="ch" value="${c}" ${e.channels.includes(c)?'checked':''}><span style="color:${col};font-weight:700">●</span> ${n}</label>`).join('')}</div>
 <div class="grid"><div><label for="f_status">Etapa</label><select id="f_status">${ST.map(([k,n])=>`<option value="${k}" ${e.status===k?'selected':''}>${n}</option>`).join('')}</select></div><div><label for="f_date">Data</label><input id="f_date" type="date" value="${esc(e.date)}"></div></div>
 <label for="f_link">Link do post <small>(X, LinkedIn… opcional)</small></label><input id="f_link" type="url" inputmode="url" maxlength="600" value="${esc(e.link)}" placeholder="https://x.com/…">
 <label for="f_tags">Tags</label><input id="f_tags" value="${esc(e.tags.join(', '))}" placeholder="obra, bastidores">
 <label>Fotos</label>${keep.length?thumbs(e.id,true):''}
 <input id="f_files" type="file" accept="image/*" multiple><p class="note" id="f_note">${pending.length?pending.length+' foto(s) nova(s) serão enviadas ao Drive ao salvar.':'As fotos vão para a pasta Pauta no seu Drive.'}${removed.length?' '+removed.length+' foto(s) sairão do app (continuam no Drive).':''}</p>`;
 // esconde miniaturas removidas
 $('fields').querySelectorAll('[data-rm]').forEach(x=>{if(removed.includes(x.dataset.rm))x.parentElement.remove()});
 $('f_files').onchange=ev=>{let fs=[...ev.target.files].filter(f=>f.size<=50*1024*1024);if(fs.length<ev.target.files.length)$('err').textContent='Fotos acima de 50 MB foram ignoradas.';pending=fs;sync();drawFields()}}
function sync(){let e=editing;e.title=$('f_title').value.trim();e.text=$('f_text').value.trim();e.channels=[...$('fields').querySelectorAll('input[name=ch]:checked')].map(x=>x.value);e.status=$('f_status').value;e.date=$('f_date').value;e.link=$('f_link').value.trim();e.tags=[...new Set($('f_tags').value.split(',').map(t=>t.trim().replace(/^#/,'')).filter(Boolean))].slice(0,20)}
$('fields').addEventListener('click',ev=>{let rm=ev.target.closest('[data-rm]');if(rm){ev.preventDefault();sync();removed.push(rm.dataset.rm);drawFields()}});
$('cancel').onclick=()=>$('dlg').close();
$('editor').onsubmit=async ev=>{ev.preventDefault();sync();let e=editing;$('err').textContent='';
 if(e.link&&!/^https?:\/\/\S+$/i.test(e.link)){$('err').textContent='O link precisa começar com https://';return}
 if(!e.title&&!e.text&&!e.link&&!pending.length&&!photosOf(e.id).length){$('err').textContent='Escreva um título, um texto, um link ou escolha fotos.';return}if(e.status==='publicado'&&!e.date)e.date=today();if(e.status==='agendado'&&!e.date){$('err').textContent='Escolha a data do agendamento.';return}
 if(e.status!=='ideia'&&!e.channels.length){$('err').textContent='Marque pelo menos uma rede.';return}
 $('save').disabled=true;try{await modify(s=>{let i=s.posts.findIndex(p=>p.id===e.id);if(i>=0)s.posts[i]=e;else s.posts.unshift(e)});
  if(removed.length){let {error}=await sb.from('pauta_media').delete().in('id',removed);if(error)throw Error('Post salvo, mas as fotos não saíram do app: '+error.message);media=media.filter(m=>!removed.includes(m.id))}
  let files=pending;pending=[];removed=[];
  if(files.length){try{let n=await uploadPhotos(e,files);status('✓ Post salvo e '+n+' foto'+(n===1?'':'s')+' no Drive')}catch(x){status('⚠ Post salvo, mas as fotos não foram para o Drive');$('delete').hidden=false;$('err').textContent='Post salvo. Fotos não enviadas: '+x.message+(x.code==='not_connected'||x.code==='revoked'?'\nAbra o Postal → Configurações → conectar Google Drive, e depois tente de novo aqui.':'');drawFields();render();return}}
  $('dlg').close();render()}catch(x){$('err').textContent=x.message}finally{$('save').disabled=false}};
$('delete').onclick=async()=>{let e=editing;if(!confirm('Excluir "'+(e.title||'post')+'"? As fotos continuam no seu Drive.'))return;
 try{await modify(s=>{s.posts=s.posts.filter(p=>p.id!==e.id)});let ids=photosOf(e.id).map(m=>m.id);if(ids.length){await sb.from('pauta_media').delete().in('id',ids);media=media.filter(m=>!ids.includes(m.id))}$('dlg').close();render()}catch(x){$('err').textContent=x.message}};

/* ---------- Gerador de ideias ---------- */
const TPL={ig_story:[['Café da manhã de hoje','Uma foto da mesa ou da xícara, sem produção. Legenda: “bom dia”.'],['O caminho até a UFBA','Um vídeo curtinho da janela do ônibus ou do carro, com a música que está tocando.'],['O céu de hoje','Foto do fim da tarde de onde você estiver. Não precisa de legenda.'],['O que estou ouvindo','Print ou foto com a música que não sai da sua cabeça.'],['Almoço do dia','Foto do prato, do jeito que chegou na mesa.'],['Um cantinho da casa','Aquele canto que está bonito hoje: a planta, a luz da janela, a mesa arrumada.'],['Momento com quem você gosta','Foto ou vídeo rápido com o noivo, a família ou os amigos, do jeito que estiver.'],['Coisa engraçada que aconteceu','Conta em uma frase sobre uma foto qualquer do momento.'],['Fim do dia','O sofá, o chá, a série. Legenda: “chega por hoje”.']],
 ig_feed:[['Fotos da semana','Carrossel com 5 a 8 fotos soltas da semana, sem ordem. Legenda: “semana boa”.'],['Um passeio recente','As melhores fotos do lugar onde você foi. Legenda curta com o nome do lugar.'],['Foto com o noivo','Uma foto de que vocês gostam. Legenda simples, do jeito que vocês falam.'],['Um prato que você fez','Foto da comida pronta e, se quiser, uma do preparo.'],['Encontro com amigos','Carrossel do encontro, com a foto mais engraçada no meio.'],['Uma foto sua de hoje','Uma selfie ou uma foto que alguém tirou de você. Sem legenda elaborada.'],['Pedacinhos do mês','No fim do mês, junte os momentos que ficaram na galeria e nunca saíram dela.']],
 li:[['Algo bom que aconteceu no trabalho','Conte em poucas linhas, do seu jeito, e agradeça quem participou.'],['Um dia na faculdade','Uma foto do campus ou da sala e duas linhas sobre o que você está fazendo por lá.'],['Uma conquista recente','Um curso terminado, um projeto entregue ou um evento. Conte de forma simples.'],['Gente com quem você trabalha','Uma foto da equipe ou de um evento, com um agradecimento sincero.']],
 x:[['Um pensamento do dia','Uma frase sobre algo que você viu, ouviu ou sentiu hoje.'],['Comentário sobre o que está assistindo','A série, o jogo ou o programa do momento, em uma linha.'],['Algo engraçado da rotina','A cena do ônibus, da fila ou de casa, contada em duas frases.'],['Uma pequena alegria','Algo bobo que melhorou o dia.'],['Uma reclamação leve','Calor, trânsito, a internet caindo. Do jeito que você falaria com uma amiga.']]};
const THEMED={ig_story:[['{t} hoje','Umas fotos ou um vídeo rápido de {t}, do jeito que está.'],['Bastidores de {t}','Mostre o meio do caminho de {t}: a bagunça, a pausa, quem está junto.']],ig_feed:[['Fotos de {t}','Um carrossel com as fotos de {t} de que você mais gosta. Legenda curta.']],li:[['Um pouco sobre {t}','Se {t} tem a ver com trabalho ou estudo, conte em poucas linhas o que você está vivendo.']],x:[['Sobre {t}','Uma frase sincera sobre {t}, do jeito que você falaria com os amigos.']]};
function localIdeas(theme,chans){let have=new Set(state.posts.map(p=>titleOf(p).toLowerCase())),pool=[],themed=[],sh=a=>{for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 for(let c of chans){for(let [t,d] of TPL[c])if(!have.has(t.toLowerCase()))pool.push({title:t,text:d,channel:c});if(theme)for(let [t,d] of THEMED[c]){let title=t.replace(/\{t\}/g,theme);title=title.charAt(0).toUpperCase()+title.slice(1);if(!have.has(title.toLowerCase()))themed.push({title,text:d.replace(/\{t\}/g,theme),channel:c})}}
 let out=sh(themed).slice(0,theme?3:0),used={};out.forEach(x=>used[x.channel]=(used[x.channel]||0)+1);
 for(let x of sh(pool)){if(out.length>=6)break;if((used[x.channel]||0)>=Math.ceil(6/chans.length)+1)continue;used[x.channel]=(used[x.channel]||0)+1;out.push(x)}return out}
async function generate(){if(gen.busy)return;gen.busy=true;gen.theme=$('g_theme').value.trim().slice(0,300);gen.chan=$('g_chan').value;let about=$('g_about').value.trim().slice(0,600),chans=gen.chan?[gen.chan]:CH.map(c=>c[0]);render();
 if(about!==(state.about||''))try{await modify(s=>{s.about=about})}catch{}
 try{let {data:{session}}=await sb.auth.getSession(),r=await fetch(SB_URL+'/functions/v1/pauta-ideas',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+(session?.access_token||'')},body:JSON.stringify({theme:gen.theme,about,channels:chans,recent:state.posts.slice(0,40).map(titleOf),count:6})});
  let j=await r.json().catch(()=>({}));if(!r.ok||!Array.isArray(j.ideas)||!j.ideas.length)throw Error(j.code||'x');gen.list=j.ideas.filter(i=>CH.some(c=>c[0]===i.channel));gen.source='ia'}
 catch(e){gen.list=localIdeas(gen.theme,chans);gen.source='local'}
 finally{gen.busy=false;render()}}
function genCard(){return `<div class="card"><h3>✨ Gerar ideias</h3><div class="quick" style="margin-top:10px"><input id="g_theme" maxlength="300" placeholder="Assunto (opcional): fim de semana, viagem…" value="${esc(gen.theme)}"><select id="g_chan" aria-label="Rede"><option value="">Todas</option>${CH.map(([c,n])=>`<option value="${c}" ${gen.chan===c?'selected':''}>${n}</option>`).join('')}</select></div>
 <details style="margin-top:8px"><summary class="muted" style="cursor:pointer">Sobre você (ajuda a IA)</summary><textarea id="g_about" maxlength="600" style="min-height:70px;margin-top:6px" placeholder="Ex.: estudo na UFBA, noiva, gosto de cozinhar e de praia">${esc(state.about||'')}</textarea></details>
 <button id="g_go" class="primary" style="width:100%;margin-top:10px" ${gen.busy?'disabled':''}>${gen.busy?'Pensando…':gen.list.length?'Gerar outras':'Gerar ideias'}</button>
 ${gen.list.length?`<div style="margin-top:8px">${gen.list.map((g,i)=>`<div class="post"><div class="body"><span class="chip" style="--c:${chColor(g.channel)}">${esc(chName(g.channel))}</span><h3>${esc(g.title)}</h3><p style="-webkit-line-clamp:unset">${esc(g.text)}</p></div><div class="side"><button data-keep="${i}" class="primary">Guardar</button></div></div>`).join('')}</div><div class="row"><small class="muted">${gen.source==='ia'?'Sugestões da IA':'Sugestões automáticas (modelos prontos)'}</small><button id="g_all">Guardar todas</button></div>`:''}</div>`}
async function keepIdeas(list){if(!list.length)return;try{await modify(s=>{for(let g of list.slice().reverse())s.posts.unshift({id:uid(),title:g.title.slice(0,200),text:g.text.slice(0,5000),channels:[g.channel],status:'ideia',date:'',tags:gen.theme?[gen.theme.slice(0,40)]:[],link:'',created:new Date().toISOString()})});gen.list=gen.list.filter(g=>!list.includes(g));render()}catch{}}

/* ---------- Ações ---------- */
$('newdone').onclick=()=>openPost(null,{status:'publicado',date:today()});
$('newpost').onclick=()=>{openPost(null);if(tab==='agenda'){let d=month===monthOf(today())?today():month+'-01';editing.date=d;$('f_date').value=d}};
$('nav').onclick=ev=>{let b=ev.target.closest('[data-tab]');if(b){tab=b.dataset.tab;render()}};
$('content').addEventListener('click',async ev=>{let t=ev.target.closest('button,[data-fs],[data-fc]');if(!t)return;
 if(t.dataset.view){openView(t.dataset.view);return}
 if('dc' in t.dataset){dChan=t.dataset.dc;dShown=36;render();return}if(t.dataset.dm){dMode=t.dataset.dm;dShown=36;render();return}if(t.dataset.dmonth){dMode='mes';dMonth=t.dataset.dmonth;render();return}
 if(t.dataset.edit){openPost(state.posts.find(p=>p.id===t.dataset.edit));return}
 if(t.dataset.next){let p=state.posts.find(x=>x.id===t.dataset.next),i=ST.findIndex(x=>x[0]===p.status),nx=ST[Math.min(i+1,ST.length-1)][0];
  if((nx==='agendado'&&!p.date)||(nx!=='ideia'&&!p.channels.length)){openPost(p);editing.status=nx;$('f_status').value=nx;$('err').textContent=!p.channels.length?'Marque as redes antes de avançar.':'Escolha a data do agendamento.';return}
  try{await modify(s=>{let q=s.posts.find(x=>x.id===p.id);q.status=nx;if(nx==='publicado'&&(!q.date||q.date>today()))q.date=today()})}catch{}return}
 if(t.dataset.keep){keepIdeas([gen.list[+t.dataset.keep]]);return}
 if(t.id==='g_go'){generate();return}if(t.id==='g_all'){keepIdeas(gen.list.slice());return}
 if(t.dataset.delgoal){let f=t.dataset.delgoal;if(!confirm('Apagar esta mudança de meta?'))return;try{await modify(s=>{s.goalHistory=hist(s).filter(e=>e.from!==f);s.goals=goalsAt(s,today())})}catch{}return}
 if('fs' in t.dataset){if(t.dataset.fs==='publicado'){tab='done';fStatus='';render();scrollTo(0,0);return}fStatus=t.dataset.fs;render();return}if('fc' in t.dataset){fChan=t.dataset.fc;render();return}
 ({prevw:()=>{week=addDays(week,-7);render()},nextw:()=>{week=addDays(week,7);render()},dprev:()=>{if(dMode==='ano')dYear=String(+dYear-1);else dMonth=shiftMonth(dMonth,-1);dShown=36;render()},dnext:()=>{if(dMode==='ano')dYear=String(+dYear+1);else dMonth=shiftMonth(dMonth,1);dShown=36;render()},dmore:()=>{dShown+=36;render()},prevm:()=>{month=shiftMonth(month,-1);render()},nextm:()=>{month=shiftMonth(month,1);render()},todaym:()=>{month=monthOf(today());render()},logout,
  drivetest:async()=>{let el=$('drivestate');el.textContent='Testando…';try{drive.token=null;await driveToken();let f=await ensureFolder();el.innerHTML='✓ Conectado'+(drive.email?' como '+esc(drive.email):'')+'. Pasta Pauta pronta.';render()}catch(x){el.textContent='⚠ '+x.message}},
  export:()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,1)],{type:'application/json'}));a.download='pauta-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}})[t.id]?.()});
$('content').addEventListener('submit',async ev=>{ev.preventDefault();
 if(ev.target.id==='quick'){let v=$('quicktitle').value.trim();if(!v)return;try{await modify(s=>s.posts.unshift({id:uid(),title:v.slice(0,200),text:'',channels:[],status:'ideia',date:'',tags:[],created:new Date().toISOString()}))}catch{}return}
 if(ev.target.id==='goalform'){let fd=new FormData(ev.target),from=String(fd.get('from')||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(from)){alert('Escolha a data a partir da qual a meta vale.');return}
  let g={};for(let [c] of CH)g[c]={target:Math.max(0,Math.min(500,parseInt(fd.get('t_'+c))||0)),period:fd.get('p_'+c)==='month'?'month':'week'};
  try{await modify(s=>{let h=hist(s).filter(e=>e.from!==from);h.push({from,goals:g});h.sort((x,y)=>x.from.localeCompare(y.from));s.goalHistory=h;s.goals=goalsAt(s,today())})}catch{}}});
$('content').addEventListener('input',ev=>{if(ev.target.id==='search'){search=ev.target.value;let pos=ev.target.selectionStart;render();let s=$('search');s.focus();s.setSelectionRange(pos,pos)}});
$('content').addEventListener('change',async ev=>{if(ev.target.id!=='import')return;let f=ev.target.files[0];if(!f)return;
 try{let d=JSON.parse(await f.text());if(!valid(d))throw Error('Arquivo não é um backup válido do Pauta. Nada foi alterado.');if(!confirm('Substituir ideias, posts e metas atuais pelo backup?'))return;await modify(s=>{s.goals=d.goals;s.posts=d.posts;if(d.goalHistory)s.goalHistory=d.goalHistory;else delete s.goalHistory})}catch(x){alert(x.message)}});

/* ---------- Início ---------- */
(async()=>{if(!sb){$('loginmsg').textContent='Não foi possível carregar o Supabase. Verifique a conexão.';return}
 let {data:{session}}=await sb.auth.getSession();if(session?.user)await load(session.user);
 sb.auth.onAuthStateChange((ev,s)=>{if(ev==='SIGNED_IN'&&s?.user&&(!user||user.id!==s.user.id))load(s.user)})})();
