const $=id=>document.getElementById(id);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let down=false,busy=false,refreshing=false,auto=true,report=null,analytics=null,incidents=[],selectedMonitor=null,lastRefresh=null;
async function request(url,options={}){const response=await fetch(url,{...options,headers:{'Content-Type':'application/json',...options.headers}});if(!response.ok){const error=await response.json().catch(()=>({}));throw Error(typeof error.detail==='string'?error.detail:`Request failed (${response.status})`);}return response.json();}
function message(text,error=false){$('message').textContent=text;$('message').classList.toggle('error',error);}
// A schematic, not a geographic map. The three pins open real monitor details.
const orbit = $('orbit'), pins = $('pins');
function drawNetwork(){
 const canvas=orbit.querySelector('canvas'),ctx=canvas.getContext('2d');
 ctx.scale(2,2);
 const glow=ctx.createRadialGradient(300,300,148,300,300,293);
 glow.addColorStop(0,'#02223900');glow.addColorStop(.28,'#0f74988c');glow.addColorStop(.33,'#58ffeebb');glow.addColorStop(.35,'#02869d70');glow.addColorStop(1,'#02223900');
 ctx.fillStyle=glow;ctx.fillRect(0,0,600,600);
 ctx.translate(300,300);ctx.rotate(-.32);
 const ball=ctx.createRadialGradient(-68,-90,10,0,0,196);
 ball.addColorStop(0,'#032739');ball.addColorStop(.8,'#064365');ball.addColorStop(1,'#10939c');
 ctx.fillStyle=ball;ctx.beginPath();ctx.arc(0,0,196,0,Math.PI*2);ctx.fill();
 for(let a=-1.54;a<1.55;a+=.031){
   for(let b=-1.54;b<1.55;b+=.031){
     const x=196*Math.cos(a)*Math.sin(b),y=196*Math.sin(a);
     const pattern=Math.sin(8*b+6*a)+Math.sin(17*a-4*b)+Math.cos(11*b+8*a)+Math.sin(28*b-24*a)*.38;
     const edge=1-Math.cos(b)*Math.cos(a);
     ctx.fillStyle='rgba(136,255,240,'+(pattern>.2?.65:.14)+')';
     ctx.beginPath();ctx.arc(x,y,Math.max(.45,1.64-edge*1.2),0,Math.PI*2);ctx.fill();
   }
 }
 ctx.strokeStyle='#73e8ff4d';ctx.lineWidth=.8;
 for(let i=0;i<3;i++){
   ctx.beginPath();ctx.ellipse(0,0,240+i*16,68+i*17,i*.13,0,Math.PI*2);ctx.stroke();
 }
}
drawNetwork();
const assets=new URL(".",document.currentScript.src);
const observer=new IntersectionObserver(entries=>{
 if(!entries.some(e=>e.isIntersecting))return;
 observer.disconnect();
 import(new URL('planet.js',assets)).then(m=>m.planet(orbit)).catch(()=>drawNetwork());
},{rootMargin:'200px'});
observer.observe(orbit);
let removeChart,chartRequest=0;
$('monitor-dialog').addEventListener('close',()=>{
 if($('monitor-dialog').open)return;
 chartRequest++;
 removeChart?.();removeChart=null;
});
function updateNetwork(monitors){
 const featured=monitors.slice(0,3);
 featured.forEach((m,i)=>{
   let pin=pins.children[i];
   if(!pin){
     pin=document.createElement('button');pin.type='button';pins.append(pin);
   }
   const state=m.enabled?m.state:'paused';
   pin.dataset.inspect=m.id;pin.dataset.state=state;
   pin.textContent=m.name.replace(/ service$/i,'');
   pin.setAttribute('aria-label','Inspect '+m.name+', '+state);
   pin.title=m.name+' · '+state;
 });
 while(pins.children.length>featured.length)pins.lastElementChild.remove();
 orbit.dataset.count=featured.length;
}

