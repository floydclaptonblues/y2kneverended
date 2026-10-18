'use strict';
// Presentation-only adaptation of Flight Lab map_view.py and static/app.js.
// No scientific operator, network request, worker, fit or solver is included.
const D = FLIGHTLAB_SAVED, $ = id => document.getElementById(id);
const NS='http://www.w3.org/2000/svg', COLORS={c120:'#087b77',arm_a:'#b75932'};
const STATS=[['Latitude °N','latitude_deg',5],['Longitude °E','longitude_deg',5],['Altitude m · WGS84','altitude_m',2],['Mach · commanded','Mach',5],['True airspeed m/s','true_airspeed_mps',3],['Ground speed km/h','ground_speed_kph',3],['Heading ° true','heading_deg',3],['Track ° true','track_deg',3],['Vertical speed m/s','vertical_speed_mps',6],['Total fuel kg','remaining_total_fuel_kg',3],['Thrust N','thrust_N',2],['Thrust margin N','thrust_margin_N',2],['Buffet margin','buffet_margin',6],['Mach support margin','Mach_margin',6]];
const COMPONENTS=[['Aircraft horizontal uplink','uplink_aircraft_horizontal_hz'],['Aircraft vertical uplink','vertical_motion_contribution_hz'],['Satellite uplink','uplink_satellite_hz'],['Satellite downlink','downlink_hz'],['Aircraft compensation','aircraft_compensation_hz'],['Satellite + EAFC','satellite_plus_eafc_hz'],['Fixed frequency bias','fixed_bias_hz']];
const RESOURCES=new Set(['remaining_total_fuel_kg','thrust_N','thrust_margin_N','buffet_margin','Mach_margin']);
const base=Date.parse('2014-03-07T19:41:03Z'), minT=Math.min(...D.observations.map(e=>e.elapsed_s)), maxT=Math.max(...Object.values(D.profiles).map(p=>p.end_s));
let t=0,playing=false,last=0;
const fmt=(n,d=6)=>n==null||!Number.isFinite(n)?'Unavailable':n.toFixed(d);
const utc=s=>new Date(base+s*1000).toISOString().replace('T',' ').replace('.000Z',' UTC');
const short=s=>utc(s).slice(11,19);
const keys=()=> $('demo').value==='both'?Object.keys(D.profiles):[$('demo').value];
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
function svg(tag,attrs,parent=$('map')){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;}
function project(lat,lon){const [west,east,south,north]=D.extent;return [35+(lon-west)/(east-west)*950,20+(north-lat)/(north-south)*385];}
function stateAt(p,time){
 if(!p.states.length||time<p.states[0].elapsed_s||time>Math.min(p.end_s,p.states.at(-1).elapsed_s))return null;
 const i=p.states.findIndex(s=>s.elapsed_s>=time),b=p.states[i];
 if(!b)return null;
 if(Math.abs(b.elapsed_s-time)<1e-7)return {state:b,exact:true};
 const a=p.states[i-1];if(!a||b.elapsed_s-a.elapsed_s>30.000001)return null;
 const fraction=(time-a.elapsed_s)/(b.elapsed_s-a.elapsed_s),state={elapsed_s:time,resource_valid:a.resource_valid&&b.resource_valid};
 for(const [,key] of STATS){
  if(a[key]==null||b[key]==null||(RESOURCES.has(key)&&!state.resource_valid))state[key]=null;
  else if(key==='heading_deg'||key==='track_deg')state[key]=(a[key]+fraction*((b[key]-a[key]+540)%360-180)+360)%360;
  else state[key]=a[key]+fraction*(b[key]-a[key]);
 }return {state,exact:false};
}
function eventAt(p){return p.events.find(e=>Math.abs(e.elapsed_s-t)<1e-7);}
function pause(message='Paused. Press Play to continue.'){playing=false;$('play').textContent='▶ Play';$('play-status').textContent=message;}
function seek(time){pause();t=Math.max(minT,Math.min(maxT,time));render();}
function drawMap(){
 const map=$('map');map.replaceChildren();const [west,east,south,north]=D.extent;
 for(let lon=Math.floor(west/10)*10+10;lon<=east;lon+=10){const [x,y]=project(south,lon),[,top]=project(north,lon);svg('line',{x1:x,x2:x,y1:top,y2:y,stroke:'#d0dfe3'});svg('text',{x,y:y+15,fill:'#60737b'}).textContent=lon+'°E';}
 for(let lat=Math.floor(south/10)*10+10;lat<=north;lat+=10){const [x,y]=project(lat,west),[right]=project(lat,east);svg('line',{x1:x,x2:right,y1:y,y2:y,stroke:'#d0dfe3'});svg('text',{x:x-4,y:y+4,fill:'#60737b','text-anchor':'end'}).textContent=Math.abs(lat)+(lat<0?'S':'N');}
 svg('text',{x:44,y:13,fill:'#60737b'}).textContent='Equirectangular · coastline unavailable · no crash locations';
 for(const key of keys()){
  const p=D.profiles[key],color=COLORS[key],active=eventAt(p);
  if(active?.arc)for(const line of active.arc.segments)for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];if(Math.abs(a[1]-b[1])>=10)continue;const [x1,y1]=project(...a),[x2,y2]=project(...b);svg('line',{x1,y1,x2,y2,stroke:color,'stroke-dasharray':'4 3','stroke-width':1,opacity:.65});}
  const sample=stateAt(p,t),trail=p.states.filter(s=>s.elapsed_s<=Math.min(t,p.end_s));if(sample&&!sample.exact)trail.push(sample.state);
  for(let i=1;i<trail.length;i++){const a=trail[i-1],b=trail[i];if(b.elapsed_s-a.elapsed_s>30.000001)continue;const [x1,y1]=project(a.latitude_deg,a.longitude_deg),[x2,y2]=project(b.latitude_deg,b.longitude_deg);svg('line',{x1,y1,x2,y2,stroke:color,'stroke-width':2});}
  for(const e of p.events){if(!e.state)continue;const [cx,cy]=project(e.state.latitude_deg,e.state.longitude_deg);const point=svg('circle',{cx,cy,r:5,fill:'white',stroke:color,'stroke-width':2,class:'event-point',tabindex:0,role:'button','aria-label':p.name+' '+utc(e.elapsed_s)});point.addEventListener('click',()=>seek(e.elapsed_s));point.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();seek(e.elapsed_s);}});svg('title',{},point).textContent=p.name+' '+utc(e.elapsed_s);}
  if(sample){const s=sample.state,[x,y]=project(s.latitude_deg,s.longitude_deg);svg('polygon',{points:'0,-9 -5,6 0,3 5,6',transform:`translate(${x} ${y}) rotate(${s.track_deg})`,fill:color,stroke:'white'});svg('text',{x:x+10,y:y-10,fill:color,'font-weight':'bold'}).textContent=p.name;}
 }
}
function stats(){
 $('stats').replaceChildren();for(const key of keys()){
  const p=D.profiles[key],sample=stateAt(p,t),event=eventAt(p),card=el('article',null,'profile-card '+key);
  card.append(el('h3',p.name),el('p','Archived χ² '+p.archived_chi2+' · mesh '+p.mesh_s+' s','recorded-score'));
  let note=!sample?'MISSING STATE — no saved aircraft position.':event?.state?event.status+' · EXACT SAVED EVENT':sample.exact?'SAVED CALCULATED SAMPLE':'INTERPOLATED PLAYBACK · presentation only';
  if(sample&&!sample.state.resource_valid)note+=' · Powered-flight resource physics unavailable or stopped.';
  if(p.early_stop)note+=' · EARLY STOP: '+p.resource_status.status;
  if(t===p.end_s)note+=' · DISPLAY STOP; aircraft position, not a crash location.';
  card.append(el('p',note,'state-note'));const table=el('table',null,'stats-table');
  for(const [label,k,d] of STATS){const tr=el('tr');tr.append(el('th',label),el('td',fmt(sample&&(!RESOURCES.has(k)||sample.state.resource_valid)?sample.state[k]:null,d)));table.append(tr);}
  card.append(table,el('p',D.source_runs[key],'scope-line'));$('stats').append(card);
 }
}
// Original Flight Lab signed component chart, using stored components only.
function components(parent,values){
 const max=Math.max(1,...COMPONENTS.map(([,k])=>Math.abs(values[k]||0)));
 for(const [name,key] of COMPONENTS){const val=values[key],row=el('div',null,'component'),label=el('span',name);const plot=document.createElementNS(NS,'svg');plot.setAttribute('viewBox','0 0 200 22');plot.setAttribute('preserveAspectRatio','none');plot.setAttribute('aria-hidden','true');plot.classList.add('bar-plot');svg('line',{x1:100,x2:100,y1:0,y2:22,class:'axis'},plot);if(val!=null){const width=Math.abs(val)/max*97;svg('rect',{x:val<0?100-width:100,y:5,width,height:12,rx:2,class:val<0?'neg':'pos'},plot);}row.append(label,plot,el('span',(val>0?'+':'')+fmt(val),'number'));parent.append(row);}
}
function signals(){
 $('signals').replaceChildren();let any=false;
 for(const key of keys()){
  const p=D.profiles[key],e=eventAt(p);if(!e)continue;any=true;
  const box=el('article',null,'event-panel');box.append(el('h3',p.name+' · '+e.event_id+' · '+utc(e.elapsed_s)),el('p',e.status+' · '+e.classification+' · '+e.note));
  if(!e.state){box.append(el('p','Predictions, signal components and timing arc unavailable. No archived score assigned.'));$('signals').append(box);continue;}
  const wrap=el('div',null,'comparison-scroll'),table=el('table'),head=el('tr');for(const v of ['Signal','Observed','Archived / diagnostic','Residual','Zero-vz','Residual'])head.append(el('th',v));table.append(head);
  for(const [label,k] of [['BTO µs','BTO_us'],['BFO Hz','BFO_hz']]){const row=el('tr'),obs=e[k],a=e.archived?.[k],z=e.zero_vertical?.[k];for(const v of [label,fmt(obs),fmt(a),fmt(obs!=null&&a!=null?obs-a:null),fmt(z),fmt(obs!=null&&z!=null?obs-z:null)])row.append(el('td',v));table.append(row);}wrap.append(table);box.append(wrap);
  box.append(el('p',e.score_term?`Archived χ² terms: BTO ${e.score_term.BTO_scored?String(e.BTO_score_contribution):'anchor excluded'}; BFO ${e.BFO_score_contribution}.`:'Unscored call: no archived χ² contribution. Height-derived result is diagnostic.'));
  box.append(el('p',e.arc?`Saved BTO arc · ${e.arc.timestamp_utc} · altitude ${e.arc.altitude_m} m · ${e.arc.datum}`:'No timing arc — BFO-only observation.'));
  const grid=el('div',null,'signal-grid');
  for(const [view,title] of [['archived',e.score_term?'Archived scoring · height-derived vertical speed':'Unscored height-derived diagnostic'],['zero_vertical','Zero vertical speed · K-mode OPEN · diagnostic']]){
   const s=e[view],panel=el('section');if(!s){panel.append(el('p','Signal unavailable'));grid.append(panel);continue;}
   panel.append(el('h4',title),el('p','Signal vertical speed '+fmt(s.vertical_speed_mps,8)+' m/s','field-note'));components(panel,s.components);panel.append(el('p','Predicted BFO '+fmt(s.BFO_hz)+' Hz','total-row'));
   const b=s.bto_components;panel.append(el('h4','BTO path breakdown · round trip'));
   panel.append(el('p',b?`Aircraft ↔ satellite: ${fmt(b.aircraft_satellite_round_trip_us)} µs\nSatellite ↔ Perth GES: ${fmt(b.satellite_ground_round_trip_us)} µs\nFixed timing bias: ${fmt(b.bias_us)} µs\nOne-way ranges: ${fmt(b.aircraft_satellite_range_km)} / ${fmt(b.satellite_ground_range_km)} km\nPredicted BTO: ${fmt(s.BTO_us)} µs`:'Unavailable','timing-lines'));grid.append(panel);
  }box.append(grid);$('signals').append(box);
 }if(!any)$('signals').append(el('p','Between observations. Seek to a handshake for exact saved predictions and component breakdowns.'));
}
function allRows(){
 $('all-events').replaceChildren();for(const [key,p] of Object.entries(D.profiles))for(const e of p.events){
  const row=el('tr');row.dataset.time=e.elapsed_s;const first=el('th'),button=el('button',p.name+' · '+utc(e.elapsed_s),'time-link');button.disabled=e.elapsed_s>maxT;button.addEventListener('click',()=>{seek(e.elapsed_s);$('utc').scrollIntoView({block:'center'});});first.append(button,el('div',e.event_id));row.append(first);
  const a=e.archived,z=e.zero_vertical,bto=e.BTO_us!=null?a?.BTO_us:null,bfo=e.BFO_hz!=null?a?.BFO_hz:null;
  for(const v of [e.BTO_us,bto,bto!=null?e.BTO_us-bto:null,e.BFO_hz,bfo,bfo!=null?e.BFO_hz-bfo:null,z?.BFO_hz,z&&e.BFO_hz!=null?e.BFO_hz-z.BFO_hz:null,e.BTO_score_contribution,e.BFO_score_contribution])row.append(el('td',fmt(v)));
  row.append(el('td',(e.arc?'Saved event-altitude timing arc':'No timing arc')+' · '+e.status+' · '+e.classification+' · '+(e.score_term?(e.score_term.BTO_scored?'Archived score terms. ':'First BTO anchor excluded. '):'No archived score. ')+e.note));$('all-events').append(row);
 }
}
function render(){
 $('timeline').value=t;$('utc').textContent=utc(t);drawMap();stats();signals();
 for(const b of $('events').children)b.setAttribute('aria-current',String(Number(b.dataset.time)===t));
 for(const r of $('all-events').children)r.classList.toggle('active',Number(r.dataset.time)===t);
}
function advance(delta){
 let next=Math.min(maxT,t+delta),event=D.observations.find(e=>e.elapsed_s>t+1e-7&&e.elapsed_s<=next);
 if(event){next=event.elapsed_s;pause('Paused at '+short(next)+' UTC handshake. Compare saved predictions; press Play to continue.');}
 t=next;if(t>=maxT)pause('Display stop at 00:11 UTC. Aircraft position, not a crash location.');render();
}
function frame(now){if(playing&&last)advance(Math.min((now-last)/1000,0.25)*Number($('speed').value));last=now;requestAnimationFrame(frame);}
$('timeline').min=minT;$('timeline').max=maxT;
$('timeline').addEventListener('input',()=>seek(Number($('timeline').value)));
$('demo').value=['c120','arm_a','both'].includes(location.hash.slice(1))?location.hash.slice(1):'c120';
$('demo').addEventListener('change',()=>{pause();render();});
$('play').addEventListener('click',()=>{if(playing)pause();else{if(t>=maxT)t=0;playing=true;last=performance.now();$('play').textContent='Ⅱ Pause';$('play-status').textContent='Playing saved samples. Stops at the next handshake.';render();}});
$('replay').addEventListener('click',()=>{seek(0);$('play').click();});
for(const e of D.observations){const b=el('button',(e.BTO_us==null?'○ ':'◆ ')+short(e.elapsed_s));b.dataset.time=e.elapsed_s;b.title=e.event_id+' · '+e.classification+' · '+e.note;b.disabled=e.elapsed_s>maxT;b.addEventListener('click',()=>seek(e.elapsed_s));$('events').append(b);}
$('identity').textContent='Saved model identity: '+D.model_identity;
const a=D.recorded_acceptance;$('checks').textContent=`Recorded acceptance: C120 χ² ${a.controls.C120.expected_chi2}; Arm A χ² ${a.controls.Arm_A.expected_chi2}, both recorded bit-for-bit. Gate BFO ${a.gate_bfo_hz} Hz; inverse residuals BTO ${a.inverse_BTO_error_us} µs / BFO ${a.inverse_BFO_error_hz} Hz.`;
allRows();render();requestAnimationFrame(frame);
