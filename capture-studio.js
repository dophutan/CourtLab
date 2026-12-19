'use strict';
// Browser-only video capture; no video is uploaded. Model/wasm downloaded only
// after the user starts analysis. MediaPipe JS package pinned for reproducibility.
(()=>{
 const $=s=>document.querySelector(s),dlg=$('#capture-dialog'),video=$('#capture-video'),canvas=$('#capture-canvas'),ctx=canvas.getContext('2d');
 const SDK='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21',MODEL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
 const FPS=20,MAX_DURATION=12,MAX_BYTES=100*1024*1024;
 let prepared=null,fileURL=null,hasVideo=false,clipFromVideo=false,run=0,busy=false,playing=false,raf=0,u=0,playStart=0,sdkTask=null;
 const shot=()=>$('#capture-shot').value,player=()=>Number($('#capture-player').value)||0,fmt=t=>t.toFixed(2).replace('.',',')+'s';
 function status(msg,error=false){const el=$('#capture-status');el.textContent=msg;el.dataset.error=String(error);}
 function stop(){playing=false;cancelAnimationFrame(raf);video.pause();$('#capture-play').textContent='▶ Phát clip';$('#capture-play').setAttribute('aria-pressed','false');}
 function clearVideo(){stop();if(fileURL)URL.revokeObjectURL(fileURL);fileURL=null;hasVideo=false;clipFromVideo=false;video.removeAttribute('src');video.load();video.hidden=true;$('#capture-empty').hidden=false;$('#capture-file').value='';$('#capture-file-name').textContent='Chưa chọn video';}
 function controls(){video.controls=!busy;const saved=ClayCapture.get(shot());$('#capture-review').hidden=!prepared;$('#capture-analyze').disabled=busy||!hasVideo;$('#capture-cancel').hidden=!busy;$('#capture-progress').hidden=!busy;for(const id of ['capture-shot','capture-hand','capture-file','capture-import','capture-player','capture-save','capture-delete','capture-export'])$('#'+id).disabled=busy;$('#capture-delete').hidden=!saved;}
 function redraw(){
  if(!dlg.open)return;const box=canvas.getBoundingClientRect(),dpr=Math.min(1.5,devicePixelRatio||1);if(!box.width||!box.height)return;
  const w=Math.round(box.width*dpr),h=Math.round(box.height*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  // This script is loaded after app.js; the same player colours/style are retained.
  const i=player(),style=avatars[i],p=ClayRig.motion(i);
  if(prepared){p.capture=ClayCapture.sample(prepared,u);p.capturePreview=true;p.actor=true;p.shot=shot();p.phase=u;}
  ClayMesh.preview(ctx,w,h,colors[i],i,style,p,Number($('#capture-angle').value),.96);
  const a=canvas.dataset.asset;$('#capture-model-status').textContent=a==='studio'?'GLB · Studio':a==='court'?'GLB · Court':'Model tương thích';
  $('#capture-scrub').value=u;if(prepared){$('#capture-time').textContent=fmt(u*prepared.clip.duration);$('#capture-contact-time').textContent=fmt(prepared.clip.contact*prepared.clip.duration);}
 }
 function loadModel(){const s=avatars[player()];ClayAsset.load(s,true).then(redraw);redraw();}
 function showPrepared(p,fromVideo=false){stop();prepared=p;clipFromVideo=fromVideo;u=0;$('#capture-contact').value=p?.clip.contact??.29;if(p)$('#capture-hand').value=p.clip.hand;controls();redraw();}
 function loadSaved(){const p=ClayCapture.get(shot());showPrepared(p?ClayCapture.prepare(p.clip):null);$('#capture-enable').checked=p?.enabled??true;status(p?'Đã tải clip đã lưu · '+p.quality+'% khung hình đủ điểm cơ thể.':'Hãy chọn video hoặc nhập clip pose đã xuất.');}
 function seekAt(t){if(!hasVideo)return;try{video.currentTime=Math.max(0,Math.min(video.duration-.005,t));}catch{}}
 function seekFrame(t){return new Promise((resolve,reject)=>{if(video.readyState>=2&&Math.abs(video.currentTime-t)<.005)return resolve();let timer;const finish=e=>{clearTimeout(timer);video.removeEventListener('seeked',ok);video.removeEventListener('error',bad);e?reject(e):resolve();};const ok=()=>finish(),bad=()=>finish(Error('Không đọc được khung hình video.'));video.addEventListener('seeked',ok,{once:true});video.addEventListener('error',bad,{once:true});timer=setTimeout(()=>finish(Error('Video phản hồi quá chậm.')),6000);try{video.currentTime=t;}catch(e){finish(e);}});}
 function withTimeout(p,ms,msg){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(msg)),ms)})]).finally(()=>clearTimeout(timer));}
 async function mediaPipeDetector(){
  if(!sdkTask)sdkTask=withTimeout(import(SDK+'/vision_bundle.mjs'),30000,'Không tải được thư viện pose AI. Kiểm tra Internet rồi thử lại.').catch(e=>{sdkTask=null;throw e});
  const {PoseLandmarker,FilesetResolver}=await sdkTask;
  const files=await withTimeout(FilesetResolver.forVisionTasks(SDK+'/wasm'),30000,'Không tải được WASM của pose AI.');
  const m=await withTimeout(PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:MODEL,delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.45,minPosePresenceConfidence:.45,minTrackingConfidence:.45}),45000,'Không tải được model pose AI.');
  return {source:'mediapipe-world',read:async(v,t)=>m.detectForVideo(v,t).worldLandmarks?.[0],close:()=>m.close()};
 }
 const TF='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',WASM='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-wasm@4.22.0/dist/',POSE='https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js';
 const scripts=new Map();
 function script(src){if(scripts.has(src))return scripts.get(src);const task=withTimeout(new Promise((resolve,reject)=>{const el=document.createElement('script');el.src=src;el.crossOrigin='anonymous';el.onload=resolve;el.onerror=()=>{el.remove();reject(Error('Không tải được '+src.split('/').at(-1)));};document.head.append(el);}),30000,'Không tải được thư viện AI dự phòng.').catch(e=>{scripts.delete(src);throw e});scripts.set(src,task);return task;}
 async function cpuDetector(){
  status('Thiết bị thiếu WebGL phù hợp · đang tải BlazePose CPU/WASM…');
  await script(TF);await script(WASM+'tf-backend-wasm.js');await script(POSE);
  const tf=window.tf,pd=window.poseDetection;if(!tf||!pd)throw Error('Không mở được bộ chạy dự phòng.');
  try{tf.wasm.setWasmPaths(WASM);if(!await tf.setBackend('wasm'))throw Error('WASM');}catch{await tf.setBackend('cpu');}await tf.ready();
  const m=await withTimeout(pd.createDetector(pd.SupportedModels.BlazePose,{runtime:'tfjs',modelType:'full',enableSmoothing:true}),45000,'Không tải được model BlazePose dự phòng.');
  return {source:'blazepose-tfjs-world',read:async(v,t)=>{let res;try{res=await m.estimatePoses(v,{flipHorizontal:false},t);}catch(e){if(tf.getBackend()==='wasm'){await tf.setBackend('cpu');await tf.ready();res=await m.estimatePoses(v,{flipHorizontal:false},t);}else throw e;}return res?.[0]?.keypoints3D;},close:()=>m.dispose()};
 }
 async function detector(){
  const c=document.createElement('canvas'),gl=c.getContext('webgl2')||c.getContext('webgl');if(gl){try{return await mediaPipeDetector();}catch(e){console.warn('CourtLab: MediaPipe unavailable, using BlazePose',e.message);}}
  return cpuDetector();
 }
 function onVideoLoaded(){if(!fileURL)return;const d=video.duration;if(!Number.isFinite(d)||d<.3||d>MAX_DURATION){clearVideo();controls();status('Video phải dài 0,3–12 giây. Cắt về một cú đánh rồi tải lại.',true);return;}hasVideo=true;video.hidden=false;$('#capture-empty').hidden=true;controls();status('Video '+fmt(d)+' · sẵn sàng phân tích.');}
 video.addEventListener('loadedmetadata',onVideoLoaded);
 video.addEventListener('error',()=>{if(fileURL){clearVideo();controls();status('Không mở được video. Thử MP4 (H.264) hoặc WebM.',true);}});
 $('#capture-file').onchange=e=>{const f=e.target.files[0];if(!f||busy)return;clearVideo();if(f.size>MAX_BYTES){status('Video lớn hơn 100 MB. Hãy cắt hoặc nén video.',true);return;}showPrepared(null);fileURL=URL.createObjectURL(f);$('#capture-file-name').textContent=f.name;video.src=fileURL;video.load();status('Đang đọc video…');};
 $('#capture-analyze').onclick=async()=>{
  if(!hasVideo||busy)return;stop();const id=++run;busy=true;prepared=null;clipFromVideo=false;controls();$('#capture-progress').value=0;status('Đang tải thư viện và mô hình AI lần đầu…');let model=null;
  try{
   model=await detector();if(id!==run)return;
   if(video.readyState<2)await withTimeout(new Promise((resolve,reject)=>{video.addEventListener('loadeddata',resolve,{once:true});video.addEventListener('error',reject,{once:true});}),6000,'Không đọc được khung hình đầu tiên.');
   if(id!==run)return;
   const d=video.duration,frames=[],n=Math.max(6,Math.ceil(d*FPS)),miss=Array.from({length:33},()=>[0,0,0,0]);
   status('Đang phân tích tư thế 3D · có thể mất vài phút trên máy chậm.');
   for(let i=0;i<n;i++){
    if(id!==run)return;const t=Math.min(d-.01,i*d/(n-1));await seekFrame(t);if(id!==run)return;
    const p=await model.read(video,Math.max(1,Math.round(t*1000)+1));
    const landmarks=p?.length===33?p.map(x=>[x.x,x.y,x.z,Math.max(0,Math.min(1,x.visibility??x.score??x.presence??0))]):miss;
    frames.push({t,landmarks});$('#capture-progress').value=Math.round((i+1)/n*100);
    if(i%10===0)status('Đang phân tích '+(i+1)+'/'+n+' khung hình…');
    // Yield to the browser after each inference so cancellation stays responsive.
    await new Promise(resolve=>setTimeout(resolve,0));
   }
   const p=ClayCapture.prepare({version:1,source:model.source,shot:shot(),duration:d,hand:$('#capture-hand').value,contact:.29,frames});
   if(id!==run)return;busy=false;showPrepared(p,true);seekAt(0);status('Đã tạo clip · '+p.quality+'% khung hình đủ điểm cơ thể. Tua video để đặt điểm chạm cầu, rồi lưu clip.');
  }catch(e){if(id!==run)return;busy=false;controls();status('Chưa tạo được clip: '+(e?.message||'Lỗi xử lý pose')+' Bạn có thể thử lại hoặc nhập pose JSON.',true);}
  finally{try{model?.close?.();}catch{}if(id===run){busy=false;controls();}}
 };
 $('#capture-cancel').onclick=()=>{run++;busy=false;controls();status('Đã hủy. Video vẫn sẵn sàng để phân tích lại.');};
 $('#capture-import').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;try{if(f.size>8*1024*1024)throw Error('Tệp JSON tối đa 8 MB.');const p=ClayCapture.prepare(JSON.parse(await f.text()));clearVideo();$('#capture-shot').value=p.clip.shot;$('#capture-enable').checked=true;showPrepared(p);status('Đã nhập clip pose · '+p.quality+'% khung hình đủ điểm cơ thể. Nguồn dữ liệu nhập chưa được xác minh.');}catch(e){status('Không nhập được: '+e.message,true);}};
 $('#capture-save').onclick=()=>{if(!prepared||busy)return;try{ClayCapture.commit(shot(),prepared,$('#capture-enable').checked);controls();if(view3D)render(true);status('Đã lưu clip '+$('#capture-shot').selectedOptions[0].textContent+($('#capture-enable').checked?' · đang dùng trên sân 3D.':' · chưa bật trên sân 3D.'));}catch(e){status('Không lưu được clip. Bộ nhớ trình duyệt có thể đã đầy; hãy xuất JSON.',true);}};
 $('#capture-delete').onclick=()=>{if(!ClayCapture.get(shot())||busy)return;if(!confirm('Xóa clip đã lưu của kỹ thuật này? Animation mặc định sẽ được sử dụng trên sân.'))return;try{ClayCapture.remove(shot());clearVideo();loadSaved();if(view3D)render(true);status('Đã xóa clip · đã trở về animation mặc định.');}catch{status('Không thể xóa clip khỏi bộ nhớ trình duyệt.',true);}};
 $('#capture-export').onclick=()=>{if(!prepared)return;const url=URL.createObjectURL(new Blob([JSON.stringify(prepared.clip)],{type:'application/json'}));download(url,'CourtLab-pose-'+shot()+'.json');setTimeout(()=>URL.revokeObjectURL(url),3000);status('Đã tạo tệp pose JSON để sao lưu.');};
 $('#capture-shot').onchange=()=>{clearVideo();loadSaved();};
 $('#capture-hand').onchange=()=>{if(!prepared)return;try{prepared=ClayCapture.prepare({...prepared.clip,hand:$('#capture-hand').value});redraw();status('Đã đổi tay tham chiếu; hãy lưu lại clip nếu muốn áp dụng.');}catch(e){status(e.message,true);}};
 $('#capture-player').onchange=loadModel;$('#capture-angle').oninput=redraw;
 $('#capture-scrub').oninput=()=>{stop();u=Number($('#capture-scrub').value);if(clipFromVideo)seekAt(u*prepared.clip.duration);redraw();};
 $('#capture-contact').oninput=()=>{if(prepared){prepared={...prepared,clip:{...prepared.clip,contact:Number($('#capture-contact').value)}};redraw();}};
 $('#capture-set-contact').onclick=()=>{if(!prepared)return;$('#capture-contact').value=Math.round(Math.max(.05,Math.min(.95,u))*100)/100;$('#capture-contact').oninput();};
 $('#capture-play').onclick=()=>{if(!prepared)return;if(playing){stop();return;}if(u>=.995)u=0;playing=true;$('#capture-play').textContent='Ⅱ Tạm dừng';$('#capture-play').setAttribute('aria-pressed','true');playStart=performance.now()-u*prepared.clip.duration*1000;if(clipFromVideo){seekAt(u*prepared.clip.duration);video.play().catch(()=>{});}
  const tick=now=>{if(!playing||!dlg.open)return;u=Math.min(1,(now-playStart)/(prepared.clip.duration*1000));redraw();if(u>=1){stop();if(clipFromVideo)seekAt(prepared.clip.duration-.01);}else raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);};
 video.addEventListener('seeked',()=>{if(!busy&&!playing&&prepared&&clipFromVideo){u=Math.max(0,Math.min(1,video.currentTime/prepared.clip.duration));redraw();}});
 video.addEventListener('timeupdate',()=>{if(!busy&&!playing&&prepared&&clipFromVideo&&!video.paused){u=Math.min(1,video.currentTime/prepared.clip.duration);redraw();}});
 $('#capture-open').onclick=()=>{cancelPlay();if(playing)stop();$('#capture-player').replaceChildren(...names.map((n,i)=>new Option(ids[i]+' · '+n,i)));dlg.showModal();loadSaved();loadModel();};
 $('#capture-close').onclick=()=>dlg.close();dlg.addEventListener('close',()=>{run++;busy=false;stop();clearVideo();prepared=null;controls();});
 new ResizeObserver(redraw).observe(canvas);
})();