function when(value){return value?new Date(value).toLocaleString():'Not checked yet';}
function duration(start,end){const seconds=Math.max(0,Math.round((new Date(end||Date.now())-new Date(start))/1000));return seconds<60?seconds+'s':seconds<3600?Math.floor(seconds/60)+'m '+seconds%60+'s':Math.floor(seconds/3600)+'h '+Math.floor(seconds%3600/60)+'m';}
function incidentHTML(items){return items.length?items.map(i=>`<article class="incident"><span class="state ${i.resolved_at?'up':'down'}">${i.resolved_at?'resolved':'open'}</span><strong>${escape(i.name)}</strong><p>Opened ${escape(when(i.opened_at))}</p><p>${i.resolved_at?'Recovered '+escape(when(i.resolved_at)):'Waiting for sustained recovery'} · ${duration(i.opened_at,i.resolved_at)} ${i.resolved_at?'duration':'elapsed'}</p><button class="text-button" data-inspect="${i.monitor_id}">Investigate service →</button></article>`).join(''):`<p class="empty">${items===incidents||!incidents.length?'No incidents recorded.':'No incidents match this view.'}</p>`;}
function chart(samples,width=650,height=150,ceiling=1){
 if(!samples.length)return '<p class="empty">No checks in this window.</p>';
 const max=Math.max(ceiling,...samples.filter(s=>s.ok).map(s=>s.latency_ms)),x=i=>15+(width-30)*i/Math.max(1,samples.length-1),y=v=>height-22-(height-45)*v/max;
 let segments=[],line=[];
 samples.forEach((s,i)=>{if(!s.ok){if(line.length)segments.push(line.join(' '));line=[];}else line.push(x(i)+','+y(s.latency_ms));});if(line.length)segments.push(line.join(' '));
 return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Response latency for recorded checks"><line x1="15" y1="${height-22}" x2="${width-15}" y2="${height-22}" stroke="#405268"/>${segments.map(points=>`<polyline points="${points}" fill="none" stroke="#65d9b1" stroke-width="2"/>`).join('')}${samples.map((s,i)=>`<circle cx="${x(i)}" cy="${s.ok?y(s.latency_ms):height-22}" r="${s.ok?2:4}" fill="${s.ok?'#65d9b1':'#ff8c91'}"><title>${escape(when(s.checked_at))}: ${s.ok?s.latency_ms+' ms':escape(s.error||'failed')}</title></circle>`).join('')}<text x="15" y="13" fill="#96a6bd" font-size="10">${Math.round(max)} ms</text><text x="15" y="${height-4}" fill="#96a6bd" font-size="9">${escape(new Date(samples[0].checked_at).toLocaleTimeString())}</text><text x="${width-15}" y="${height-4}" text-anchor="end" fill="#96a6bd" font-size="9">${escape(new Date(samples.at(-1).checked_at).toLocaleTimeString())}</text></svg>`;
}
function renderServices(){
 if(!report||!analytics)return;const query=$('monitor-search').value.toLowerCase(),state=$('state-filter').value;
 const monitors=report.monitors.filter(m=>(m.name+' '+m.url).toLowerCase().includes(query)&&(state==='all'||(m.enabled?m.state:'paused')===state));
 const peak=Math.max(1,...analytics.monitors.flatMap(m=>m.recent.filter(s=>s.ok).map(s=>s.latency_ms)));
 const ceiling=Math.ceil(peak/10)*10;
 $('monitors').innerHTML=monitors.length?monitors.map(m=>{
 const a=analytics.monitors.find(a=>a.monitor_id===m.id),last=a?.last_sample;
 return `<article class="monitor monitor-card service-track"><div class="monitor-top"><div><h3><button class="monitor-name" data-inspect="${m.id}">${escape(m.name)} ↗</button></h3><span class="url">${escape(m.url)}</span></div><span class="state ${m.enabled?m.state:'paused'}">${m.enabled?escape(m.state):'paused'}</span></div><div class="metric-row"><div class="metric">${a?.success_rate==null?'—':a.success_rate+'%'}<small>Success</small></div><div class="metric">${a?.p95_ms==null?'—':a.p95_ms+' ms'}<small>P95 latency</small></div><div class="metric">${a?.average_ms==null?'—':a.average_ms+' ms'}<small>Average</small></div></div><div class="trace"><div class="sparkline">${a?.recent.length?chart(a.recent,420,107,ceiling):''}</div><div class="sample-strip" aria-label="Recent check results">${a?.recent.length?a.recent.map(s=>`<span class="sample ${s.ok?'ok':'failed'}" title="${escape(when(s.checked_at))} · ${s.ok?s.latency_ms+' ms':escape(s.error||'failed')}"></span>`).join(''):'<span class="no-samples">Waiting for the first observation</span>'}</div></div><div class="monitor-bottom"><span>${a?.checks||0} samples · ${a?.failures||0} failed</span><button class="text-button" data-inspect="${m.id}">Inspect checks</button>${report.public_demo?'':`<button class="secondary pause" data-id="${m.id}" data-enabled="${m.enabled}">${m.enabled?'Pause':'Resume'}</button>`}</div><p class="last-response">${last?`${last.ok?'Last response':'Last failure'}: ${last.status_code??escape(last.error)} · ${escape(when(last.checked_at))}`:'No observed response yet'}</p></article>`;
 }).join(''):'<p class="empty">No services match these filters.</p>';
}
function renderIncidents(){const filter=$('incident-filter').value;$('incidents').innerHTML=incidentHTML(incidents.filter(i=>filter==='all'||(filter==='open'?!i.resolved_at:!!i.resolved_at)));}
let refreshQueued=false,refreshError='';
async function refresh(){
 if(refreshing){refreshQueued=true;return}
 refreshing=true;
 const hours=$('time-window').value;
 try{
 const values=await Promise.all([request('/api/summary'),request('/api/incidents'),request('/api/analytics?hours='+hours)]);
 if(hours!==$('time-window').value)return;
 if(refreshError && $('message').textContent===refreshError)message('');
 refreshError='';
 [report,incidents,analytics]=values;lastRefresh=Date.now();down=report.demo_down;
 if(report.activity_enabled&&!$('activity-link')){
   const link=document.createElement('a');
   link.id='activity-link';link.href='/static/activity.html';link.textContent='Service activity ↗';
   link.className='return-link';document.querySelector('footer').prepend(link);
 }
 $('demo').classList.toggle('hidden',!report.demo);$('public-note').classList.toggle('hidden',!report.public_demo);$('add').classList.toggle('hidden',report.public_demo);document.querySelector('.bottom').classList.toggle('full-width',report.public_demo);
 $('demo-title').textContent=report.public_demo?'Try the incident workflow':'Local demo environment';$('outage').textContent=down?'Restore checkout service':'Simulate checkout outage';
 const enabled=report.monitors.filter(m=>m.enabled),unhealthy=enabled.filter(m=>['down','degraded'].includes(m.state)),pending=enabled.filter(m=>m.state==='pending');
 updateNetwork(report.monitors);
 $('overall-status').textContent=unhealthy.length?`${unhealthy.length} service${unhealthy.length===1?' needs':'s need'} attention`:pending.length?'Waiting for initial checks':enabled.length?'All monitored services are responding':'No active monitors';$('health-banner').classList.toggle('unhealthy',!!unhealthy.length);
 const sampled=analytics.monitors.reduce((s,m)=>s+m.checks,0),failed=analytics.monitors.reduce((s,m)=>s+m.failures,0);
 $('total').textContent=report.monitors.length;$('up-count').textContent=enabled.filter(m=>m.state==='up').length+' healthy · '+(report.monitors.length-enabled.length)+' paused';$('open').textContent=report.open_incidents;$('incident-context').textContent=incidents.filter(i=>i.resolved_at).length+' resolved in retained history';$('samples').textContent=sampled;$('sample-context').textContent=`Last ${analytics.window_hours} hour${analytics.window_hours===1?'':'s'} · ${failed} failures`;$('success').textContent=sampled?(100*(sampled-failed)/sampled).toFixed(2)+'%':'—';
 $('updated').textContent='Updated '+new Date(report.as_of).toLocaleTimeString();$('freshness').textContent=report.monitors.length&&report.monitors.some(m=>m.last_checked_at)?'Latest probe: '+when(report.monitors.map(m=>m.last_checked_at).filter(Boolean).sort().at(-1)):'Awaiting first probe';
 $('rules').textContent=`Fixed-delay checks every ${report.interval_seconds}s. Incident threshold: ${report.failure_threshold} failures; recovery: ${report.recovery_threshold} successes. Latency charts share the same scale.`;
 const buckets=Array.from({length:24},(_,i)=>({at:analytics.monitors[0]?.buckets[i].at,samples:analytics.monitors.reduce((s,m)=>s+m.buckets[i].samples,0),successes:analytics.monitors.reduce((s,m)=>s+m.buckets[i].successes,0)}));
 // Weight each service by its successful probes. Gaps stay disconnected.
 for(const [i,b] of buckets.entries()){
   const sum=analytics.monitors.reduce((total,m)=>{
     const part=m.buckets[i];
     return total+(part.avg_ms??0)*part.successes;
   },0);
   b.mean=b.successes?sum/b.successes:null;
 }
 const peak=Math.max(1,...buckets.map(b=>b.mean??0));
 let path='';
 for(const [i,b] of buckets.entries()){
   if(b.mean===null)continue;
   const join=buckets[i-1]?.mean!=null;
   path+=(join?'L':'M')+(40*i+20)+' '+(110-100*b.mean/peak)+' ';
 }
 $('response-line').innerHTML=`<path d="${path}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
 const chart=$('window-chart');
 const display=(i)=>{
   const b=buckets[i];
   $('window-focus').textContent=b.at?new Date(b.at).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'})+(b.mean==null?'':' · '+b.mean.toFixed(1)+' ms')+' · '+b.samples+' checks · '+(b.samples-b.successes)+' failed':'No samples';
 };
 $('window-start').textContent=analytics.window_hours+'h ago';
 for(const [i,b] of buckets.entries()){
   let bar=chart.children[i];
   if(!bar){
     bar=document.createElement('button');
     bar.className='bucket';
     bar.innerHTML='<span class="bucket-ok"></span><span class="bucket-failed"></span>';
     chart.appendChild(bar);
   }
   bar.setAttribute('aria-label',when(b.at)+(b.mean==null?'':', '+b.mean.toFixed(1)+' ms')+': '+b.samples+' checks, '+(b.samples-b.successes)+' failed');
   bar.firstElementChild.hidden=b.mean===null;
   bar.firstElementChild.style.top=(110-100*(b.mean??0)/peak)/1.2+'%';
   bar.lastElementChild.hidden=!!b.samples&&b.samples===b.successes;
   bar.lastElementChild.classList.toggle('missing',!b.samples);
   bar.onclick=bar.onfocus=bar.onmouseenter=()=>display(i);
 }
 const focused=Array.from(chart.children).findIndex(bar=>bar.matches(':focus,:hover'));
 display(focused<0?23:focused);
 chart.onmouseleave=()=>{if(!chart.contains(document.activeElement))display(23)};
 $('trend-window').textContent=analytics.window_hours*60/24+'-minute intervals';
 renderServices();renderIncidents();
 }catch(e){refreshError=(lastRefresh?'Refresh failed. Showing the last available data. ':'No data available. ')+e.message;
 message(refreshError,true);$('freshness').textContent=lastRefresh?'Last successful refresh: '+when(lastRefresh):'No live data yet';}finally{
   refreshing=false;
   if(refreshQueued){refreshQueued=false;await refresh();}
 }
}
async function inspect(id){
 const token=++chartRequest;
 removeChart?.();removeChart=null;
 selectedMonitor=id;$('monitor-dialog').showModal();$('detail-title').textContent='Loading monitor…';$('detail-error').textContent='';
 for(const el of ['detail-url','detail-config','detail-chart','detail-history','detail-incidents'])$(el).innerHTML='';
 try{const r=await request('/api/monitors/'+id);if(selectedMonitor!==id)return;
 const m=r.monitor;$('detail-title').textContent=m.name;$('detail-url').textContent=m.url;
 $('detail-config').innerHTML=`<span>Expected HTTP <strong>${m.expected_status}</strong></span><span>Deadline <strong>${m.timeout_seconds}s</strong></span><span>Max attempts <strong>${m.attempts}</strong></span><span>State <strong>${escape(m.state)}</strong></span><span>Latency spikes <strong>${r.checks.filter(c=>c.anomaly).length}</strong></span>`;
 $('detail-chart').innerHTML=chart([...r.checks].reverse());$('detail-history').innerHTML=r.checks.length?`<table><thead><tr><th>Checked</th><th>Result</th><th>HTTP</th><th>Latency</th><th>Attempts</th></tr></thead><tbody>${r.checks.map(c=>`<tr><td>${escape(when(c.checked_at))}</td><td><span class="state ${c.ok?'up':'down'}">${c.ok?'success':escape(c.error||'failed')}</span></td><td>${c.status_code??'—'}</td><td>${c.latency_ms} ms${c.anomaly?" · Spike (usual "+c.baseline_ms+" ms)":""}</td><td>${c.attempts_used}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">No checks recorded.</p>';
 $('detail-incidents').innerHTML=incidentHTML(r.incidents);
 if(r.checks.length)import(new URL('trends.js?v=2',assets)).then(({trends})=>{
   if(token===chartRequest && $('monitor-dialog').open)removeChart=trends($('detail-chart'),[...r.checks].reverse());
 }).catch(()=>{});
 }catch(e){$('detail-error').textContent=e.message;}
}
$('detail-close').onclick=()=>{selectedMonitor=null;$('monitor-dialog').close();};
document.addEventListener('click',async event=>{
 const inspectButton=event.target.closest('[data-inspect]');if(inspectButton){if($('monitor-dialog').open)$('monitor-dialog').close();inspect(Number(inspectButton.dataset.inspect));}
 const button=event.target.closest('.pause');if(button){button.disabled=true;try{await request(`/api/monitors/${button.dataset.id}/enabled`,{method:'PUT',body:JSON.stringify({enabled:button.dataset.enabled==='0'})});await refresh();}catch(e){message(e.message,true);button.disabled=false;}}
});
$('run').onclick=async()=>{if(busy)return;busy=true;$('run').disabled=true;message('Running bounded concurrent checks…');try{const r=await request('/api/checks/run',{method:'POST'});message(`Recorded ${r.results.length} checks. Inspect a service to investigate its responses.`);await refresh();}catch(e){message(e.message,true);}finally{busy=false;$('run').disabled=false;}};
$('outage').onclick=async()=>{const button=$('outage');button.disabled=true;try{await request('/api/demo/outage',{method:'POST',body:JSON.stringify({down:!down})});message(down?'Checkout restored. Two successful checks will resolve its incident.':'Checkout outage enabled. Two failed checks will open an incident.');await refresh();}catch(e){message(e.message,true);}finally{button.disabled=false;}};
$('add').onsubmit=async event=>{event.preventDefault();const body=Object.fromEntries(new FormData(event.target));for(const key of ['expected_status','timeout_seconds','attempts'])body[key]=Number(body[key]);try{await request('/api/monitors',{method:'POST',body:JSON.stringify(body)});event.target.reset();message('Monitor added.');await refresh();}catch(e){message(e.message,true);}};
$('monitor-search').oninput=renderServices;$('state-filter').onchange=renderServices;$('incident-filter').onchange=renderIncidents;$('time-window').onchange=refresh;
$('auto-refresh').onclick=()=>{auto=!auto;$('auto-refresh').textContent='Auto refresh: '+(auto?'on':'off');$('auto-refresh').setAttribute('aria-pressed',String(auto));if(auto)refresh();};
$('theme').onclick=()=>{document.body.classList.toggle('light');try{localStorage.setItem('pulsecheck-theme',document.body.classList.contains('light')?'light':'dark');}catch{}};
try{document.body.classList.toggle('light',localStorage.getItem('pulsecheck-theme')!=='dark');}catch{}
refresh();setInterval(()=>{if(auto&&!document.hidden)refresh();},10000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&auto)refresh();});
