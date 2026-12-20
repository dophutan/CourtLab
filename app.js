'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const {colors,ids,presets,SHOTS,MAX_STEPS,MAX_PATHS,clone,clamp,defaultNames,defaultPhotos,defaultAvatars,validPhoto,orient,unorient,fresh,meta,normalize,routeFor,shotRoute,times:stepTimes,interpolate,reorder,closest,suggestNext}=CourtModel;
for(const id of ['#shot-type','#rig-shot','#capture-shot'])CourtShots.options($(id));
const qaPreview=new URLSearchParams(location.search).get('qa')==='1',quickKey=qaPreview?'courtlab-qa-quick-v1':'courtlab-quick-v1';
let quickPrefs={};try{quickPrefs=JSON.parse(localStorage.getItem(quickKey))||{}}catch{}
const validShots=v=>Array.isArray(v)?[...new Set(v.filter(k=>Object.hasOwn(SHOTS,k)))].slice(0,8):null;
let quickMode=quickPrefs.mode!=='pro',shotGroup='favorite',favorites=validShots(quickPrefs.favorites)||CourtShots.favorite.slice(),recent=validShots(quickPrefs.recent)||[],advancedOpen=false,quickTargetTouched=false,pickerKey='',popupLane='',ghostOn=false;
function saveQuick(){try{localStorage.setItem(quickKey,JSON.stringify({mode:quickMode?'quick':'pro',favorites,recent}));}catch{}}
function rememberShot(shot){recent=[shot,...recent.filter(k=>k!==shot)].slice(0,8);saveQuick();}
const shotTabs=[['favorite','★ Yêu thích'],['recent','Gần đây'],...CourtShots.groups];
function renderQuickPicker(locked){
 const key=JSON.stringify([shotGroup,favorites,recent,mode,editor.shot,locked,steps.length>=MAX_STEPS]);if(key===pickerKey)return;pickerKey=key;
 const tabs=$('#shot-tabs');if(!tabs.children.length)for(const [id,name] of shotTabs){const b=document.createElement('button');b.className='smallbtn';b.textContent=name;b.dataset.group=id;b.onclick=()=>{shotGroup=id;renderQuickPicker(playing||isInterpolated);};tabs.append(b);}
 for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.group===shotGroup));
 const choices=shotGroup==='favorite'?favorites:shotGroup==='recent'?recent:Object.keys(SHOTS).filter(k=>SHOTS[k].group===shotGroup),grid=$('#quick-shots');grid.replaceChildren();
 if(!choices.length){const p=document.createElement('p');p.className='quick-empty';p.textContent=shotGroup==='recent'?'Chưa có cú đánh đã lưu.':'Chọn ★ ở các nhóm kỹ thuật để ghim tối đa 8 cú.';grid.append(p);}
 for(const id of choices){
  const card=document.createElement('div');card.className='quick-shot'+(mode==='next'&&editor.shot===id?' active':'');
  const b=document.createElement('button');b.className='choose-shot';b.dataset.shot=id;b.textContent=SHOTS[id].name;b.setAttribute('aria-pressed',String(mode==='next'&&editor.shot===id));b.disabled=locked||steps.length>=MAX_STEPS;
  b.onclick=()=>{if(mode==='next')changeDraftShot(id);else startNext(id);grid.querySelector('[data-shot="'+id+'"]')?.focus({preventScroll:true});};
  const star=document.createElement('button');star.className='shot-star';star.textContent=favorites.includes(id)?'★':'☆';star.setAttribute('aria-pressed',String(favorites.includes(id)));star.setAttribute('aria-label',(favorites.includes(id)?'Bỏ ghim ':'Ghim ')+SHOTS[id].name);star.onclick=()=>{if(favorites.includes(id))favorites=favorites.filter(k=>k!==id);else if(favorites.length<8)favorites.push(id);else{notify('Tối đa 8 cú yêu thích. Bỏ ghim một cú trước.');return;}saveQuick();renderQuickPicker(locked);grid.querySelector('[aria-label="'+(favorites.includes(id)?'Bỏ ghim ':'Ghim ')+SHOTS[id].name+'"]')?.focus({preventScroll:true});};card.append(b,star);grid.append(card);
 }
}
const court=$('#court'),canvas=$('#court-canvas'),ctx=canvas.getContext('2d'),markers=$$('.marker'),shuttle=$('#shuttle');
let state=fresh(),names=defaultNames(),photos=defaultPhotos(),avatars=defaultAvatars(),orientation=matchMedia('(max-width: 600px) and (orientation: portrait)').matches?'vertical':'horizontal',steps=[],selectedStep=-1,editor=meta(),mode='edit',dirty=false,rallyTitle='Pha cầu tự do',category='Tự do',projectId=null,projectChanged=false;
let history=[],future=[],playing=false,playToken=0,playTime=0,flight=null,isInterpolated=false,loop=false,showFlight=true,tool='move',gesture=null,draft=null,timer,storageFailed=false,dragIndex=-1;
let keyboardPoint=[.5,.5],keyboardStart=null,focusMode=false;
let view3D=false,yaw=-18,elevation=40,projection=null,flightT=0,photoTarget=-1,photoEpoch=0;
let zoom=1,panX=0,panY=0,selectedPlayer=-1,quality='balanced';try{const q=localStorage.getItem('courtlab-quality');if(['eco','balanced','detail'].includes(q))quality=q;}catch{}
const popup=$('#shot-popup'),viewport=$('#court-viewport');
const displayedOrientation=()=>view3D?'horizontal':orientation;
function projectPosition(p,h=0){if(!view3D||!projection)return orient(p,displayedOrientation());const a=projection.project(Court3D.world(p,h));return [a[0]/canvas.width,a[1]/canvas.height];}
function place(el,p,h=0){const v=projectPosition(p,h);el.style.left=v[0]*100+'%';el.style.top=v[1]*100+'%';if(el.classList.contains('marker')){el.classList.toggle('name-up',v[1]>.83);el.classList.toggle('name-left',v[0]>.83);el.classList.toggle('name-right',v[0]<.17);}}
function syncOrientation(){const vertical=!view3D&&orientation==='vertical';court.classList.toggle('vertical-court',vertical);$('.court-stage').classList.toggle('vertical-stage',vertical);$('.boardpanel').classList.toggle('vertical-view',vertical);$('#orientation-controls').hidden=view3D;$('#court-horizontal').setAttribute('aria-pressed',String(orientation==='horizontal'));$('#court-vertical').setAttribute('aria-pressed',String(orientation==='vertical'));$('#court-team-a').textContent=vertical?'ĐỘI A · TRÊN':'ĐỘI A';$('#court-team-b').textContent=vertical?'ĐỘI B · DƯỚI':'ĐỘI B';}
function setOrientation(next){if(gesture||view3D||orientation===next)return;orientation=next;resetZoom();syncOrientation();render();persist();}
$('#court-horizontal').onclick=()=>setOrientation('horizontal');$('#court-vertical').onclick=()=>setOrientation('vertical');
function setView3D(on){if(gesture)return;view3D=on;resetZoom();selectedPlayer=-1;if(on&&quality!=='eco')loadCourtAssets();court.classList.toggle('perspective',on);$('#view-2d').setAttribute('aria-pressed',String(!on));$('#view-3d').setAttribute('aria-pressed',String(on));$('#camera-controls').hidden=!on;syncOrientation();render();}
$('#view-2d').onclick=()=>setView3D(false);$('#view-3d').onclick=()=>setView3D(true);
function updateCamera(){yaw=Number($('#camera-yaw').value);elevation=Number($('#camera-pitch').value);$('#yaw-value').textContent=yaw+'°';$('#pitch-value').textContent=elevation+'°';render(true);}
function setZoom(value,x=panX,y=panY){zoom=clamp(value,1,2.5);[panX,panY]=CourtTactics.panBounds(court.clientWidth,court.clientHeight,zoom,x,y);court.style.transform=zoom===1?'':`translate(${panX}px,${panY}px) scale(${zoom})`;$('#court-zoom').value=Math.round(zoom*100)+'%';$('#zoom-out').disabled=zoom<=1;$('#zoom-in').disabled=zoom>=2.5;}
function resetZoom(){setZoom(1,0,0);}
$('#zoom-out').onclick=()=>setZoom(zoom-.25);$('#zoom-in').onclick=()=>setZoom(zoom+.25);$('#zoom-reset').onclick=resetZoom;
$('#quality').value=quality;$('#quality').onchange=()=>{quality=$('#quality').value;try{if(!qaPreview)localStorage.setItem('courtlab-quality',quality);}catch{}if(view3D&&quality!=='eco')loadCourtAssets();render(true);};
$('#ghost-toggle').onclick=()=>{ghostOn=!ghostOn;$('#ghost-toggle').setAttribute('aria-pressed',String(ghostOn));render();};
function renderGhost(){const layer=$('#ghost-layer'),a=anchor();layer.replaceChildren();if(!ghostOn||!a)return;for(let i=0;i<4;i++){if(Math.hypot(a.p[i][0]-state.p[i][0],a.p[i][1]-state.p[i][1])<.008)continue;const g=document.createElement('span');g.className='ghost-dot';g.style.setProperty('--ghost',colors[i]);g.textContent=ids[i];place(g,a.p[i]);layer.append(g);}}
// Load original binary models on demand. Existing procedural mesh stays usable
// while assets download or if a device cannot load them.
let courtAssetTask=null;
function loadCourtAssets(){
 if(courtAssetTask)return courtAssetTask;
 courtAssetTask=Promise.all([ClayAsset.load('male'),ClayAsset.load('female')]).then(()=>{if(view3D)render(true);return true;});return courtAssetTask;
}
function loadStudioAsset(){
 const i=Number($('#rig-player').value)||0,style=avatars[i];if(ClayAsset.state(style,true)==='ready')return;
 ClayAsset.load(style,true).then(()=>{if(rigDialog.open)drawRigPreview();});
}
// Close-up viewer demonstrates the original high-detail model and the same rig used on the board.
const rigDialog=$('#rig-dialog'),rigCanvas=$('#rig-canvas'),rigCtx=rigCanvas.getContext('2d');
let rigFrame=0,rigPlaying=false,rigStart=0,rigValue=0,rigReady=true;
function drawRigPreview(){
 const r=rigCanvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
 if(r.width<1||r.height<1)return;
 const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);if(rigCanvas.width!==w||rigCanvas.height!==h){rigCanvas.width=w;rigCanvas.height=h;}
 const i=Number($('#rig-player').value)||0,shot=$('#rig-shot').value,c=ClayRig.contactPhase(shot);
 const p=rigReady?ClayRig.motion(i):ClayRig.motion(i,[.3,.5],[.3,.5],rigValue,shot,String(i),1,null,'',$('#rig-stroke').value);
 const hasMesh=ClayMesh.preview(rigCtx,w,h,colors[i],i,avatars[i],p,Number($('#rig-angle').value),Number($('#rig-zoom').value));
 $('#rig-stage').textContent=rigReady?'Tư thế sẵn sàng':rigValue<c*.55?'Chuẩn bị':rigValue<c-.035?'Lấy đà':rigValue<=c+.055?'Tiếp xúc cầu':rigValue<c+.22?'Theo đà':'Thu vợt & hồi vị';
 $('#rig-fallback').hidden=hasMesh;const assetState=ClayAsset.state(avatars[i],true),asset=rigCanvas.dataset.asset;const status=asset==='studio'?(p.capture?'GLB · Clip video':'Model GLB · Studio'):assetState==='loading'?'Đang tải model Studio…':assetState==='unavailable'?'Model tương thích':asset==='court'?'Model GLB · Court':'Đang chuẩn bị model…';if($('#rig-model-status').textContent!==status)$('#rig-model-status').textContent=status;$('#rig-zoom-value').textContent=Number($('#rig-zoom').value).toFixed(1)+'×';$('#rig-scrub').value=rigValue;$('#rig-time').textContent=Math.round(rigValue*100)+'%';
}
function stopRig(){rigPlaying=false;cancelAnimationFrame(rigFrame);$('#rig-play').textContent='▶ Phát động tác';$('#rig-play').setAttribute('aria-pressed','false');}
function playRig(){
 if(rigPlaying){stopRig();return;}rigReady=false;rigPlaying=true;$('#rig-play').textContent='Ⅱ Tạm dừng';$('#rig-play').setAttribute('aria-pressed','true');if(rigValue>=.99)rigValue=0;
 rigStart=performance.now()-rigValue*2600;
 const tick=now=>{if(!rigPlaying||!rigDialog.open)return;rigValue=Math.min(1,(now-rigStart)/2600);drawRigPreview();if(rigValue<1)rigFrame=requestAnimationFrame(tick);else stopRig();};rigFrame=requestAnimationFrame(tick);
}
function openRigPreview(shot=null,player='0',stroke='forehand'){stopRig();rigReady=!shot;rigValue=0;$('#rig-player').replaceChildren(...names.map((name,i)=>new Option(ids[i]+' · '+name,i)));$('#rig-player').value=player||'0';if(shot)$('#rig-shot').value=shot;$('#rig-stroke').value=stroke;rigDialog.showModal();loadStudioAsset();requestAnimationFrame(drawRigPreview);if(shot)playRig();}
$('#rig-open').onclick=()=>openRigPreview();$('#quick-preview').onclick=()=>openRigPreview(editor.shot,editor.striker,editor.stroke);
$('#rig-close').onclick=()=>rigDialog.close();rigDialog.addEventListener('close',stopRig);
$('#rig-player').onchange=()=>{stopRig();rigReady=true;rigValue=0;loadStudioAsset();drawRigPreview();};
$('#rig-stroke').onchange=$('#rig-shot').onchange=()=>{stopRig();rigReady=false;rigValue=0;drawRigPreview();};
$('#rig-angle').oninput=drawRigPreview;$('#rig-zoom').oninput=drawRigPreview;$('#rig-scrub').oninput=()=>{stopRig();rigReady=false;rigValue=Number($('#rig-scrub').value);drawRigPreview();};$('#rig-play').onclick=playRig;
new ResizeObserver(()=>{if(rigDialog.open)drawRigPreview();}).observe(rigCanvas);
$('#camera-yaw').oninput=updateCamera;$('#camera-pitch').oninput=updateCamera;$('#camera-reset').onclick=()=>{$('#camera-yaw').value=-18;$('#camera-pitch').value=40;updateCamera();};
const times=()=>stepTimes(steps),totalTime=()=>times().at(-1)||0;
function notify(msg){if(popup.open)$('#popup-feedback').textContent=msg;const t=$('#toast');t.textContent=msg;t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),3000);}
function snapshot(){
 const interpolating=playing||isInterpolated;
 return {version:3,state:clone(interpolating&&steps[selectedStep]?steps[selectedStep].board:state),names:clone(names),photos:clone(photos),avatars:clone(avatars),orientation,steps:clone(steps),selectedStep,editor:clone(editor),mode,dirty,rallyTitle,category,projectId,projectChanged};
}
function draftStatus(txt){if($('#draft-status').textContent!==txt)$('#draft-status').textContent=txt;}
function persist(){
 if(playing)return true;
 try{CourtStorage.saveDraft(snapshot());storageFailed=false;draftStatus(dirty?'Đã giữ bản nháp · chưa chốt bước':projectChanged?'Bản nháp tự lưu':projectId?'Đã lưu chiến thuật':'Bản nháp tự lưu');return true;}
 catch{storageFailed=true;draftStatus('Không tự lưu được · hãy xuất JSON');return false;}
}
function remember(){history.push(snapshot());if(history.length>60)history.shift();future=[];}
function prepareEdit(){
 if(playing)return false;
 if(isInterpolated){notify('Chọn một bước trên timeline để chỉnh sửa.');return false;}
 remember();return true;
}
function markDirty(){dirty=true;projectChanged=true;flight=null;isInterpolated=false;updateEditor();}
function finishEdit(){markDirty();updateStatus();persist();}
function cancelPlay(){playing=false;playToken++;updateTransport();updateEditor();}
function setTool(next){
 if(next!=='move')selectedPlayer=-1;
 tool=next;keyboardStart=null;draft=null;$('#keyboard-cursor').hidden=true;
 $$('[data-tool]').forEach(b=>{const active=b.dataset.tool===next;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));});
 court.classList.toggle('drawing',next!=='move');
 $('#hint').textContent={move:quickMode&&mode==='next'?'Chạm sân để đặt điểm rơi, hoặc kéo người chơi và quả cầu.':'Kéo thả hoặc dùng phím mũi tên để di chuyển.',arrow:'Kéo để vẽ hướng chạy hoặc chọn 2 điểm bằng Space.',shot:'Kéo để vẽ đường cầu hoặc chọn 2 điểm bằng Space.',erase:'Chạm nét vẽ cần xóa, hoặc dùng Space tại vị trí chọn.'}[next];
}
function anchor(){return mode==='next'?steps[selectedStep]?.board:selectedStep>0?steps[selectedStep-1]?.board:null;}
function currentRoute(){if(flight&&(playing||isInterpolated))return flight;const a=anchor();return a?shotRoute(a,state,editor):null;}
function visualScene(){
 const route=currentRoute();
 if(!view3D)return {scene:state,route,bh:0};
 const visual=route&&editor.contact==='player'&&editor.striker!==''?ClayRig.visualRoute(route,editor.shot,Number(editor.striker),editor.duration,editor.stroke):route;
 const flying=isInterpolated&&flight&&visual;
 return {scene:flying?{...state,ball:CourtModel.routePoint(visual,flightT)}:state,route:visual,bh:flying?Court3D.height(editor.shot,flightT,visual.startHeight):0};
}
function alignTarget(){if(editor.target==='player'&&editor.receiver!=='')state.ball=clone(state.p[Number(editor.receiver)]);}
function playerPoses(){
 const step=steps[selectedStep],prev=steps[selectedStep-1];
 if(!isInterpolated||!step||!prev)return avatars.map((_,i)=>ClayRig.motion(i));
 const u=clamp((playTime-times()[selectedStep-1])/step.duration),r=flight||shotRoute(prev.board,step.board,step);
 return avatars.map((_,i)=>ClayRig.motion(i,prev.board.p[i],step.board.p[i],u,step.shot,step.striker,step.duration,r,step.receiver,step.stroke));
}
function render(fast=false){
 const dpr=view3D?CourtTactics.quality(quality,window.devicePixelRatio||1).dpr:Math.min(2,window.devicePixelRatio||1),w=Math.round(court.clientWidth*dpr),h=Math.round(court.clientHeight*dpr),visual=visualScene();
 if(w>0&&h>0){if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}if(view3D){projection=Court3D.draw(ctx,w,h,visual.scene,colors,ids,{yaw,elevation,route:showFlight?visual.route:null,shot:editor.shot,preview:draft,ballHeight:visual.bh,avatars,poses:playerPoses(),useMesh:quality!=='eco'});}else{projection=null;drawCourt2D(ctx,w,h,state,orientation,draft,showFlight?currentRoute():null);}}
 markers.forEach((m,i)=>{place(m,state.p[i]);m.classList.toggle('touch-selected',selectedPlayer===i);if(!fast){m.setAttribute('aria-label',ids[i]+' '+names[i]+', kéo thả hoặc dùng phím mũi tên');m.title=ids[i]+' · '+names[i];m.querySelector('.marker-name').textContent=names[i];setPortrait(m.querySelector('.marker-photo'),photos[i]);}});
 shuttle.hidden=!visual.scene.ball;if(visual.scene.ball)place(shuttle,visual.scene.ball,visual.bh);if(!$('#keyboard-cursor').hidden)place($('#keyboard-cursor'),keyboardPoint);
 renderGhost();if(fast)return;
 $('#ball-toggle').setAttribute('aria-pressed',String(!!state.ball));$('#mobile-ball').setAttribute('aria-pressed',String(!!state.ball));$('#coverage-key').hidden=!state.zones;$('#zones').setAttribute('aria-pressed',String(state.zones));
 $$('.preset').forEach(b=>{const active=b.dataset.preset===state.formation;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
 $('#formation-label').textContent=state.formation==='free'?'Đội hình tự do':presets.find(p=>p.id===state.formation)?.name||'Tùy chỉnh';
 $('#undo').disabled=playing||!history.length;$('#redo').disabled=playing||!future.length;$('#focus-undo').disabled=$('#undo').disabled;$('#focus-redo').disabled=$('#redo').disabled;$('#mobile-undo').disabled=$('#undo').disabled;$('#mobile-redo').disabled=$('#redo').disabled;$('#mobile-ball').disabled=playing||isInterpolated;$('#mobile-reset').disabled=playing||isInterpolated;$('#focus-ball').disabled=playing||isInterpolated;$('#clear').disabled=playing||isInterpolated||!state.paths.length;
}
function rawPoint(e){const r=court.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;return view3D&&projection?projection.ground(x*canvas.width,y*canvas.height):unorient([x,y],displayedOrientation());}
function point(e){return (rawPoint(e)||[.5,.5]).map(v=>clamp(v));}
function markerBounds(p,el){if(view3D)return p.map(v=>clamp(v,.015,.985));const mx=Math.min(.49,el.offsetWidth/2/court.clientWidth),my=Math.min(.49,el.offsetHeight/2/court.clientHeight);const v=orient(p,orientation);return unorient([clamp(v[0],mx,1-mx),clamp(v[1],my,1-my)],orientation);}
function autoReceiver(){if(editor.striker===''||!state.ball)return;const i=Number(editor.striker),candidates=i<2?[2,3]:[0,1];editor.receiver=String(candidates.reduce((best,k)=>Math.hypot(state.ball[0]-state.p[k][0],state.ball[1]-state.p[k][1])<Math.hypot(state.ball[0]-state.p[best][0],state.ball[1]-state.p[best][1])?k:best));$('#receiver').value=editor.receiver;}
function setPos(i,p,el){
 if(i===4){editor.target='ball';$('#target').value='ball';state.ball=markerBounds(p,el);if(quickMode&&mode==='next'){quickTargetTouched=true;popupLane='';autoReceiver();}}
 else{state.p[i]=markerBounds(p,el);state.formation='free';alignTarget();}
 render();
}
function installDrag(el,i){
 el.addEventListener('pointerdown',e=>{if(tool!=='move'||e.button!==0||gesture||!prepareEdit())return;e.preventDefault();el.focus({preventScroll:true});const p=point(e),pos=i===4?state.ball:state.p[i];if(!pos)return;gesture={id:e.pointerId,el,dx:p[0]-pos[0],dy:p[1]-pos[1],x:e.clientX,y:e.clientY,index:i,touch:e.pointerType==='touch',changed:false};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(gesture?.el!==el||gesture.id!==e.pointerId)return;if(!gesture.changed&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<5)return;const p=point(e);gesture.changed=true;selectedPlayer=-1;setPos(i,[p[0]-gesture.dx,p[1]-gesture.dy],el);if(gesture.touch){const v=i===4?state.ball:state.p[i],tip=$('#touch-coordinate');tip.hidden=false;tip.textContent=(i===4?'Cầu':ids[i])+' · '+(v[0]*13.4).toFixed(1)+'m / '+(v[1]*6.1).toFixed(1)+'m';place(tip,v);}});
 function end(e){if(gesture?.el!==el||e.pointerId!==gesture.id)return;const changed=gesture.changed,touch=gesture.touch;gesture=null;$('#touch-coordinate').hidden=true;if(changed)finishEdit();else{history.pop();if(touch&&i<4){selectedPlayer=selectedPlayer===i?-1:i;notify(selectedPlayer<0?'Đã bỏ chọn':'Chạm điểm trên sân để chuyển '+ids[i]);}render();}}
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end);
 el.addEventListener('keydown',e=>{const d={ArrowLeft:[-.015,0],ArrowRight:[.015,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]}[e.key];if(!d)return;e.preventDefault();if(tool!=='move'||!prepareEdit())return;const p=i===4?state.ball:state.p[i];if(p){const scale=e.shiftKey?3:1;const screen=orient(p,displayedOrientation());setPos(i,unorient(screen.map((v,k)=>v+d[k]*scale),displayedOrientation()),el);finishEdit();}});
}
markers.forEach(installDrag);installDrag(shuttle,4);
let touchPoints=new Map(),viewGesture=null,suppressCanvasClick=false,suppressTimer=0;
function suppressClick(){suppressCanvasClick=true;clearTimeout(suppressTimer);suppressTimer=setTimeout(()=>suppressCanvasClick=false,350);}
function abortBoardGesture(){if(!gesture)return;const g=gesture;gesture=null;if(g.el!==canvas&&history.length){const before=history.pop();state=clone(before.state);editor=meta(before.editor);writeEditor();}draft=null;$('#touch-coordinate').hidden=true;render();}
function pinchData(){const a=[...touchPoints.values()];return a.length>=2?{distance:Math.max(8,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)),x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2}:null;}
viewport.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||playing||isInterpolated)return;touchPoints.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(touchPoints.size===2){e.stopImmediatePropagation();abortBoardGesture();const p=pinchData();viewGesture={kind:'pinch',...p,zoom,panX,panY};for(const id of touchPoints.keys())try{viewport.setPointerCapture(id);}catch{}suppressClick();}
 else if(touchPoints.size===1&&tool==='move'&&e.target===canvas)viewGesture={kind:'blank',id:e.pointerId,x:e.clientX,y:e.clientY,lastY:e.clientY,panX,panY,yaw,elevation};
},true);
viewport.addEventListener('pointermove',e=>{if(!touchPoints.has(e.pointerId))return;touchPoints.set(e.pointerId,{x:e.clientX,y:e.clientY});if(!viewGesture)return;const g=viewGesture;
 if(g.kind==='pinch'){const p=pinchData();if(!p)return;e.preventDefault();e.stopImmediatePropagation();setZoom(g.zoom*p.distance/g.distance,g.panX+p.x-g.x,g.panY+p.y-g.y);suppressClick();}
 else if(g.id===e.pointerId&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>7){g.moved=true;e.preventDefault();e.stopImmediatePropagation();try{viewport.setPointerCapture(e.pointerId);}catch{}suppressClick();
 if(zoom>1)setZoom(zoom,g.panX+e.clientX-g.x,g.panY+e.clientY-g.y);else if(view3D){yaw=((g.yaw+(e.clientX-g.x)*.65+540)%360)-180;elevation=clamp(g.elevation-(e.clientY-g.y)*.18,25,75);$('#camera-yaw').value=Math.round(yaw);$('#camera-pitch').value=Math.round(elevation);updateCamera();}else{const scroller=focusMode?$('.focused-board'):document.scrollingElement;scroller.scrollTop+=g.lastY-e.clientY;g.lastY=e.clientY;}}
},true);
function endTouchView(e){if(!touchPoints.has(e.pointerId))return;const g=viewGesture;touchPoints.delete(e.pointerId);if(g?.kind==='pinch'||g?.moved){e.stopImmediatePropagation();suppressClick();}if(!touchPoints.size)viewGesture=null;}
viewport.addEventListener('pointerup',endTouchView,true);viewport.addEventListener('pointercancel',endTouchView,true);
function segmentDistance(p,a,b){const r=court.getBoundingClientRect(),a0=projectPosition(a),b0=projectPosition(b),p0=projectPosition(p),ax=a0[0]*r.width,ay=a0[1]*r.height,bx=b0[0]*r.width,by=b0[1]*r.height,px=p0[0]*r.width,py=p0[1]*r.height,dx=bx-ax,dy=by-ay,t=clamp(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1));return Math.hypot(px-(ax+t*dx),py-(ay+t*dy));}
function eraseAt(p){const matches=state.paths.map((v,i)=>({i,d:segmentDistance(p,v.a,v.b)})).filter(v=>v.d<22).sort((a,b)=>a.d-b.d);if(matches.length&&prepareEdit()){state.paths.splice(matches[0].i,1);finishEdit();}}
function appendPath(a,b){if(state.paths.length>=MAX_PATHS){notify('Tối đa '+MAX_PATHS+' nét vẽ mỗi bước.');return;}if(Math.hypot(a[0]-b[0],a[1]-b[1])>.02&&prepareEdit()){state.paths.push({type:tool,a:clone(a),b:clone(b)});finishEdit();}}
canvas.addEventListener('click',e=>{if(suppressCanvasClick||tool!=='move'||playing||isInterpolated||selectedPlayer<0&&(!quickMode||mode!=='next'))return;const p=rawPoint(e);if(!p||p.some(v=>v<0||v>1)||!prepareEdit())return;const i=selectedPlayer;selectedPlayer=-1;setPos(i<0?4:i,p,i<0?shuttle:markers[i]);if(i<0)popupLane='';finishEdit();canvas.focus({preventScroll:true});});
canvas.addEventListener('pointerdown',e=>{if(tool==='move'||playing||isInterpolated||gesture||e.button!==0)return;e.preventDefault();const raw=rawPoint(e);if(!raw||raw.some(v=>v<0||v>1))return;const p=raw.map(v=>clamp(v));if(tool==='erase'){eraseAt(p);return;}draft={type:tool,a:p,b:p};gesture={id:e.pointerId,el:canvas};canvas.setPointerCapture(e.pointerId);render();});
canvas.addEventListener('pointermove',e=>{if(draft&&gesture?.el===canvas&&gesture.id===e.pointerId){draft.b=point(e);render(true);}});
function endDraw(e,commit){if(!draft||gesture?.el!==canvas||gesture.id!==e.pointerId)return;const line=draft;draft=null;gesture=null;if(commit)appendPath(line.a,point(e));render();}
canvas.addEventListener('pointerup',e=>endDraw(e,true));canvas.addEventListener('pointercancel',e=>endDraw(e,false));
canvas.addEventListener('focus',()=>{if(tool!=='move')showCursor();});
canvas.addEventListener('blur',()=>{$('#keyboard-cursor').hidden=true;keyboardStart=null;draft=null;render();});
function showCursor(){const k=$('#keyboard-cursor');k.hidden=false;place(k,keyboardPoint);}
canvas.addEventListener('keydown',e=>{
 if(playing||isInterpolated||tool==='move')return;
 const d={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,-.04],ArrowDown:[0,.04]}[e.key];
 if(d){e.preventDefault();keyboardPoint=unorient(orient(keyboardPoint,displayedOrientation()).map((v,i)=>clamp(v+d[i])),displayedOrientation());showCursor();if(keyboardStart){draft={type:tool,a:keyboardStart,b:keyboardPoint};render();}}
 else if(e.key==='Escape'){keyboardStart=null;draft=null;render();}
 else if(e.key===' '||e.key==='Enter'){e.preventDefault();if(tool==='erase'){eraseAt(keyboardPoint);return;}if(!keyboardStart){keyboardStart=clone(keyboardPoint);notify('Đã chọn điểm đầu, di chuyển và nhấn Space.');}else{const start=keyboardStart;keyboardStart=null;draft=null;appendPath(start,keyboardPoint);render();}}
});
function createPreset(p){
 const b=document.createElement('button');b.className='preset';b.dataset.preset=p.id;const mini=document.createElement('span');mini.className='preset-preview';p.p.forEach((v,i)=>{const m=document.createElement('i');m.className='mini';m.style.cssText='left:'+v[0]*100+'%;top:'+v[1]*100+'%;background:'+colors[i];mini.append(m)});
 const copy=document.createElement('span'),title=document.createElement('strong'),desc=document.createElement('small');title.textContent=p.name;desc.textContent=p.desc;copy.append(title,desc);b.append(mini,copy);
 b.onclick=()=>{if(!prepareEdit())return;state.p=clone(p.p);state.formation=p.id;state.paths=[];state.ball=p.id==='serve'?[.35,.70]:state.ball;alignTarget();setTool('move');finishEdit();};return b;
}
$('#presets').replaceChildren(...presets.map(createPreset));
$$('[data-tool]').forEach(b=>b.onclick=()=>{if(!playing)setTool(b.dataset.tool)});
$('#ball-toggle').onclick=()=>{if(!prepareEdit())return;state.ball=state.ball?null:[.5,.5];editor.target='ball';writeEditor();setTool('move');finishEdit();};
$('#zones').onclick=()=>{if(!prepareEdit())return;state.zones=!state.zones;finishEdit();};
$('#clear').onclick=()=>{if(state.paths.length&&prepareEdit()){state.paths=[];finishEdit();}};
$('#reset').onclick=()=>{if(!prepareEdit())return;state=fresh();editor.target='ball';writeEditor();finishEdit();notify('Đã đặt lại sân');};
function setPortrait(img,src){
 if(!src){if(img.hasAttribute('src'))img.removeAttribute('src');img.hidden=true;img.parentElement.classList.remove('has-photo');return;}
 if(img.getAttribute('src')!==src){img.onload=()=>{img.hidden=false;img.parentElement.classList.add('has-photo');};img.onerror=()=>{img.hidden=true;img.parentElement.classList.remove('has-photo');};img.src=src;}
}
function syncPhotos(){
 $$('.playerrow').forEach((row,i)=>{setPortrait(row.querySelector('.player-dot img'),photos[i]);row.querySelector('[data-photo]').textContent=photos[i]?'Đổi ảnh':'Tải ảnh';row.querySelector('[data-remove-photo]').hidden=!photos[i];});
}
function loadImage(url){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Ảnh không đọc được'));img.src=url;});}
async function compressPhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Chọn ảnh JPG, PNG hoặc WebP');
 if(file.size>8*1024*1024)throw Error('Ảnh lớn hơn 8 MB');
 const url=URL.createObjectURL(file);
 try{const image=await loadImage(url);if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw Error('Ảnh có kích thước quá lớn');
 const s=Math.min(image.naturalWidth,image.naturalHeight),c=document.createElement('canvas');c.width=c.height=160;const ctx=c.getContext('2d');ctx.fillStyle='#eef3ed';ctx.fillRect(0,0,160,160);ctx.drawImage(image,(image.naturalWidth-s)/2,(image.naturalHeight-s)/2,s,s,0,0,160,160);const result=c.toDataURL('image/jpeg',.8);if(!validPhoto(result))throw Error('Ảnh không hợp lệ');return result;
 }finally{URL.revokeObjectURL(url);}
}
$$('[data-photo]').forEach(b=>b.onclick=()=>{if(playing||isInterpolated)return;photoEpoch++;photoTarget=Number(b.dataset.photo);$('#player-photo-file').click();});
$('#player-photo-file').onchange=async e=>{const file=e.target.files?.[0],i=photoTarget,epoch=++photoEpoch;e.target.value='';if(!file||i<0||i>3)return;try{const image=await compressPhoto(file);if(epoch!==photoEpoch||playing||isInterpolated)return;remember();photos[i]=image;projectChanged=true;syncPhotos();render();persist();notify('Đã thêm ảnh '+ids[i]);}catch(err){if(epoch===photoEpoch)notify(err.message||'Không thể tải ảnh');}};
$$('[data-remove-photo]').forEach(b=>b.onclick=()=>{if(playing||isInterpolated)return;const i=Number(b.dataset.removePhoto);if(!photos[i])return;photoEpoch++;remember();photos[i]=null;projectChanged=true;syncPhotos();render();persist();notify('Đã xóa ảnh '+ids[i]);});
function syncNames(){
 $$('[data-name]').forEach(x=>x.value=names[Number(x.dataset.name)]);$$('[data-avatar]').forEach(x=>x.value=avatars[Number(x.dataset.avatar)]);syncPhotos();
 for(const id of ['#striker','#receiver']){const el=$(id),v=id==='#striker'?editor.striker:editor.receiver;el.replaceChildren(new Option('Không chỉ định',''),...names.map((n,i)=>new Option(ids[i]+' · '+n,String(i))));el.value=v;}
}
$$('[data-avatar]').forEach(el=>el.onchange=()=>{if(playing||isInterpolated)return;const i=Number(el.dataset.avatar);if(!['male','female'].includes(el.value)||avatars[i]===el.value)return;remember();avatars[i]=el.value;projectChanged=true;render();persist();notify('Đã đổi nhân vật 3D '+ids[i]);});
$$('[data-name]').forEach(input=>{
 input.addEventListener('input',()=>{if(playing||isInterpolated)return;remember();names[Number(input.dataset.name)]=input.value.trim().slice(0,24)||ids[Number(input.dataset.name)];projectChanged=true;render();persist();});
 input.addEventListener('change',()=>{syncNames();render();persist();});
});
function formatTime(t){const ds=Math.round(Math.max(0,t)*10);return Math.floor(ds/600)+':'+String(Math.floor(ds/10)%60).padStart(2,'0')+'.'+ds%10;}
function writeEditor(){
 for(const [id,prop] of Object.entries({'shot-type':'shot',duration:'duration',trajectory:'trajectory','step-note':'note',striker:'striker',receiver:'receiver',contact:'contact',target:'target',stroke:'stroke'}))$('#'+id).value=editor[prop];
}
function writeTitle(){ $('#project-title').value=rallyTitle; const select=$('#project-category');if(![...select.options].some(o=>o.value===category))select.add(new Option(category,category));select.value=category;}
function updateTransport(){
 const total=totalTime(),seek=$('#seek');$('#play').textContent=playing?'Ⅱ':'▶';$('#play').setAttribute('aria-label',playing?'Tạm dừng':isInterpolated?'Tiếp tục':'Phát lại pha cầu');
 $('#play').disabled=steps.length<2;$('#mobile-play').disabled=$('#play').disabled;$('#mobile-play').textContent=$('#play').textContent;$('#mobile-play').setAttribute('aria-label',$('#play').getAttribute('aria-label'));$('#prev-step').disabled=!steps.length||playTime<=.0001;$('#next-step').disabled=!steps.length||playTime>=total-.0001;
 seek.disabled=steps.length<2;seek.max=total||1;seek.value=Math.min(playTime,total);$('#elapsed').textContent=formatTime(playTime);$('#total').textContent=formatTime(total);$('#loop').setAttribute('aria-pressed',String(loop));court.classList.toggle('playing',playing);
}
function updateEditor(){
 const first=selectedStep<0||selectedStep===0&&mode==='edit', locked=playing||isInterpolated, next=mode==='next';
 $('#editor-title').textContent=selectedStep<0?'Vị trí xuất phát':next?'Cú đánh mới · sau bước '+(selectedStep+1):'Chỉnh bước '+(selectedStep+1)+(selectedStep===0?' · Xuất phát':' · '+SHOTS[editor.shot].name);
 $('#shot-fields').hidden=first||quickMode&&!next&&!advancedOpen;$('#direction-tools').hidden=first||quickMode&&!next&&!advancedOpen;
 $('#quick-picker').hidden=!steps.length;$('#quick-title').textContent=next?'Chọn kỹ thuật cú mới':'Cú đánh tiếp theo';
 $('#mode-quick').setAttribute('aria-pressed',String(quickMode));$('#mode-pro').setAttribute('aria-pressed',String(!quickMode));
 $('#advanced-toggle').hidden=first||!quickMode;$('#advanced-toggle').setAttribute('aria-expanded',String(advancedOpen));$('#advanced-toggle').textContent=advancedOpen?'Thu gọn tùy chỉnh ▴':'Tùy chỉnh nâng cao ▾';
 $('#advanced-fields').hidden=first||quickMode&&!advancedOpen;$('#initial-note').hidden=selectedStep<0||!first&&!(!quickMode||advancedOpen);$('#quick-preview').hidden=first;$('#quick-preview').disabled=locked;
 if(popup.open)refreshPopup();
 $('#mobile-shot').textContent=next?'✓ Lưu cú & tiếp':'+ Thêm cú đánh';$('#mobile-shot').title=!steps.length?'Lưu vị trí hiện tại và bắt đầu pha cầu':next?'Lưu cú đang chỉnh và thêm cú tiếp theo':'Thêm cú đánh sau bước đã chọn';$('#mobile-shot').disabled=locked||steps.length>=MAX_STEPS;$('#mobile-draft-label').textContent=next?SHOTS[editor.shot].name:steps.length?Math.max(0,steps.length-1)+' cú đánh':'Chưa có bước';$('#mobile-picker').hidden=!next||!quickMode;$('#reopen-popup').hidden=!next||!quickMode;$('#smart-target').hidden=!next;$('#story-open').disabled=locked||next||!steps.length;$('#step-menu').disabled=locked||next||selectedStep<0;
 $('#update-step').hidden=first&&selectedStep<0||next;
 $('#add-step').textContent=!steps.length?'+ Vị trí xuất phát':next?'✓ Lưu cú & tiếp':'+ Cú tiếp theo';
 $('#add-step').disabled=locked||steps.length>=MAX_STEPS;
 $('#update-step').disabled=locked||selectedStep<0||next;$('#delete-step').disabled=locked||selectedStep<0||next;$('#cancel-next').hidden=!next;$('#cancel-next').disabled=locked;
 $('#clear-steps').disabled=locked||!steps.length;$('#duplicate-step').disabled=locked||next||selectedStep<0||steps.length>=MAX_STEPS;
 $('#move-left').disabled=locked||next||selectedStep<=1;$('#move-right').disabled=locked||next||selectedStep<=0||selectedStep>=steps.length-1;
 $('#step-limit').textContent=steps.length+' / '+MAX_STEPS+' bước'+(steps.length>=MAX_STEPS?' · Đã đạt giới hạn':' · Kéo thả các cú đánh để đổi thứ tự');
 const hint=playing?'Đang phát mô phỏng.':isInterpolated?'Chọn một bước để chỉnh sửa.':next?(quickMode?'Chạm sân hoặc kéo quả cầu để chọn điểm rơi. Enter / Ctrl+Enter để lưu.':'Kéo vị trí đến cuối cú đánh, chọn thông số rồi lưu cú.'):dirty?'Bản nháp đã giữ; cập nhật bước để chốt.':first?'Sắp xếp vị trí và quả cầu trước khi bắt đầu.':'Kéo vị trí để sửa cú đánh hoặc tạo cú tiếp theo.';
 $('#editor-hint').textContent=hint;
 for(const s of ['#shot-type','#stroke','#duration','#trajectory','#step-note','#striker','#receiver','#contact','#target','#ball-toggle','#zones','#reset','#project-title','#project-category'])$(s).disabled=locked;
 $$('[data-lane], [data-tool], [data-name], [data-photo], [data-remove-photo], [data-avatar], .preset, .marker, #shuttle').forEach(b=>b.disabled=locked);
 render();
}
$('#mode-quick').onclick=()=>{quickMode=true;advancedOpen=false;saveQuick();updateEditor();};$('#mode-pro').onclick=()=>{quickMode=false;saveQuick();updateEditor();};$('#advanced-toggle').onclick=()=>{advancedOpen=!advancedOpen;updateEditor();};
function updateStatus(){
 const panel=$('#rally-status');panel.hidden=selectedStep<0||!steps.length;if(panel.hidden)return;
 const m=mode==='next'||dirty?editor:steps[selectedStep],i=selectedStep;
 $('#rally-current-shot').textContent=mode==='next'?'Cú mới · '+SHOTS[m.shot].name:i===0?'Vị trí xuất phát':SHOTS[m.shot].name+(m.striker!==''?' · '+ids[Number(m.striker)]+(m.receiver!==''?' → '+ids[Number(m.receiver)]:''):'');
 $('#rally-current-note').textContent=m.note||'Chưa có ghi chú.';
 $('#rally-current-count').textContent=mode==='next'?'Mới':(i+1)+' / '+steps.length;
}
function updateTimeline({focus=false}={}){
 const box=$('#steps'),active=document.activeElement?.classList.contains('step');
 box.replaceChildren();
 if(!steps.length){const p=document.createElement('span');p.className='step-empty';p.textContent='Chưa có bước. Tạo vị trí xuất phát.';box.append(p);}
 steps.forEach((s,i)=>{
  const b=document.createElement('button');b.className='step'+(selectedStep===i?' current':'')+(i<selectedStep?' completed':'');b.dataset.step=i;b.title=i?'Chọn hoặc kéo để đổi thứ tự':'Vị trí xuất phát cố định';
  b.setAttribute('aria-pressed',String(selectedStep===i));b.draggable=i>0&&!playing&&!isInterpolated;
  const n=document.createElement('span'),k=document.createElement('strong');n.textContent=i?(s.striker!==''?ids[Number(s.striker)]+' · ':'')+Number(s.duration.toFixed(2))+'s':'Xuất phát';if(i&&s.striker!=='')b.style.setProperty('--step-player',colors[Number(s.striker)]);k.textContent=i===0?'Bắt đầu':SHOTS[s.shot].name;b.append(n,k);
  b.onclick=()=>{if(b.dataset.held==='1'){b.dataset.held='';return;}if(resolveDraft())selectStep(i,true);};
  let hold=null,start=null;const clearHold=()=>{clearTimeout(hold);hold=null;};b.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||playing||isInterpolated||mode==='next')return;start=[e.clientX,e.clientY];hold=setTimeout(()=>{b.dataset.held='1';openStepMenu(i);},550);});b.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>9)clearHold();});for(const evt of ['pointerup','pointercancel','pointerleave','lostpointercapture'])b.addEventListener(evt,clearHold);b.oncontextmenu=e=>{e.preventDefault();if(!playing&&!isInterpolated&&mode!=='next')openStepMenu(i);};
  b.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?steps.length-1:clamp(i+(e.key==='ArrowLeft'?-1:1),0,steps.length-1);if(resolveDraft())selectStep(next,true);}};
  b.ondragstart=e=>{if(!b.draggable||dirty||mode==='next'){e.preventDefault();notify('Chốt hoặc hủy cú đang chỉnh trước khi sắp xếp.');return;}dragIndex=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(i));};
  b.ondragover=e=>{if(dragIndex>0&&i>0&&i!==dragIndex){e.preventDefault();b.classList.add('drag-over');}};
  b.ondragleave=()=>b.classList.remove('drag-over');
  b.ondrop=e=>{e.preventDefault();b.classList.remove('drag-over');if(dragIndex>0)moveStep(dragIndex,i);dragIndex=-1;};b.ondragend=()=>{dragIndex=-1;$$('.step').forEach(x=>x.classList.remove('drag-over'));};box.append(b);
 });
 $('#timeline-desc').textContent=steps.length?rallyTitle+' · '+steps.length+' bước · '+totalTime().toFixed(2).replace(/0+$/,'').replace(/\.$/,'')+' giây':'Tạo vị trí xuất phát, sau đó thiết kế từng cú đánh.';
 updateTransport();updateEditor();updateStatus();
 if(focus||active&&!playing){const b=box.querySelector('[data-step="'+selectedStep+'"]');if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'});}}
 else if(playing){const b=box.querySelector('.current');if(b){const br=b.getBoundingClientRect(),r=box.getBoundingClientRect();if(br.left<r.left)box.scrollLeft-=r.left-br.left;else if(br.right>r.right)box.scrollLeft+=br.right-r.right;}}
}
let menuIndex=-1;
function openStepMenu(i){if(playing||isInterpolated||mode==='next'||i<0)return;if(!resolveDraft())return;menuIndex=i;$('#step-dialog-title').textContent='Bước '+(i+1)+(i?' · '+SHOTS[steps[i].shot].name:' · Xuất phát');$('#step-copy').disabled=steps.length>=MAX_STEPS;$('#step-delete').disabled=false;$('#step-dialog').showModal();}
$('#step-menu').onclick=()=>openStepMenu(selectedStep);$('#step-dialog-close').onclick=()=>$('#step-dialog').close();
function stepMenuAction(action){$('#step-dialog').close();if(menuIndex<0)return;selectStep(menuIndex);if(action==='edit'){$('.step-editor').scrollIntoView({block:'nearest'});if(quickMode){advancedOpen=true;updateEditor();}$('#editor-title').focus?.();}else $(action==='copy'?'#duplicate-step':'#delete-step').click();}
$('#step-edit').onclick=()=>stepMenuAction('edit');$('#step-copy').onclick=()=>stepMenuAction('copy');$('#step-delete').onclick=()=>stepMenuAction('delete');
$('#story-open').onclick=()=>{if(!resolveDraft()||!steps.length)return;const box=$('#story-frames');box.replaceChildren();steps.forEach((s,i)=>{const b=document.createElement('button');b.className='story-card';const c=document.createElement('canvas');c.width=260;c.height=118;c.setAttribute('aria-hidden','true');drawScene(c.getContext('2d'),260,118,s.board,true,null,i?shotRoute(steps[i-1].board,s.board,s):null);const t=document.createElement('strong');t.textContent=i?(s.striker!==''?ids[Number(s.striker)]+' · ':'')+SHOTS[s.shot].name:'Vị trí xuất phát';const n=document.createElement('small');n.textContent='Bước '+(i+1)+(i?' · '+s.duration+'s':'');b.append(c,t,n);b.onclick=()=>{$('#story-dialog').close();selectStep(i,true);};box.append(b);});$('#story-dialog').showModal();};
$('#story-close').onclick=()=>$('#story-dialog').close();
function ensureBall(){if(!state.ball){const p=state.p[0];state.ball=anchor()?.ball?clone(anchor().ball):[clamp(p[0]+.045,.035,.965),clamp(p[1]+.065,.06,.94)];}alignTarget();}
function record(){ensureBall();return {board:clone(state),...meta(editor)};}
function resolveDraft(){
 if(mode==='next'){notify('Hãy lưu hoặc hủy cú đánh mới trước khi chuyển bước.');return false;}
 if(dirty&&selectedStep>=0){remember();steps[selectedStep]=record();dirty=false;projectChanged=true;persist();}
 return true;
}
function selectStep(i,focus=false){
 if(i<0||i>=steps.length)return;
 cancelPlay();selectedStep=i;playTime=times()[i];flight=null;isInterpolated=false;dirty=false;mode='edit';quickTargetTouched=false;state=clone(steps[i].board);editor=meta(steps[i]);writeEditor();setTool('move');updateTimeline({focus});persist();
}
function startNext(shot=null){
 if(!resolveDraft()||selectedStep<0||steps.length>=MAX_STEPS||playing||isInterpolated)return;
 remember();const suggestion=suggestNext(state,selectedStep>0?steps[selectedStep]:{},shot||(selectedStep===0?'serve':'drive'));
 mode='next';editor=suggestion.editor;quickTargetTouched=false;popupLane=SHOTS[editor.shot].lane;if(quickMode)state.ball=suggestion.ball;dirty=false;flight=null;isInterpolated=false;ensureBall();writeEditor();setTool('move');projectChanged=true;updateTimeline();persist();notify(quickMode?'Đã tạo '+SHOTS[editor.shot].name+' · chạm sân để đổi điểm rơi.':'Chỉnh người chơi và quả cầu ở cuối cú đánh.');
}
function changeDraftShot(shot){
 if(mode!=='next'||shot===editor.shot||!prepareEdit())return;const prev=steps[selectedStep],suggestion=suggestNext(prev.board,prev,shot,null,editor.striker);
 editor=meta({...editor,shot,duration:SHOTS[shot].duration});if(!quickTargetTouched&&quickMode){popupLane=SHOTS[shot].lane;state.ball=suggestion.ball;editor.receiver=suggestion.editor.receiver;editor.target='ball';}writeEditor();finishEdit();
}
function saveStep(){
 if(playing||isInterpolated||steps.length>=MAX_STEPS||steps.length&&mode!=='next')return false;
 remember();const i=selectedStep+1;steps.splice(i,0,record());if(i>0)rememberShot(editor.shot);projectChanged=true;selectStep(i);notify(i===0?'Đã tạo vị trí xuất phát':'Đã lưu '+SHOTS[steps[i].shot].name);return true;
}
function commitStep(fromDock=false){
 if(playing||isInterpolated||steps.length>=MAX_STEPS)return;
 if(steps.length&&mode==='edit'){if(quickMode)openShotPopup();else{startNext();$('.step-editor').scrollIntoView({block:'center'});$('#shot-type').focus({preventScroll:true});}return;}
 if(saveStep()&&steps.length<MAX_STEPS){if(quickMode)openShotPopup();else if(fromDock===true&&steps.length===1){startNext();$('.step-editor').scrollIntoView({block:'center'});$('#shot-type').focus({preventScroll:true});}}
}
function actorLabel(id){return id===''?'Chưa chọn':ids[Number(id)]+' · '+names[Number(id)];}
function refreshPopup(){
 const next=mode==='next',locked=playing||isInterpolated||steps.length>=MAX_STEPS,info=next?editor:suggestNext(state,selectedStep>0?steps[selectedStep]:{},selectedStep===0?'serve':'drive').editor;
 $('#popup-subtitle').textContent=next?'Cú mới · sau bước '+(selectedStep+1):'Chọn kỹ thuật · sau bước '+(selectedStep+1);
 $('#popup-striker').textContent=actorLabel(info.striker);$('#popup-receiver').textContent=actorLabel(info.receiver);
 $('#popup-options').hidden=!next;$('#popup-shot').textContent=SHOTS[info.shot].name;$('#popup-duration').textContent=Number(info.duration.toFixed(2))+' s';
 $$('[data-popup-lane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.popupLane===popupLane)));$$('[data-popup-stroke]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.popupStroke===info.stroke)));
 for(const id of ['popup-save-next','popup-court','popup-save-finish','popup-smart'])$('#'+id).disabled=locked||!next;
 $('#popup-cancel').hidden=!next;renderQuickPicker(locked);
}
function openShotPopup(){if(playing||isInterpolated||!steps.length||steps.length>=MAX_STEPS)return;if(!popup.open){$('#popup-feedback').textContent='';popup.showModal();document.body.classList.add('popup-open');}refreshPopup();}
function closeShotPopup(){if(popup.open)popup.close();document.body.classList.remove('popup-open');}
popup.addEventListener('close',()=>{document.body.classList.remove('popup-open');if(mode==='next')$('#mobile-draft-label').textContent=SHOTS[editor.shot].name;});
$('#popup-close').onclick=closeShotPopup;
$('#popup-save-next').onclick=()=>{if(saveStep()){popupLane='';if(steps.length>=MAX_STEPS)closeShotPopup();else{refreshPopup();$('#shot-tabs button[aria-pressed=true]')?.focus({preventScroll:true});}}};
$('#popup-save-finish').onclick=()=>{if(saveStep())closeShotPopup();};
$('#popup-court').onclick=()=>{closeShotPopup();setTool('move');requestAnimationFrame(()=>{viewport.scrollIntoView({block:'center',behavior:'instant'});canvas.focus({preventScroll:true});});};
$('#popup-cancel').onclick=()=>{closeShotPopup();$('#cancel-next').click();};
$('#reopen-popup').onclick=openShotPopup;$('#mobile-picker').onclick=openShotPopup;
$('#add-step').onclick=commitStep;$('#mobile-shot').onclick=()=>commitStep(true);
$$('[data-popup-lane]').forEach(b=>b.onclick=()=>{if(mode==='next')applyLane(b.dataset.popupLane);});
$$('[data-popup-stroke]').forEach(b=>b.onclick=()=>{if(mode==='next'&&prepareEdit()){editor=meta({...editor,stroke:b.dataset.popupStroke});writeEditor();finishEdit();}});
function suggestTarget(){if(mode!=='next'||editor.striker===''||!prepareEdit())return;const pick=CourtTactics.smartTarget(state,editor.striker,editor.shot);state.ball=pick.point;editor.target='ball';editor.receiver=pick.receiver;quickTargetTouched=true;popupLane='';writeEditor();finishEdit();notify('Đã gợi ý điểm rơi vào khoảng trống.');}
$('#smart-target').onclick=suggestTarget;$('#popup-smart').onclick=suggestTarget;
popup.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&mode==='next'){e.preventDefault();$('#popup-save-next').click();}});

