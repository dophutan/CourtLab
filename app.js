'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const colors=['#56adff','#70e0bd','#ffb965','#fa82a5'], ids=['A1','A2','B1','B2'];
const presets=[
{id:'free',name:'Tự do',desc:'Bố trí theo ý bạn',p:[[.24,.27],[.24,.73],[.76,.27],[.76,.73]]},
{id:'attack',name:'Tấn công trước – sau',desc:'Đội A tấn công',p:[[.39,.46],[.13,.58],[.77,.26],[.77,.74]]},
{id:'defense',name:'Phòng thủ song song',desc:'Đội A phòng thủ',p:[[.22,.25],[.22,.75],[.61,.47],[.88,.54]]},
{id:'serve',name:'Giao cầu ngắn',desc:'Vị trí giao và đỡ cầu',p:[[.335,.70],[.13,.45],[.67,.30],[.87,.56]]},
{id:'rotation',name:'Xoay vòng vị trí',desc:'Chuyển đổi đội hình',p:[[.33,.71],[.16,.29],[.76,.24],[.76,.76]]}
];
const clone=v=>JSON.parse(JSON.stringify(v)), fresh=()=>({p:clone(presets[0].p),ball:null,paths:[],formation:'free',names:['Người chơi 1','Người chơi 2','Người chơi 3','Người chơi 4'],zones:false});
let state=fresh(),history=[],steps=[],selectedStep=-1,tool='move',playing=false,playToken=0,gesture=null,draft=null,timer;
let playTime=0,flight=null,showFlight=true,loop=false,dirty=false,isInterpolated=false,rallyTitle='Pha cầu tự do';
const SHOTS={
 serve:{name:'Giao cầu',curve:.055,duration:.65},clear:{name:'Clear',curve:.17,duration:1.8},
 lift:{name:'Lift',curve:.14,duration:1.55},smash:{name:'Smash',curve:0,duration:.55},
 drop:{name:'Drop',curve:.09,duration:1.2},drive:{name:'Drive',curve:0,duration:.7},
 net:{name:'Net Shot',curve:.045,duration:.65},block:{name:'Block',curve:0,duration:.7}
};
const TRAJECTORIES=['auto','straight','curve-up','curve-down'];
const court=$('#court'),canvas=$('#court-canvas'),ctx=canvas.getContext('2d'),markers=$$('.marker'),shuttle=$('#shuttle');
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
function notify(msg){const t=$('#toast');t.textContent=msg;t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),2600);}
function remember(){history.push(clone(state));if(history.length>60)history.shift();}
function cancelPlay(){if(playing){playing=false;playToken++;court.classList.remove('playing');}updateTransport();}
function markDirty(){dirty=true;isInterpolated=false;flight=null;updateEditor();}
function updateState(){cancelPlay();remember();markDirty();}
function setTool(next){tool=next;$$('[data-tool]').forEach(b=>{const active=b.dataset.tool===next;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',active)});court.classList.toggle('drawing',next!=='move');$('#hint').textContent={move:'Kéo thả các người chơi để sắp xếp vị trí.',arrow:'Kéo từ điểm xuất phát đến điểm đích để vẽ hướng chạy.',shot:'Kéo trên sân để vẽ đường cầu nét đứt.',erase:'Chạm vào nét vẽ cần xóa.'}[next];}
function drawScene(c,w,h,s,withPlayers=false,preview=null,route=null){
 const X=x=>x*w,Y=y=>y*h; c.clearRect(0,0,w,h);
 c.fillStyle='#286349';c.fillRect(0,0,w,h);
 for(let i=0;i<12;i++){c.fillStyle=i%2?'#2b684d':'#286349';c.fillRect(i*w/12,0,w/12,h);}
 if(s.zones){for(let side=0;side<2;side++){const a=s.p[side*2],b=s.p[side*2+1]; const vertical=Math.abs(a[0]-b[0])>Math.abs(a[1]-b[1])*0.5;const ox=side*.5; c.save();c.beginPath();c.rect(X(ox),0,w/2,h);c.clip();let m=vertical?(a[0]+b[0])/2:(a[1]+b[1])/2;let lo=vertical?Math.min(a[0],b[0]):Math.min(a[1],b[1]);let first=(vertical?a[0]:a[1])===lo?side*2:side*2+1;c.globalAlpha=.19;c.fillStyle=colors[first];if(vertical)c.fillRect(X(ox),0,X(m-ox),h);else c.fillRect(X(ox),0,w/2,Y(m));c.fillStyle=colors[first===side*2?side*2+1:side*2];if(vertical)c.fillRect(X(m),0,X(ox+.5-m),h);else c.fillRect(X(ox),Y(m),w/2,Y(1-m));c.restore();}}
 c.strokeStyle='#d4e5d3';c.lineWidth=Math.max(1.3,w*.003);c.lineCap='butt';c.setLineDash([]);let inset=c.lineWidth/2;c.strokeRect(inset,inset,w-c.lineWidth,h-c.lineWidth);
 function line(x1,y1,x2,y2){c.beginPath();c.moveTo(X(x1),Y(y1));c.lineTo(X(x2),Y(y2));c.stroke();}
 for(const y of [.0754,.9246])line(0,y,1,y);
 for(const x of [.0567,.3522,.6478,.9433])line(x,0,x,1);
 line(0,.5,.3522,.5);line(.6478,.5,1,.5);
 c.strokeStyle='#112a22';c.lineWidth=Math.max(4,w*.009);line(.5,0,.5,1);c.strokeStyle='#eef6e9';c.lineWidth=Math.max(2,w*.004);line(.5,0,.5,1);
 function path(p){const a=p.a,b=p.b,dx=X(b[0]-a[0]),dy=Y(b[1]-a[1]),angle=Math.atan2(dy,dx),head=Math.max(8,w*.018);c.strokeStyle=p.type==='shot'?'#fff1a1':'#f1fff6';c.fillStyle=c.strokeStyle;c.lineWidth=Math.max(2.5,w*.005);c.lineCap='round';c.setLineDash(p.type==='shot'?[Math.max(5,w*.013),Math.max(4,w*.008)]:[]);line(a[0],a[1],b[0],b[1]);c.setLineDash([]);c.beginPath();c.moveTo(X(b[0]),Y(b[1]));c.lineTo(X(b[0])-head*Math.cos(angle-.5),Y(b[1])-head*Math.sin(angle-.5));c.lineTo(X(b[0])-head*Math.cos(angle+.5),Y(b[1])-head*Math.sin(angle+.5));c.closePath();c.fill();}
 if(route){
   const a=route.a,b=route.b,control=route.c;
   c.save();c.lineWidth=Math.max(2,w*.004);c.strokeStyle='#ffe891';c.setLineDash([Math.max(5,w*.012),Math.max(4,w*.008)]);c.beginPath();c.moveTo(X(a[0]),Y(a[1]));c.quadraticCurveTo(X(control[0]),Y(control[1]),X(b[0]),Y(b[1]));c.stroke();c.setLineDash([]);
   const angle=Math.atan2(Y(b[1]-control[1]),X(b[0]-control[0])),head=Math.max(8,w*.015);c.fillStyle='#ffe891';c.beginPath();c.moveTo(X(b[0]),Y(b[1]));c.lineTo(X(b[0])-head*Math.cos(angle-.53),Y(b[1])-head*Math.sin(angle-.53));c.lineTo(X(b[0])-head*Math.cos(angle+.53),Y(b[1])-head*Math.sin(angle+.53));c.closePath();c.fill();c.restore();
 }
 s.paths.forEach(path);if(preview)path(preview);
 if(withPlayers){const r=Math.max(12,w*.028);s.p.forEach((p,i)=>{c.beginPath();c.arc(X(p[0]),Y(p[1]),r,0,Math.PI*2);c.fillStyle=colors[i];c.fill();c.strokeStyle='#efffef';c.lineWidth=Math.max(2,w*.003);c.stroke();c.fillStyle='#142220';c.font='bold '+Math.max(12,w*.019)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(ids[i],X(p[0]),Y(p[1]));});if(s.ball){c.fillStyle='#fff5c2';c.beginPath();c.arc(X(s.ball[0]),Y(s.ball[1]),r*.55,0,Math.PI*2);c.fill();}}
}
function render(fast=false){
 const r=court.getBoundingClientRect(),dpr=window.devicePixelRatio||1,w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
 if(w>0&&h>0){if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}drawScene(ctx,w,h,state,false,draft,showFlight?currentRoute():null);}
 markers.forEach((m,i)=>{m.style.left=state.p[i][0]*100+'%';m.style.top=state.p[i][1]*100+'%';if(fast!==true)m.setAttribute('aria-label',ids[i]+' '+state.names[i]+', kéo thả hoặc dùng phím mũi tên');});
 shuttle.hidden=!state.ball;if(state.ball){shuttle.style.left=state.ball[0]*100+'%';shuttle.style.top=state.ball[1]*100+'%';}
 if(fast===true)return;
 $('#ball-toggle').setAttribute('aria-pressed',!!state.ball);$('#zones').setAttribute('aria-pressed',state.zones);
 $$('.preset').forEach(b=>{const active=b.dataset.preset===state.formation;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);});
 $('#formation-label').textContent=state.formation==='free'?'Đội hình tự do':(presets.find(p=>p.id===state.formation)?.name||'Tùy chỉnh');$('#undo').disabled=!history.length;$('#clear').disabled=!state.paths.length;
}
function point(e){const r=court.getBoundingClientRect();return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)];}
function markerBounds(p,el){const r=court.getBoundingClientRect(),mx=el.offsetWidth/2/r.width,my=el.offsetHeight/2/r.height;return [clamp(p[0],mx,1-mx),clamp(p[1],my,1-my)];}
function setPos(i,p,el){if(i===4)state.ball=markerBounds(p,el);else{state.p[i]=markerBounds(p,el);state.formation='free';}render();}
function installDrag(el,i){el.addEventListener('pointerdown',e=>{if(tool!=='move'||e.button!==0)return; e.preventDefault(); updateState();const p=point(e),pos=i===4?state.ball:state.p[i];gesture={id:e.pointerId,el,i,dx:p[0]-pos[0],dy:p[1]-pos[1]};el.setPointerCapture(e.pointerId);});el.addEventListener('pointermove',e=>{if(gesture?.el!==el||gesture.id!==e.pointerId)return;const p=point(e);setPos(i,[p[0]-gesture.dx,p[1]-gesture.dy],el);});function end(){if(gesture?.el===el){gesture=null;render();}}el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end);el.addEventListener('keydown',e=>{const d={ArrowLeft:[-.015,0],ArrowRight:[.015,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]}[e.key];if(!d)return;e.preventDefault();updateState();const pos=i===4?state.ball:state.p[i];setPos(i,[pos[0]+d[0],pos[1]+d[1]],el);});}
markers.forEach(installDrag);installDrag(shuttle,4);
function segmentDistance(p,a,b){const r=court.getBoundingClientRect(),ax=a[0]*r.width,ay=a[1]*r.height,bx=b[0]*r.width,by=b[1]*r.height,px=p[0]*r.width,py=p[1]*r.height;let dx=bx-ax,dy=by-ay,t=clamp(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1));return Math.hypot(px-(ax+t*dx),py-(ay+t*dy));}
canvas.addEventListener('pointerdown',e=>{if(tool==='move'||e.button!==0)return;e.preventDefault();const p=point(e);if(tool==='erase'){const matches=state.paths.map((v,i)=>({i,d:segmentDistance(p,v.a,v.b)})).filter(v=>v.d<22).sort((a,b)=>a.d-b.d);if(matches.length){updateState();state.paths.splice(matches[0].i,1);render();}return;}cancelPlay();draft={type:tool,a:p,b:p};gesture={id:e.pointerId,el:canvas};canvas.setPointerCapture(e.pointerId);render();});
canvas.addEventListener('pointermove',e=>{if(!draft||gesture?.id!==e.pointerId)return;draft.b=point(e);render();});
function endDraw(e,commit){if(!draft||gesture?.id!==e.pointerId)return;if(commit&&Math.hypot(draft.a[0]-draft.b[0],draft.a[1]-draft.b[1])>.02){remember();state.paths.push(draft);markDirty();}draft=null;gesture=null;render();}
canvas.addEventListener('pointerup',e=>endDraw(e,true));canvas.addEventListener('pointercancel',e=>endDraw(e,false));
$('#presets').replaceChildren(...presets.map(p=>{const b=document.createElement('button');b.className='preset';b.dataset.preset=p.id;b.type='button';const mini=document.createElement('span');mini.className='preset-preview';p.p.forEach((v,i)=>{const m=document.createElement('i');m.className='mini';m.style.cssText='left:'+v[0]*100+'%;top:'+v[1]*100+'%;background:'+colors[i];mini.append(m)});const copy=document.createElement('span'),title=document.createElement('strong'),desc=document.createElement('small');title.textContent=p.name;desc.textContent=p.desc;copy.append(title,desc);b.append(mini,copy);b.addEventListener('click',()=>{updateState();state.p=clone(p.p);state.formation=p.id;state.paths=[];if(p.id==='serve')state.ball=[.35,.70];else state.ball=null;setTool('move');render();});return b;}));
$$('[data-tool]').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
$('#ball-toggle').addEventListener('click',()=>{updateState();state.ball=state.ball?null:[.5,.5];setTool('move');render();});
$('#zones').addEventListener('click',()=>{updateState();state.zones=!state.zones;render();});
$('#undo').addEventListener('click',()=>{cancelPlay();if(history.length){state=history.pop();markDirty();syncNames();render();}});
$('#clear').addEventListener('click',()=>{if(state.paths.length){updateState();state.paths=[];render();}});
$('#reset').addEventListener('click',()=>{updateState();const names=state.names;state=fresh();state.names=names;setTool('move');render();notify('Đã đặt lại sân');});
$$('[data-name]').forEach(input=>{input.addEventListener('change',()=>{updateState();state.names[Number(input.dataset.name)]=input.value.trim()||ids[Number(input.dataset.name)];syncNames();render();});});
function syncNames(){$$('[data-name]').forEach(x=>x.value=state.names[Number(x.dataset.name)]);}

