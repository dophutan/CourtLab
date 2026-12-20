'use strict';
// CourtLab markerless pose retarget. The input is 33 MediaPipe WORLD landmarks,
// not a true multi-camera motion-capture stream. Preserve the court route.
const ClayCapture=(()=>{
 const SHOTS=Object.keys((typeof CourtShots!=='undefined'?CourtShots:require('./shots.js')).shots),KEY=typeof location!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1'?'courtlab-qa-motion-v1':'courtlab-motion-v1';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=v=>Math.hypot(...v);
 const norm=(v,f=[0,1,0])=>len(v)>1e-6?mul(v,1/len(v)):f,lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)),mid=(a,b)=>lerp(a,b,.5);
 const horizontal=v=>[v[0],0,v[2]],median=a=>{a=[...a].sort((x,y)=>x-y);return a[Math.floor(a.length/2)]};
 const CORE=[11,12,13,14,15,16,23,24,25,26,27,28],SIDE_PAIRS=[[1,4],[2,5],[3,6],[7,8],[9,10],[11,12],[13,14],[15,16],[17,18],[19,20],[21,22],[23,24],[25,26],[27,28],[29,30],[31,32]];
 const isPoint=p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&p.slice(0,3).every(x=>Math.abs(x)<=5)&&p[3]>=0&&p[3]<=1;
 const quality=p=>CORE.reduce((s,i)=>s+(p[i]?.[3]>=.45?1:0),0)/CORE.length;
 function cleanClip(raw){
  if(!raw||raw.version!==1||!['mediapipe-world','blazepose-tfjs-world'].includes(raw.source)||!SHOTS.includes(raw.shot)||!['right','left'].includes(raw.hand)||!Number.isFinite(raw.duration)||raw.duration<.3||raw.duration>12.5||!Number.isFinite(raw.contact)||raw.contact<.05||raw.contact>.95||!Array.isArray(raw.frames)||raw.frames.length<5||raw.frames.length>360)throw Error('Tệp chuyển động không đúng định dạng CourtLab.');
  let last=-1;const frames=raw.frames.map(f=>{if(!Number.isFinite(f?.t)||f.t<0||f.t<=last||f.t>raw.duration+.01||!Array.isArray(f.landmarks)||f.landmarks.length!==33||!f.landmarks.every(isPoint))throw Error('Dữ liệu khớp hoặc thời gian không hợp lệ.');last=f.t;return {t:f.t,landmarks:f.landmarks.map(p=>p.map(x=>Math.round(x*10000)/10000))};});
  const valid=frames.filter(f=>quality(f.landmarks)>=.75);
  if(valid.length/frames.length<.75||valid.length<5||valid[0].t>.4||raw.duration-valid.at(-1).t>.5||valid.some((f,i)=>i&&f.t-valid[i-1].t>.5))throw Error('Video không thấy đủ toàn thân ở nhiều khung hình. Quay lại với một người trong khung, ít che khuất.');
  return {version:1,source:raw.source,shot:raw.shot,duration:raw.duration,hand:raw.hand,contact:raw.contact,frames};
 }
 function prepare(raw){
  const clip=cleanClip(raw),valid=clip.frames.filter(f=>quality(f.landmarks)>=.75);
  // Low confidence gaps are interpolated only across short, surrounding good frames.
  let j=0;const repaired=clip.frames.map(f=>{while(j+1<valid.length&&valid[j+1].t<=f.t)j++;const a=valid[j],b=valid[Math.min(j+1,valid.length-1)];if(quality(f.landmarks)>=.75)return f;const u=a===b?0:clamp((f.t-a.t)/(b.t-a.t),0,1);return {t:f.t,landmarks:a.landmarks.map((p,k)=>lerp(p,b.landmarks[k],u))};});
  const repairedJoints=repaired.map((f,i)=>({t:f.t,landmarks:f.landmarks.map((p,k)=>{
   if(p[3]>=.45)return p;
   let a=i-1,b=i+1;while(a>=0&&repaired[a].landmarks[k][3]<.45)a--;while(b<repaired.length&&repaired[b].landmarks[k][3]<.45)b++;
   const prev=a>=0&&f.t-repaired[a].t<=.5?repaired[a]:null,next=b<repaired.length&&repaired[b].t-f.t<=.5?repaired[b]:null;
   if(prev&&next)return lerp(prev.landmarks[k],next.landmarks[k],(f.t-prev.t)/(next.t-prev.t));
   if(prev||next)return (prev||next).landmarks[k];return p;
  })}));
  const smooth=repairedJoints.map((f,i)=>({t:f.t,landmarks:f.landmarks.map((p,k)=>{const a=repairedJoints[Math.max(0,i-1)].landmarks[k],b=repairedJoints[Math.min(i+1,repairedJoints.length-1)].landmarks[k];return p.map((v,c)=>c===3?v:.18*a[c]+.64*v+.18*b[c]);})}));
  // Camera axes -> character local axes. Use initial shoulders & hips as heading.
  const toWorld=p=>[p[0],-p[1],-p[2]],heading=f=>{const P=f.landmarks.map(toWorld);return horizontal(add(sub(P[12],P[11]),sub(P[24],P[23])));};
  const first=smooth.slice(0,Math.min(7,smooth.length)),r=norm(first.map(heading).reduce(add,[0,0,0]),[-1,0,0]),forward=[r[2],0,-r[0]];
  const poses=smooth.map(f=>{
   const raw=f.landmarks.map(toWorld),center=mid(raw[23],raw[24]);
   let P=raw.map(v=>{const q=sub(v,center);return [dot(q,r),q[1],dot(q,forward)];});
   // Soft Clay currently holds its racket in the right hand: mirror left-handed footage.
   if(clip.hand==='left'){P=P.map(p=>[-p[0],p[1],p[2]]);for(const [a,b] of SIDE_PAIRS)[P[a],P[b]]=[P[b],P[a]];}
   const hipSide=norm(horizontal(sub(P[24],P[23])),[1,0,0]),shoulderSide=norm(sub(P[12],P[11]),[1,0,0]),hipYaw=Math.atan2(-hipSide[2],hipSide[0]),twist=Math.atan2(-shoulderSide[2],shoulderSide[0]);
   const up=norm(sub(mid(P[11],P[12]),mid(P[23],P[24])),[0,1,0]);
   let pelvis=[0,0,0],torso=mul(up,.32),neck=add(torso,mul(up,.25)),headUp=norm(sub(mid(P[7],P[8]),mid(P[11],P[12])),up),head=add(neck,mul(headUp,.30));
   const legs=[],arms=[],feet=[];
   for(const [k,hip,knee,ankle,heel,toe,sh,el,wr,idx,pinky] of [[-1,23,25,27,29,31,11,13,15,19,17],[1,24,26,28,30,32,12,14,16,20,18]]){
    const h=add(pelvis,mul(hipSide,k*.13)),n=add(h,mul(norm(sub(P[knee],P[hip]),[0,-1,0]),.385)),a=add(n,mul(norm(sub(P[ankle],P[knee]),[0,-1,0]),.37));
    legs.push({k,hip:h,knee:n,ankle:a});feet.push(norm(sub(P[toe],P[heel]),[0,0,1]));
    const s=add(torso,add(mul(up,.15),mul(shoulderSide,k*.225))),e=add(s,mul(norm(sub(P[el],P[sh]),[k,-1,0]),.303)),w=add(e,mul(norm(sub(P[wr],P[el]),[0,-1,1]),.295));
    arms.push({k,shoulder:s,elbow:e,hand:w,handDir:(f.landmarks[idx][3]>.35&&f.landmarks[pinky][3]>.35)?norm(sub(mid(P[idx],P[pinky]),P[wr]),norm(sub(w,e),[0,1,0])):norm(sub(w,e),[0,1,0])});
   }
   // Hip-centred monocular landmarks cannot determine absolute root elevation.
   // Ground the lowest ankle; preserve relative foot lift and flexion.
   const floor=.12-Math.min(...legs.map(l=>l.ankle[1])),shift=v=>add(v,[0,floor,0]);
   pelvis=shift(pelvis);torso=shift(torso);neck=shift(neck);head=shift(head);
   legs.forEach(l=>{l.hip=shift(l.hip);l.knee=shift(l.knee);l.ankle=shift(l.ankle);});
   arms.forEach(a=>{a.shoulder=shift(a.shoulder);a.elbow=shift(a.elbow);a.hand=shift(a.hand);});
   const racket=norm(add(mul(arms[1].handDir,.72),mul(norm(sub(arms[1].hand,arms[1].elbow)),.28)),[0,1,0]);
   return {t:f.t,s:{pelvis,torso,neck,head,headUp,legs,arms,feet,racket,twist,hipYaw,jump:0}};
  });
  return {clip,poses,quality:Math.round(valid.length/clip.frames.length*100)};
 }
 function blendPose(a,b,t){const v=k=>lerp(a[k],b[k],t),angle=(x,y)=>x+Math.atan2(Math.sin(y-x),Math.cos(y-x))*t;return {pelvis:v('pelvis'),torso:v('torso'),neck:v('neck'),head:v('head'),headUp:norm(v('headUp')),legs:a.legs.map((l,i)=>({k:l.k,hip:lerp(l.hip,b.legs[i].hip,t),knee:lerp(l.knee,b.legs[i].knee,t),ankle:lerp(l.ankle,b.legs[i].ankle,t)})),arms:a.arms.map((x,i)=>({k:x.k,shoulder:lerp(x.shoulder,b.arms[i].shoulder,t),elbow:lerp(x.elbow,b.arms[i].elbow,t),hand:lerp(x.hand,b.arms[i].hand,t),handDir:norm(lerp(x.handDir,b.arms[i].handDir,t))})),feet:a.feet.map((f,i)=>norm(lerp(f,b.feet[i],t))),racket:norm(v('racket')),twist:angle(a.twist,b.twist),hipYaw:angle(a.hipYaw,b.hipYaw),jump:0};}
 function sample(prepared,u){const time=clamp(u,0,1)*prepared.clip.duration,ps=prepared.poses;let a=0,b=ps.length-1;if(time<=ps[0].t)return ps[0].s;if(time>=ps[b].t)return ps[b].s;while(b-a>1){const m=(a+b)>>1;if(ps[m].t<=time)a=m;else b=m;}return blendPose(ps[a].s,ps[b].s,(time-ps[a].t)/(ps[b].t-ps[a].t));}
 function mapPhase(u,contact,phase){return u<=phase?u/phase*contact:contact+(u-phase)/(1-phase)*(1-contact);}
 const saved=new Map();let rev=0;
 function load(){try{const data=JSON.parse(localStorage.getItem(KEY)||'{}');for(const shot of SHOTS){if(data[shot]){const p=prepare(data[shot].clip);saved.set(shot,{...p,enabled:data[shot].enabled===true});}}}catch{}}
 function persist(next){localStorage.setItem(KEY,JSON.stringify(Object.fromEntries([...next].map(([shot,p])=>[shot,{clip:p.clip,enabled:p.enabled}]))));}
 function commit(shot,prepared,enabled){const next=new Map(saved);next.set(shot,{...prepared,enabled:!!enabled});persist(next);saved.set(shot,next.get(shot));rev++;}
 function remove(shot){const next=new Map(saved);next.delete(shot);persist(next);saved.delete(shot);rev++;}
 function forMotion(shot,u,phase){const p=saved.get(shot);if(!p?.enabled)return null;return sample(p,mapPhase(u,p.clip.contact,phase));}
 if(typeof localStorage!=='undefined')load();
 return {SHOTS,cleanClip,prepare,sample,mapPhase,quality,forMotion,get:shot=>saved.get(shot)||null,commit,remove,revision:()=>rev};
})();
if(typeof module!=='undefined')module.exports=ClayCapture;