document.addEventListener('keydown',e=>{if(e.defaultPrevented||e.repeat||e.key!=='Enter'||mode!=='next'||!quickMode||playing||isInterpolated||document.querySelector('dialog[open]'))return;if(!(e.ctrlKey||e.metaKey)&&['INPUT','SELECT','TEXTAREA','BUTTON','A','SUMMARY'].includes(document.activeElement?.tagName))return;e.preventDefault();commitStep();});
$('#update-step').onclick=()=>{if(playing||mode==='next'||selectedStep<0||isInterpolated)return;remember();steps[selectedStep]=record();projectChanged=true;selectStep(selectedStep);notify('Đã cập nhật bước '+(selectedStep+1));};
$('#cancel-next').onclick=()=>{if(mode==='next'){remember();selectStep(selectedStep);projectChanged=true;persist();notify('Đã hủy cú mới. Có thể Hoàn tác để khôi phục.');}};
function moveStep(from,to){if(playing||isInterpolated||mode==='next'||dirty||from<=0||to<=0||from===to||to>=steps.length)return;remember();if(reorder(steps,from,to)){projectChanged=true;selectStep(to,true);notify('Đã đổi thứ tự cú đánh');}}
$('#move-left').onclick=()=>{if(resolveDraft())moveStep(selectedStep,selectedStep-1);};
$('#move-right').onclick=()=>{if(resolveDraft())moveStep(selectedStep,selectedStep+1);};
$('#duplicate-step').onclick=()=>{if(!resolveDraft()||selectedStep<0||steps.length>=MAX_STEPS)return;remember();const copy=clone(steps[selectedStep]);steps.splice(selectedStep+1,0,copy);projectChanged=true;selectStep(selectedStep+1,true);notify('Đã nhân bản bước');};
$('#delete-step').onclick=()=>{if(selectedStep<0||mode==='next'||playing||!confirm('Xóa bước '+(selectedStep+1)+'? Có thể Hoàn tác.'))return;remember();const i=selectedStep;steps.splice(i,1);projectChanged=true;if(steps.length)selectStep(Math.min(i,steps.length-1));else{selectedStep=-1;dirty=false;mode='edit';playTime=0;editor=meta();writeEditor();updateTimeline();persist();}notify('Đã xóa bước');};
$('#clear-steps').onclick=()=>{if(!steps.length||playing||!confirm('Xóa toàn bộ '+steps.length+' bước? Có thể Hoàn tác.'))return;remember();steps=[];selectedStep=-1;mode='edit';dirty=false;projectChanged=true;playTime=0;editor=meta();flight=null;isInterpolated=false;writeEditor();updateTimeline();persist();notify('Đã xóa chuỗi');};
function readEditorField(id,prop){
 const input=$('#'+id);input.addEventListener(prop==='note'?'input':'change',()=>{
  if(!prepareEdit()){writeEditor();return;}
  editor=meta({...editor,[prop]:input.value,...(prop==='shot'?{duration:SHOTS[input.value].duration}:{} )});
  if(prop==='shot')$('#duration').value=editor.duration;
  if(['receiver','target'].includes(prop))quickTargetTouched=true;
  if(prop==='striker'&&quickMode&&mode==='next'){if(!quickTargetTouched){state.ball=suggestNext(anchor(),steps[selectedStep],editor.shot,null,editor.striker).ball;}autoReceiver();}
  if(prop==='receiver'||prop==='target')alignTarget();
  finishEdit();updateStatus();
 });
}
for(const [id,p] of Object.entries({'shot-type':'shot',duration:'duration',trajectory:'trajectory','step-note':'note',striker:'striker',receiver:'receiver',contact:'contact',target:'target',stroke:'stroke'}))readEditorField(id,p);
$('#duration').addEventListener('change',()=>$('#duration').value=editor.duration);
function applyLane(lane){const a=anchor();if(!a||!prepareEdit())return;state.ball=suggestNext(a,{},editor.shot,lane,editor.striker).ball;editor.target='ball';quickTargetTouched=true;popupLane=lane;if(quickMode)autoReceiver();writeEditor();setTool('move');finishEdit();}
$$('[data-lane]').forEach(b=>b.onclick=()=>applyLane(b.dataset.lane));
$('#flight-toggle').onclick=()=>{showFlight=!showFlight;$('#flight-toggle').setAttribute('aria-pressed',String(showFlight));render();};
$('#loop').onclick=()=>{loop=!loop;updateTransport();};
$('#prev-step').onclick=()=>{if(!resolveDraft())return;let i=times().findLastIndex(t=>t<playTime-.0001);selectStep(Math.max(0,i));};
$('#next-step').onclick=()=>{if(!resolveDraft())return;const i=times().findIndex(t=>t>playTime+.0001);selectStep(i<0?steps.length-1:i);};
function seekTo(t){
 const f=interpolate(steps,t);if(!f)return;const old=selectedStep;selectedStep=f.i;playTime=f.t;state=f.state;flight=f.flight;flightT=f.flightT;isInterpolated=f.interpolated;dirty=false;mode='edit';editor=meta(steps[selectedStep]);
 if(old!==selectedStep){writeEditor();updateTimeline();}else if(!playing){writeEditor();updateTransport();updateEditor();updateStatus();}else{render(true);$('#seek').value=playTime;$('#elapsed').textContent=formatTime(playTime);}
}
$('#seek').addEventListener('input',e=>{const requested=Number(e.currentTarget.value);if(!steps.length)return;if(!resolveDraft()){updateTransport();return;}cancelPlay();seekTo(requested);persist();});
$('#play').onclick=()=>{
 if(playing){cancelPlay();persist();return;}
 if(steps.length<2||!resolveDraft())return;
 if(playTime>=totalTime()-.0001)playTime=0;setTool('move');playing=true;const token=++playToken;let last=performance.now();seekTo(playTime);updateTimeline();
 function frame(now){if(!playing||token!==playToken)return;let next=playTime+Math.max(0,(now-last)/1000)*Number($('#speed').value);last=now;
  if(next>=totalTime()){if(loop)next%=totalTime();else{seekTo(totalTime());playing=false;isInterpolated=false;flight=null;updateTimeline();persist();return;}}
  seekTo(next);requestAnimationFrame(frame);}
 requestAnimationFrame(frame);
};
function restore(doc,{keepHistory=false}={}){
 closeShotPopup();resetZoom();selectedPlayer=-1;
 const d=normalize(doc);cancelPlay();state=clone(d.state);steps=clone(d.steps);names=clone(d.names);photos=clone(d.photos);avatars=clone(d.avatars);orientation=d.orientation;photoEpoch++;syncOrientation();selectedStep=d.selectedStep;mode=d.mode;quickTargetTouched=mode==='next';dirty=d.dirty;editor=d.editor;rallyTitle=d.rallyTitle;category=d.category;projectId=d.projectId;projectChanged=!!doc.projectChanged;playTime=selectedStep>=0?times()[selectedStep]:0;flight=null;isInterpolated=false;gesture=null;draft=null;
 if(!keepHistory){history=[];future=[];}syncNames();writeTitle();writeEditor();setTool('move');updateTimeline();persist();
}
function undo(){if(playing||!history.length)return;future.push(snapshot());const prev=history.pop();restore({...prev,orientation},{keepHistory:true});projectChanged=true;persist();notify('Đã hoàn tác');}
function redo(){if(playing||!future.length)return;history.push(snapshot());const next=future.pop();restore({...next,orientation},{keepHistory:true});projectChanged=true;persist();notify('Đã làm lại');}
$('#undo').onclick=undo;$('#redo').onclick=redo;$('#mobile-undo').onclick=undo;$('#mobile-redo').onclick=redo;$('#mobile-ball').onclick=()=>$('#ball-toggle').click();$('#mobile-reset').onclick=()=>$('#reset').click();$('#mobile-play').onclick=()=>$('#play').click();
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)){if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();}else if(e.key.toLowerCase()==='y'){e.preventDefault();redo();}}if(e.key==='Escape'&&focusMode&&!document.querySelector('dialog[open]'))setFocus(false);});
$('#project-title').addEventListener('input',()=>{remember();rallyTitle=$('#project-title').value.trim().slice(0,80)||'Pha cầu tự do';projectChanged=true;persist();});
$('#project-title').addEventListener('change',()=>{writeTitle();updateTimeline();persist();});
$('#project-category').onchange=()=>{remember();category=$('#project-category').value;projectChanged=true;persist();};
function currentProject(){const doc=snapshot();doc.rallyTitle=$('#project-title').value.trim().slice(0,80)||rallyTitle;doc.category=$('#project-category').value;return doc;}
function saveProject(copy=false){
 if(playing){notify('Tạm dừng trước khi lưu.');return false;}
 try{const doc=currentProject();if(copy&&projectId)doc.rallyTitle=(doc.rallyTitle+' (bản sao)').slice(0,80);const entry=CourtStorage.save(doc,copy?null:projectId);projectId=entry.id;rallyTitle=entry.doc.rallyTitle;projectChanged=false;writeTitle();updateTimeline();persist();renderLibrary();notify('Đã lưu “'+rallyTitle+'” trên thiết bị');return true;}
 catch{notify('Không lưu được. Hãy xuất JSON để sao lưu.');return false;}
}
function allowReplace(){
 if(playing)cancelPlay();
 if(!projectChanged&&!dirty)return true;
 if(!confirm('Lưu bản hiện tại vào thư viện trước khi mở chiến thuật khác? OK: lưu và tiếp tục. Hủy: giữ nguyên.'))return false;
 return saveProject(false);
}
function exampleSteps(example){return example.frames.map(([shot,duration,note,p,ball],i,all)=>({board:{...fresh(),p:clone(p),ball:clone(ball)},...meta({shot,duration,note,striker:i?closest(all[i-1][4],all[i-1][3]):'',receiver:i?closest(ball,p):''})}));}
function newProject(doc){if(!allowReplace())return;restore({...doc,projectChanged:true});projectChanged=true;persist();scrollBoard();}
function openExample(ex){const s=exampleSteps(ex);newProject({state:s[0].board,steps:s,names:clone(names),photos:clone(photos),avatars:clone(avatars),orientation,selectedStep:0,rallyTitle:ex.name,category:ex.name.includes('Phòng thủ')?'Phòng thủ':ex.name.includes('drive')?'Drive':ex.name.includes('Xoay')?'Xoay vòng':'Giao & đỡ cầu',editor:s[0]});}
function scrollBoard(){ $('#board').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}
$('#rally-cards').replaceChildren(...library.map(ex=>{const b=document.createElement('button');b.className='rally-card';const mini=document.createElement('canvas');mini.className='rally-mini';mini.width=420;mini.height=191;mini.setAttribute('aria-hidden','true');const a=ex.frames[0],n=ex.frames[1],s={...fresh(),p:a[3],ball:a[4]};drawScene(mini.getContext('2d'),420,191,s,true,null,routeFor(a[4],n[4],meta({shot:n[0],duration:n[1]})));const title=document.createElement('strong'),desc=document.createElement('p'),tag=document.createElement('span');title.textContent=ex.name;desc.textContent=ex.desc;tag.className='rally-tag';tag.textContent=ex.frames.length+' bước · Mở pha cầu';b.append(mini,title,desc,tag);b.onclick=()=>openExample(ex);return b;}));
function emptyDoc(){return {state:fresh(),steps:[],names:defaultNames(),photos:defaultPhotos(),avatars:defaultAvatars(),orientation,selectedStep:-1,editor:meta(),rallyTitle:'Pha cầu tự do',category:'Tự do'};}
$('#new-project').onclick=()=>newProject(emptyDoc());
$('#save').onclick=()=>saveProject(false);$('#save-copy').onclick=()=>saveProject(true);$('#load').onclick=()=>$('#search-tactics').focus();
function renderLibrary(){
 const box=$('#saved-cards');box.replaceChildren();let items;
 try{items=CourtStorage.list().sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));}catch{box.textContent='Không đọc được thư viện. Không ghi đè dữ liệu cũ.';return;}
 const filter=$('#filter-tactics'),previous=filter.value;filter.replaceChildren(new Option('Tất cả',''),...[...new Set(items.map(e=>e.doc.category||'Tự do'))].map(c=>new Option(c,c)));filter.value=[...filter.options].some(o=>o.value===previous)?previous:'';
 const normalizeSearch=s=>String(s||'').toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
 const query=normalizeSearch($('#search-tactics').value);
 items=items.filter(e=>(!filter.value||e.doc.category===filter.value)&&normalizeSearch(e.doc.rallyTitle+' '+e.doc.category).includes(query));
 if(!items.length){const p=document.createElement('p');p.className='empty-library';p.textContent=query||filter.value?'Không tìm thấy chiến thuật phù hợp.':'Chưa có chiến thuật đã lưu. Nhấn Lưu trên thanh công cụ để thêm.';box.append(p);return;}
 for(const e of items){
  const card=document.createElement('article');card.className='saved-card';const title=document.createElement('h3'),desc=document.createElement('p');title.textContent=e.doc.rallyTitle;desc.textContent=(e.doc.category||'Tự do')+' · '+e.doc.steps.length+' bước'+(e.doc.dirty?' · Có bản nháp':'');const buttons=document.createElement('div');buttons.className='saved-card-actions';
  function action(label,fn){const b=document.createElement('button');b.className='smallbtn';b.textContent=label;b.setAttribute('aria-label',label+' '+e.doc.rallyTitle);b.onclick=fn;buttons.append(b);}
  action('Mở',()=>{if(projectId===e.id&&!projectChanged&&!dirty){scrollBoard();return;}if(!allowReplace())return;try{restore({...e.doc,projectId:e.id,projectChanged:false});scrollBoard();}catch{notify('Không mở được tệp chiến thuật');}});
  action('Nhân bản',()=>{try{CourtStorage.save({...e.doc,rallyTitle:(e.doc.rallyTitle+' (bản sao)').slice(0,80)},null);renderLibrary();notify('Đã nhân bản chiến thuật');}catch{notify('Không thể nhân bản');}});
  action('JSON',()=>downloadJSON(e.doc));action('Xóa',()=>{if(!confirm('Xóa chiến thuật “'+e.doc.rallyTitle+'” khỏi thư viện?'))return;try{CourtStorage.remove(e.id);if(projectId===e.id){projectId=null;projectChanged=true;persist();}renderLibrary();notify('Đã xóa khỏi thư viện');}catch{notify('Không thể xóa');}});
  card.append(title,desc,buttons);box.append(card);
 }
}
$('#search-tactics').oninput=renderLibrary;$('#filter-tactics').onchange=renderLibrary;
function download(url,filename){const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();}
function downloadJSON(doc){const data=normalize(doc);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));download(url,'CourtLab-chien-thuat.json');setTimeout(()=>URL.revokeObjectURL(url),3000);notify('Đã tạo tệp JSON');}
$('#export-json').onclick=()=>{try{downloadJSON(currentProject());}catch{notify('Không thể xuất dữ liệu');}$('.export-menu').open=false;};
$('#export').onclick=async()=>{const visual=visualScene(),s=clone(visual.scene),n=clone(names),p=clone(photos),vertical=!view3D&&orientation==='vertical',is3D=view3D,rot=orientation,y=yaw,e=elevation,route=showFlight?visual.route:null,shot=editor.shot,bh=visual.bh,a=clone(avatars),poses=playerPoses();$('.export-menu').open=false;try{if(is3D)await loadCourtAssets();const images=await Promise.all(p.map(v=>v?loadImage(v).catch(()=>null):null)),c=document.createElement('canvas');c.width=vertical?610:1340;c.height=is3D?900:vertical?1340:610;const ctx=c.getContext('2d');let project;if(is3D){const cam=Court3D.draw(ctx,c.width,c.height,s,colors,ids,{yaw:y,elevation:e,route,shot,ballHeight:bh,avatars:a,poses});project=(p,h)=>cam.project(Court3D.world(p,h));}else{drawCourt2D(ctx,c.width,c.height,s,rot,null,route);project=p=>orient(p,rot).map((v,i)=>v*(i?c.height:c.width));}drawPlayerOverlay(ctx,c.width,c.height,s,n,images,project,bh);c.toBlob(blob=>{if(!blob){notify('Không thể xuất ảnh');return;}const url=URL.createObjectURL(blob);download(url,'CourtLab-chien-thuat.png');setTimeout(()=>URL.revokeObjectURL(url),3000);notify('Đã tạo ảnh chiến thuật');},'image/png');}catch{notify('Không thể xuất ảnh');}};
$('#import-json').onclick=()=>{$('#import-file').click();$('.export-menu').open=false;};
$('#import-file').onchange=async e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;try{if(file.size>5*1024*1024)throw Error('Tệp lớn hơn 5 MB');const raw=JSON.parse(await file.text()),doc=normalize(raw);if(!allowReplace())return;restore({...doc,projectId:null,projectChanged:true});notify('Đã nhập chiến thuật. Nhấn Lưu để thêm vào thư viện.');scrollBoard();}catch(err){notify('Không thể nhập JSON: '+(err.message||'tệp không hợp lệ'));}};
function setFocus(on){
 focusMode=on;const panel=$('.boardpanel');document.body.classList.toggle('focus-mode',on);panel.classList.toggle('focused-board',on);$('.focus-tools').hidden=!on;
 for(const e of $$('header, .skip-link, .intro, .project-bar, .toolpanel, .rightpanel, .rally-library, .bottomrow, footer'))e.inert=on;
 if(on){panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Bảng chiến thuật toàn màn hình');}else{panel.removeAttribute('role');panel.removeAttribute('aria-modal');panel.removeAttribute('aria-label');}
 $('#focus-mode').setAttribute('aria-pressed',String(on));$('#focus-mode').textContent=on?'✕ Thoát toàn màn hình':'⛶ Toàn màn hình';$('#focus-mode').focus();requestAnimationFrame(()=>render());
}
$('#focus-mode').onclick=()=>setFocus(!focusMode);$('#focus-ball').onclick=()=>$('#ball-toggle').click();$('#focus-undo').onclick=undo;$('#focus-redo').onclick=redo;
function activeNav(){const hash=['#board','#library','#rallies','#my-tactics'].includes(location.hash)?location.hash:'#board';$$('.navlink').forEach(a=>{const on=a.getAttribute('href')===hash;a.classList.toggle('active',on);if(on)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});}
window.addEventListener('hashchange',activeNav);activeNav();
window.addEventListener('beforeunload',e=>{if(storageFailed){e.preventDefault();e.returnValue='';}});
window.addEventListener('pagehide',()=>{if(!playing)persist();});
new ResizeObserver(()=>{setZoom(zoom);render();}).observe(court);syncOrientation();resetZoom();
// Persistent shot dock: independent of the board's scroll/intersection state.
try{CourtStorage.migrate();}catch{notify('Không thể nhập bản lưu cũ; bản gốc vẫn được giữ nguyên.');}
try{const saved=CourtStorage.loadDraft();if(saved){restore({...saved,projectChanged:!!saved.projectChanged});notify('Đã khôi phục bản nháp');}else{syncNames();writeEditor();writeTitle();setTool('move');updateTimeline();}}catch{syncNames();writeEditor();writeTitle();setTool('move');updateTimeline();notify('Không thể khôi phục bản nháp cũ.');}
renderLibrary();