// Each step records a full board snapshot and the incoming shot from the previous step.
function meta(shot='serve',duration=SHOTS[shot]?.duration||1,trajectory='auto',note=''){
 return {shot:SHOTS[shot]?shot:'drive',duration:clamp(Number(duration)||1,.2,10),trajectory:TRAJECTORIES.includes(trajectory)?trajectory:'auto',note:String(note||'').slice(0,280)};
}
function readMeta(){return meta($('#shot-type').value,$('#duration').value,$('#trajectory').value,$('#step-note').value.trim());}
function writeMeta(m){$('#shot-type').value=m.shot;$('#duration').value=m.duration;$('#trajectory').value=m.trajectory;$('#step-note').value=m.note;}
function record(m=readMeta()){return {board:clone(state),...m};}
function times(){let t=0;return steps.map((s,i)=>i?(t+=s.duration):0);}
function totalTime(){return times().at(-1)||0;}
function formatTime(t){const ds=Math.round(Math.max(0,t)*10);return Math.floor(ds/600)+':'+String(Math.floor(ds/10)%60).padStart(2,'0')+'.'+ds%10;}
function routeFor(a,b,m){if(!a||!b)return null;let curve=m.trajectory==='straight'?0:m.trajectory==='curve-up'?-.18:m.trajectory==='curve-down'?.18:(SHOTS[m.shot]?.curve||0)*(a[1]+b[1]>.95?-1:1);
 return {a:clone(a),b:clone(b),c:[(a[0]+b[0])/2,clamp((a[1]+b[1])/2+curve,.025,.975)]};
}
function routePoint(r,t){return r.a.map((a,i)=>(1-t)*(1-t)*a+2*(1-t)*t*r.c[i]+t*t*r.b[i]);}
function currentRoute(){
 if(flight&&(playing||isInterpolated))return flight;
 if(selectedStep>0&&steps[selectedStep-1]?.board.ball&&state.ball)return routeFor(steps[selectedStep-1].board.ball,state.ball,readMeta());
 return null;
}
function updateTransport(){
 const total=totalTime(),seek=$('#seek');$('#play').textContent=playing?'Ⅱ':'▶';$('#play').setAttribute('aria-label',playing?'Tạm dừng':(isInterpolated?'Tiếp tục':'Phát lại pha cầu'));
 $('#play').disabled=steps.length<2;$('#prev-step').disabled=steps.length===0||playTime<=.0001;$('#next-step').disabled=steps.length===0||playTime>=total-.0001;
 seek.disabled=steps.length<2;seek.max=total||1;seek.value=Math.min(playTime,total);$('#elapsed').textContent=formatTime(playTime);$('#total').textContent=formatTime(total);
 $('#loop').setAttribute('aria-pressed',loop);court.classList.toggle('playing',playing);
}
function updateEditor(){
 $('#editor-title').textContent=selectedStep<0?'Thiết lập bước mới':selectedStep===0?'Bước 1 · Vị trí xuất phát':'Bước '+(selectedStep+1)+' · '+SHOTS[readMeta().shot].name;
 $('#update-step').disabled=selectedStep<0||playing;$('#delete-step').disabled=selectedStep<0||playing;$('#add-step').disabled=steps.length>=30||playing;$('#clear-steps').disabled=!steps.length||playing;
 ['#shot-type','#trajectory','#duration','#step-note'].forEach(s=>$(s).disabled=playing);
 $('#editor-hint').textContent=playing?'Đang phát mô phỏng.':dirty&&selectedStep>=0?'Có chỉnh sửa chưa lưu. Cập nhật hoặc thêm bước mới.':selectedStep===0?'Bước đầu chỉ lưu vị trí và ghi chú.':selectedStep>=0?'Cú đánh này đi từ bước trước đến bước hiện tại.':'Kéo vị trí và quả cầu, rồi thêm bước.';
}
function updateStatus(){
 const panel=$('#rally-status');panel.hidden=selectedStep<0||!steps.length;if(panel.hidden)return;
 const i=selectedStep,s=steps[i];if(!s)return;
 $('#rally-current-shot').textContent=i===0?'Vị trí xuất phát':SHOTS[s.shot]?.name||'Cú đánh';
 $('#rally-current-note').textContent=s.note||'Chưa có ghi chú cho bước này.';
 $('#rally-current-count').textContent=(i+1)+' / '+steps.length;
}
function updateTimeline(){
 const box=$('#steps');box.replaceChildren();
 if(!steps.length){let p=document.createElement('span');p.className='step-empty';p.textContent='Chưa có bước. Thêm vị trí bắt đầu.';box.append(p);}
 steps.forEach((s,i)=>{let b=document.createElement('button');b.className='step'+(selectedStep===i?' current':'')+(i<selectedStep?' completed':'');b.title='Xem bước '+(i+1);b.setAttribute('aria-pressed',String(selectedStep===i));const n=document.createElement('span'),k=document.createElement('strong');n.textContent='Bước '+(i+1)+(i?' · '+Number(s.duration.toFixed(2))+'s':'');k.textContent=i===0?'Bắt đầu':SHOTS[s.shot]?.name||'Cú đánh';b.append(n,k);b.onclick=()=>{if(!allowSwitch())return;selectStep(i);};box.append(b);});
 $('#timeline-desc').textContent=steps.length?rallyTitle+' · '+steps.length+' bước · '+totalTime().toFixed(1)+' giây':'Thêm vị trí xuất phát, sau đó tạo từng cú đánh.';
 updateTransport();updateEditor();updateStatus();
}
function allowSwitch(){return !dirty||selectedStep<0||confirm('Vị trí hoặc ghi chú hiện tại chưa được cập nhật vào bước. Bỏ chỉnh sửa này?');}
function selectStep(i){
 cancelPlay();if(i<0||i>=steps.length)return;
 selectedStep=i;playTime=times()[i];flight=null;isInterpolated=false;dirty=false;state=clone(steps[i].board);writeMeta(steps[i]);syncNames();setTool('move');render();updateTimeline();
}
function ensureBall(){
 if(!state.ball){const p=state.p[0];state.ball=steps[selectedStep]?.board.ball?clone(steps[selectedStep].board.ball):[clamp(p[0]+.045,.035,.965),clamp(p[1]+.065,.06,.94)];}
}
$('#add-step').onclick=()=>{
 cancelPlay();if(steps.length>=30)return;
 ensureBall();const m=readMeta();const insert=selectedStep>=0?selectedStep+1:steps.length;
 steps.splice(insert,0,record(m));selectStep(insert);notify('Đã thêm bước '+(insert+1));
};
$('#update-step').onclick=()=>{if(selectedStep<0)return;cancelPlay();ensureBall();steps[selectedStep]=record();selectStep(selectedStep);notify('Đã cập nhật bước '+(selectedStep+1));};
$('#delete-step').onclick=()=>{if(selectedStep<0)return;if(!confirm('Xóa bước '+(selectedStep+1)+' khỏi pha cầu?'))return;let i=selectedStep;cancelPlay();steps.splice(i,1);if(steps.length){selectStep(Math.min(i,steps.length-1));}else{selectedStep=-1;playTime=0;flight=null;isInterpolated=false;dirty=false;writeMeta(meta());render();updateTimeline();}notify('Đã xóa bước');};
$('#clear-steps').onclick=()=>{if(!steps.length||!confirm('Xóa toàn bộ '+steps.length+' bước của pha cầu hiện tại?'))return;cancelPlay();steps=[];selectedStep=-1;playTime=0;dirty=false;flight=null;isInterpolated=false;rallyTitle='Pha cầu tự do';writeMeta(meta());render();updateTimeline();notify('Đã xóa chuỗi');};
$('#shot-type').onchange=()=>{const shot=$('#shot-type').value;$('#duration').value=SHOTS[shot].duration;$('#trajectory').value='auto';markDirty();render();};
for(const id of ['#trajectory','#duration','#step-note'])$(id).addEventListener('input',()=>{markDirty();render();});
$('#duration').addEventListener('change',()=>{$('#duration').value=readMeta().duration;});
$('#flight-toggle').onclick=()=>{showFlight=!showFlight;$('#flight-toggle').setAttribute('aria-pressed',showFlight);render();};
$('#loop').onclick=()=>{loop=!loop;updateTransport();};
$('#prev-step').onclick=()=>{if(!allowSwitch())return;const ts=times();let i=ts.findLastIndex(t=>t<playTime-.0001);selectStep(Math.max(0,i));};
$('#next-step').onclick=()=>{if(!allowSwitch())return;const i=times().findIndex(t=>t>playTime+.0001);selectStep(i<0?steps.length-1:i);};
function seekTo(t){
 if(!steps.length)return;
 const ts=times(),total=ts.at(-1);playTime=clamp(t,0,total);
 let i=ts.findIndex((v,j)=>j>0&&v>=playTime-.000001);
 if(playTime<=.000001||steps.length===1){i=0;}
 else if(i===-1){i=steps.length-1;}
 let a=steps[Math.max(0,i-1)],b=steps[i],u=i===0?1:clamp((playTime-ts[i-1])/b.duration),ease=u*u*(3-2*u);
 const old=selectedStep;selectedStep=i;
 state=clone(b.board);
 if(i>0&&u<1){state.p=a.board.p.map((p,j)=>p.map((v,k)=>v+(b.board.p[j][k]-v)*ease));}
 flight=i>0?routeFor(a.board.ball,b.board.ball,b):null;
 if(flight){ // Simulated shot pacing, not physics or real-world timing.
   const shotProgress=b.shot==='smash'?Math.pow(u,.75):b.shot==='drop'?u*u:u;
   state.ball=routePoint(flight,shotProgress);
 }else if(i>0&&u<.5)state.ball=clone(a.board.ball);
 isInterpolated=i>0&&u<.999999;
 dirty=false;
 if(old!==i){writeMeta(b);syncNames();updateTimeline();}
 render(playing&&old===i);if(playing&&old===i){$('#seek').value=playTime;$('#elapsed').textContent=formatTime(playTime);}else{updateTransport();updateStatus();}
}
$('#seek').addEventListener('input',()=>{if(!steps.length)return;cancelPlay();dirty=false;seekTo(Number($('#seek').value));updateEditor();});
$('#play').onclick=()=>{
 if(playing){cancelPlay();updateEditor();return;}
 if(steps.length<2||!allowSwitch())return;
 dirty=false;if(playTime>=totalTime()-.0001){playTime=0;}setTool('move');playing=true;let token=++playToken,last=performance.now();seekTo(playTime);updateTimeline();
 function frame(now){
  if(!playing||token!==playToken)return;
  let delta=Math.max(0,(now-last)/1000);last=now;
  let next=playTime+delta*Number($('#speed').value);
  if(next>=totalTime()){
   if(loop){next=next%totalTime();}else{seekTo(totalTime());playing=false;isInterpolated=false;flight=null;render();updateTimeline();return;}
  }
  seekTo(next);requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
};

// Example tactical sequences use editable positions and 2D illustrative flight.
const library=[
 {name:'Giao cầu ngắn & ép lưới',desc:'Giao ngắn, gài lưới, nâng cầu rồi dứt điểm từ phía sau.',frames:[
  ['serve',.6,'A1 chuẩn bị giao ngắn; A2 giữ phía sau.',[[.34,.70],[.13,.45],[.67,.30],[.87,.56]],[.36,.71]],
  ['serve',.7,'B1 tiến lên đỡ giao cầu ngay sát lưới.',[[.37,.66],[.18,.48],[.57,.29],[.81,.59]],[.55,.31]],
  ['net',.65,'B1 trả lưới; A1 bước vào vùng trước sân.',[[.43,.34],[.20,.68],[.57,.29],[.79,.66]],[.44,.36]],
  ['lift',1.5,'A1 nâng cầu sâu; đội A lùi về thế phòng thủ.',[[.25,.26],[.25,.74],[.62,.40],[.91,.66]],[.91,.67]],
  ['smash',.55,'B2 đập chéo; B1 sẵn sàng bắt lưới.',[[.25,.20],[.25,.74],[.59,.48],[.88,.67]],[.19,.23]],
  ['block',.8,'A1 chặn cầu về lưới rồi chuẩn bị chuyển đổi.',[[.32,.28],[.31,.74],[.58,.43],[.83,.66]],[.58,.40]]
 ]},
 {name:'Phòng thủ rồi phản công',desc:'Hai người chia sân, chặn smash và chuyển sang tấn công.',frames:[
  ['smash',.6,'Đội B tấn công trước – sau; A phòng thủ song song.',[[.24,.27],[.24,.73],[.60,.45],[.86,.67]],[.84,.65]],
  ['smash',.55,'B2 đập vào nửa sân A2.',[[.24,.25],[.22,.70],[.60,.40],[.85,.67]],[.24,.69]],
  ['block',.7,'A2 chặn cầu ngắn buộc B1 tiến lên.',[[.24,.25],[.30,.67],[.57,.70],[.83,.40]],[.55,.72]],
  ['lift',1.5,'B1 nâng cầu về cuối sân; A1 lùi nhận cầu.',[[.10,.24],[.38,.62],[.74,.26],[.74,.73]],[.11,.22]],
  ['smash',.5,'A1 tấn công; A2 ở trước chuẩn bị bắt lưới.',[[.13,.24],[.42,.56],[.79,.27],[.78,.72]],[.75,.73]]
 ]},
 {name:'Đấu drive tốc độ',desc:'Các đường cầu ngang, đổi vị trí theo nhịp trao đổi.',frames:[
  ['drive',.7,'Hai đội đứng cân bằng để đấu cầu ngang.',[[.32,.31],[.28,.72],[.69,.28],[.71,.70]],[.33,.32]],
  ['drive',.65,'A1 tạt chéo; B2 bước vào đường cầu.',[[.32,.31],[.29,.72],[.69,.27],[.66,.68]],[.67,.67]],
  ['drive',.6,'B2 trả thẳng về A2.',[[.36,.31],[.33,.70],[.69,.27],[.67,.68]],[.32,.69]],
  ['drive',.65,'A2 đổi hướng, kéo B1 lệch khỏi trung tâm.',[[.34,.34],[.34,.69],[.65,.29],[.73,.72]],[.66,.27]],
  ['drop',1.0,'B1 bỏ nhỏ; A1 tiến lên vùng lưới.',[[.43,.28],[.22,.71],[.64,.30],[.76,.72]],[.44,.28]]
 ]},
 {name:'Xoay vòng tấn công',desc:'Clear, Drop và đổi vai trò giữa người trước – sau.',frames:[
  ['clear',1.5,'A1 đứng trước; A2 chuẩn bị ở cuối sân.',[[.40,.42],[.14,.65],[.76,.26],[.76,.75]],[.14,.66]],
  ['clear',1.8,'A2 phông cầu sâu sang B2.',[[.36,.42],[.23,.64],[.65,.31],[.91,.76]],[.92,.77]],
  ['drop',1.1,'B2 bỏ nhỏ; A1 lao lên đón cầu.',[[.44,.73],[.17,.36],[.62,.53],[.87,.76]],[.44,.75]],
  ['net',.7,'A1 gài lưới, A2 giữ vùng giữa sân.',[[.43,.73],[.23,.37],[.56,.71],[.80,.40]],[.56,.70]],
  ['lift',1.5,'B1 nâng cầu; A2 lùi, A1 chuyển về trung tâm.',[[.40,.52],[.11,.30],[.74,.28],[.74,.73]],[.10,.28]],
  ['smash',.55,'A2 đập chéo; A1 chuẩn bị bắt đường đỡ ngắn.',[[.40,.52],[.14,.31],[.76,.28],[.76,.73]],[.75,.74]]
 ]}
];
function exampleSteps(example){return example.frames.map(([shot,duration,note,p,ball])=>({board:{...fresh(),names:clone(state.names),p:clone(p),ball:clone(ball)},...meta(shot,duration,'auto',note)}));}
function openExample(example){if(steps.length&&!confirm('Mở pha cầu mẫu sẽ thay thế chuỗi bước hiện tại. Tiếp tục?'))return;cancelPlay();steps=exampleSteps(example);rallyTitle=example.name;dirty=false;selectStep(0);$('#board').scrollIntoView({behavior:'smooth',block:'start'});notify('Đã mở pha cầu mẫu');}
$('#rally-cards').replaceChildren(...library.map(example=>{
 let b=document.createElement('button');b.type='button';b.className='rally-card';let mini=document.createElement('canvas');mini.className='rally-mini';mini.width=420;mini.height=191;mini.setAttribute('aria-hidden','true');
 let s=fresh(),a=example.frames[0],next=example.frames[1];s.p=a[3];s.ball=a[4];drawScene(mini.getContext('2d'),420,191,s,true,null,routeFor(a[4],next[4],meta(next[0],next[1])));
 const title=document.createElement('strong'),desc=document.createElement('p'),tag=document.createElement('span');title.textContent=example.name;desc.textContent=example.desc;tag.className='rally-tag';tag.textContent=example.frames.length+' bước · Mở pha cầu';b.append(mini,title,desc,tag);b.onclick=()=>openExample(example);return b;
}));
const storageKey='courtlab-v2';
$('#save').onclick=()=>{try{localStorage.setItem(storageKey,JSON.stringify({state,steps,rallyTitle,selectedStep,dirty,editor:readMeta()}));notify('Đã lưu chiến thuật trên thiết bị này');}catch{notify('Không thể lưu trên thiết bị này');}};
$('#load').onclick=()=>{try{const raw=localStorage.getItem(storageKey)||localStorage.getItem('courtlab-v1');if(!raw){notify('Chưa có chiến thuật được lưu');return;}const saved=JSON.parse(raw);if(!saved.state?.p||saved.state.p.length!==4)throw Error();if(steps.length&&!confirm('Mở chiến thuật đã lưu sẽ thay thế pha cầu hiện tại. Tiếp tục?'))return;cancelPlay();remember();state=clone(saved.state);steps=(saved.steps||[]).filter(s=>Array.isArray(s.board?.p||s.p)).map(s=>s.board?{board:clone(s.board),...meta(s.shot,s.duration,s.trajectory,s.note)}:{board:clone(s),...meta('drive',.9)});selectedStep=Number.isInteger(saved.selectedStep)?clamp(saved.selectedStep,-1,steps.length-1):-1;rallyTitle=saved.rallyTitle||'Pha cầu đã lưu';dirty=!!saved.dirty;isInterpolated=false;flight=null;playTime=selectedStep>=0?times()[selectedStep]:0;writeMeta(saved.editor?meta(saved.editor.shot,saved.editor.duration,saved.editor.trajectory,saved.editor.note):steps[selectedStep]||meta());syncNames();setTool('move');render();updateTimeline();notify('Đã mở chiến thuật đã lưu');}catch{notify('Không thể mở dữ liệu đã lưu');}};
$('#export').onclick=()=>{const c=document.createElement('canvas');c.width=1340;c.height=610;drawScene(c.getContext('2d'),1340,610,state,true,null,showFlight?currentRoute():null);const a=document.createElement('a');a.download='CourtLab-chien-thuat.png';a.href=c.toDataURL('image/png');a.click();notify('Đã xuất ảnh chiến thuật');};
new ResizeObserver(()=>render()).observe(court);writeMeta(meta());setTool('move');render();updateTimeline();
