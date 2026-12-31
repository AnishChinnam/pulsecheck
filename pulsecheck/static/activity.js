const get=id=>document.getElementById(id),body=document.querySelector('tbody'),form=document.querySelector('form');
let watch;
get('pause').onclick=()=>{watch?.abort();get('summary').textContent='Paused'};
form.onsubmit=async event=>{
 event.preventDefault();
 watch?.abort();
 const current=watch=new AbortController();
 body.replaceChildren();
 let events=[];
 try{
  const res=await fetch('/api/activity?live=true&q='+encodeURIComponent(get('term').value),{headers:{Authorization:'Bearer '+get('key').value},signal:current.signal});
  if(!res.ok)throw Error(res.status===401?'Check your read key.':'Telemetry unavailable.');
  get('summary').textContent='Connected · waiting for events';
  let pending='';
  for await(const part of res.body.pipeThrough(new TextDecoderStream())){
   pending+=part;
   const lines=pending.split('\n');pending=lines.pop();
   for(const line of lines){
    if(!line.startsWith('data: '))continue;
    const e=JSON.parse(line.slice(6)),row=body.insertRow(0);
    row.dataset.alert=String(!e.ok||!!e.anomaly);
    for(const value of [new Date(e.started).toLocaleTimeString(),e.service,e.operation,e.operation.startsWith('log.')?'—':e.latency_ms.toFixed(1)+' ms',!e.ok?'Error':e.anomaly?'Slow':'OK'])row.insertCell().textContent=value;
    const btn=document.createElement('button');btn.textContent=e.trace.slice(0,10);btn.title=e.trace;
    btn.onclick=()=>{get('term').value=e.trace;form.requestSubmit()};
    row.insertCell().append(btn);row.insertCell().textContent=e.incident?'#'+e.incident:'—';
    events.unshift(e);if(events.length>100){events.pop();body.deleteRow(-1)}
    const times=events.filter(x=>!x.operation.startsWith('log.')).map(x=>x.latency_ms).sort((a,b)=>a-b);
    const p95=times.length?times[Math.ceil(.95*times.length)-1].toFixed(1)+' ms':'—';
    get('summary').textContent='Live · '+events.length+' events · '+events.filter(x=>!x.ok).length+' errors · p95 '+p95;
   }
  }
  if(!current.signal.aborted)get('summary').textContent='Stream closed. Select Watch live to reconnect.';
 }catch(e){if(!current.signal.aborted)get('summary').textContent=e.message}
};
