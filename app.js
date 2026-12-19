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
const court=$('#court'),canvas=$('#court-canvas'),ctx=canvas.getContext('2d'),markers=$$('.marker'),shuttle=$('#shuttle');
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
function notify(msg){const t=$('#toast');t.textContent=msg;t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),2600);}
function remember(){history.push(clone(state));if(history.length>60)history.shift();}
function cancelPlay(){playing=false;playToken++;updateTimeline();}
function updateState(){cancelPlay();remember();}
function setTool(next){tool=next;$$('[data-tool]').forEach(b=>{const active=b.dataset.tool===next;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',active)});court.classList.toggle('drawing',next!=='move');$('#hint').textContent={move:'Kéo thả các người chơi để sắp xếp vị trí.',arrow:'Kéo từ điểm xuất phát đến điểm đích để vẽ hướng chạy.',shot:'Kéo trên sân để vẽ đường cầu nét đứt.',erase:'Chạm vào nét vẽ cần xóa.'}[next];}
function drawScene(c,w,h,s,withPlayers=false,preview=null){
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
 s.paths.forEach(path);if(preview)path(preview);
 if(withPlayers){const r=Math.max(12,w*.028);s.p.forEach((p,i)=>{c.beginPath();c.arc(X(p[0]),Y(p[1]),r,0,Math.PI*2);c.fillStyle=colors[i];c.fill();c.strokeStyle='#efffef';c.lineWidth=Math.max(2,w*.003);c.stroke();c.fillStyle='#142220';c.font='bold '+Math.max(12,w*.019)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(ids[i],X(p[0]),Y(p[1]));});if(s.ball){c.fillStyle='#fff5c2';c.beginPath();c.arc(X(s.ball[0]),Y(s.ball[1]),r*.55,0,Math.PI*2);c.fill();}}
}
function render(){
 const r=court.getBoundingClientRect(),dpr=window.devicePixelRatio||1,w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
 if(w>0&&h>0){if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}drawScene(ctx,w,h,state,false,draft);}
 markers.forEach((m,i)=>{m.style.left=state.p[i][0]*100+'%';m.style.top=state.p[i][1]*100+'%';m.setAttribute('aria-label',ids[i]+' '+state.names[i]+', kéo thả hoặc dùng phím mũi tên');});
 shuttle.hidden=!state.ball;if(state.ball){shuttle.style.left=state.ball[0]*100+'%';shuttle.style.top=state.ball[1]*100+'%';}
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
function endDraw(e,commit){if(!draft||gesture?.id!==e.pointerId)return;if(commit&&Math.hypot(draft.a[0]-draft.b[0],draft.a[1]-draft.b[1])>.02){remember();state.paths.push(draft);}draft=null;gesture=null;render();}
canvas.addEventListener('pointerup',e=>endDraw(e,true));canvas.addEventListener('pointercancel',e=>endDraw(e,false));
$('#presets').replaceChildren(...presets.map(p=>{const b=document.createElement('button');b.className='preset';b.dataset.preset=p.id;b.type='button';const mini=document.createElement('span');mini.className='preset-preview';p.p.forEach((v,i)=>{const m=document.createElement('i');m.className='mini';m.style.cssText='left:'+v[0]*100+'%;top:'+v[1]*100+'%;background:'+colors[i];mini.append(m)});const copy=document.createElement('span'),title=document.createElement('strong'),desc=document.createElement('small');title.textContent=p.name;desc.textContent=p.desc;copy.append(title,desc);b.append(mini,copy);b.addEventListener('click',()=>{updateState();state.p=clone(p.p);state.formation=p.id;state.paths=[];if(p.id==='serve')state.ball=[.35,.70];else state.ball=null;setTool('move');render();});return b;}));
$$('[data-tool]').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
$('#ball-toggle').addEventListener('click',()=>{updateState();state.ball=state.ball?null:[.5,.5];setTool('move');render();});
$('#zones').addEventListener('click',()=>{updateState();state.zones=!state.zones;render();});
$('#undo').addEventListener('click',()=>{cancelPlay();if(history.length){state=history.pop();syncNames();render();}});
$('#clear').addEventListener('click',()=>{if(state.paths.length){updateState();state.paths=[];render();}});
$('#reset').addEventListener('click',()=>{updateState();const names=state.names;state=fresh();state.names=names;setTool('move');render();notify('Đã đặt lại sân');});
$$('[data-name]').forEach(input=>{input.addEventListener('change',()=>{updateState();state.names[Number(input.dataset.name)]=input.value.trim()||ids[Number(input.dataset.name)];syncNames();render();});});
function syncNames(){$$('[data-name]').forEach(x=>x.value=state.names[Number(x.dataset.name)]);}
function updateTimeline(){const box=$('#steps');box.replaceChildren();if(!steps.length){const p=document.createElement('span');p.className='step-empty';p.textContent='Chưa có bước nào';box.append(p);}steps.forEach((s,i)=>{const b=document.createElement('button');b.className='step'+(selectedStep===i?' current':'');b.textContent='Bước '+(i+1);b.title='Xem vị trí bước '+(i+1);b.onclick=()=>{cancelPlay();remember();selectedStep=i;state=clone(s);syncNames();render();updateTimeline();};box.append(b);});$('#play').textContent=playing?'Ⅱ':'▶';$('#play').setAttribute('aria-label',playing?'Tạm dừng':'Phát lại chuỗi');$('#play').disabled=steps.length<2;$('#clear-steps').disabled=!steps.length;$('#timeline-desc').textContent=steps.length?steps.length+' bước đã lưu':'Lưu vị trí để phát lại tình huống.';}
$('#add-step').onclick=()=>{cancelPlay();if(steps.length>=30){notify('Tối đa 30 bước cho mỗi chuỗi');return;}steps.push(clone(state));selectedStep=steps.length-1;updateTimeline();notify('Đã thêm bước '+steps.length);};
$('#clear-steps').onclick=()=>{cancelPlay();steps=[];selectedStep=-1;updateTimeline();};
$('#play').onclick=()=>{if(playing){cancelPlay();return;}if(steps.length<2)return;remember();playing=true;const token=++playToken;selectedStep=0;state=clone(steps[0]);syncNames();render();updateTimeline();let start=performance.now(),index=0;const length=900;function frame(now){if(!playing||token!==playToken)return;const t=Math.min(1,(now-start)/length),e=t*t*(3-2*t),a=steps[index],b=steps[index+1];state={...clone(b),p:a.p.map((p,i)=>p.map((v,j)=>v+(b.p[i][j]-v)*e)),ball:a.ball&&b.ball?a.ball.map((v,j)=>v+(b.ball[j]-v)*e):t<.5?a.ball:b.ball};render();if(t===1){index++;selectedStep=index;updateTimeline();if(index>=steps.length-1){playing=false;state=clone(steps[index]);syncNames();render();updateTimeline();return;}start=now;}requestAnimationFrame(frame);}requestAnimationFrame(frame);};
const storageKey='courtlab-v1';
$('#save').onclick=()=>{try{localStorage.setItem(storageKey,JSON.stringify({state,steps}));notify('Đã lưu chiến thuật trên thiết bị này');}catch{notify('Không thể lưu trên thiết bị này');}};
$('#load').onclick=()=>{try{const raw=localStorage.getItem(storageKey);if(!raw){notify('Chưa có chiến thuật được lưu');return;}const saved=JSON.parse(raw);if(!saved.state?.p||saved.state.p.length!==4)throw Error();updateState();state=saved.state;steps=saved.steps||[];selectedStep=-1;syncNames();setTool('move');render();updateTimeline();notify('Đã mở chiến thuật đã lưu');}catch{notify('Không thể mở dữ liệu đã lưu');}};
$('#export').onclick=()=>{const c=document.createElement('canvas');c.width=1340;c.height=610;drawScene(c.getContext('2d'),1340,610,state,true);const a=document.createElement('a');a.download='CourtLab-chien-thuat.png';a.href=c.toDataURL('image/png');a.click();notify('Đã xuất ảnh chiến thuật');};
new ResizeObserver(render).observe(court);setTool('move');render();updateTimeline();
