'use strict';
// Focused glTF 2.0 binary loader for CourtLab's original Blender assets.
// Supports standard POSITION/NORMAL, skin weights, inverse binds, PBR base
// color and named TRS action clips. No external dependencies or remote URLs.
const ClayAsset=(()=>{
 const COMPONENTS={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},SIZES={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 const assets=new Map(),pending=new Map(),failed=new Set();let revision=0;
 const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const mix=(a,b,t)=>a+(b-a)*t;
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
 function matrix(t=[0,0,0],q=[0,0,0,1],s=[1,1,1]){
  const [x,y,z,w]=q,x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
  return new Float32Array([(1-yy-zz)*s[0],(xy+wz)*s[0],(xz-wy)*s[0],0,(xy-wz)*s[1],(1-xx-zz)*s[1],(yz+wx)*s[1],0,(xz+wy)*s[2],(yz-wx)*s[2],(1-xx-yy)*s[2],0,t[0],t[1],t[2],1]);
 }
 function multiply(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let k=0;k<4;k++)r[c*4+k]=a[k]*b[c*4]+a[4+k]*b[c*4+1]+a[8+k]*b[c*4+2]+a[12+k]*b[c*4+3];return r;}
 function slerp(a,b,t){
  let dot=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3],sign=1;if(dot<0){sign=-1;dot=-dot;}
  let l=1-t,r=t*sign;if(dot<.9995){const theta=Math.acos(clamp(dot,-1,1)),s=Math.sin(theta);l=Math.sin((1-t)*theta)/s;r=Math.sin(t*theta)/s*sign;}
  const q=[a[0]*l+b[0]*r,a[1]*l+b[1]*r,a[2]*l+b[2]*r,a[3]*l+b[3]*r],n=Math.hypot(...q)||1;return q.map(x=>x/n);
 }
 function linearToSrgb(c){return c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;}
 function parse(buffer){
  const dv=new DataView(buffer);if(dv.byteLength<20||dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2)throw Error('Không phải GLB 2.0');
  let json=null,bin=-1;
  for(let p=12;p+8<=dv.byteLength;){const n=dv.getUint32(p,true),type=dv.getUint32(p+4,true);if(p+8+n>dv.byteLength)throw Error('GLB bị thiếu dữ liệu');if(type===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,p+8,n)));if(type===0x004e4942)bin=p+8;p+=8+n;}
  if(!json||bin<0||json.buffers?.some(x=>x.uri))throw Error('GLB không hợp lệ');
  const acache=new Map();
  function accessor(i){
   if(acache.has(i))return acache.get(i);const a=json.accessors[i],v=json.bufferViews[a.bufferView],Ctor=COMPONENTS[a.componentType],size=SIZES[a.type],length=a.count*size;
   if(!Ctor||!size||a.sparse||!v||v.buffer!==0)throw Error('Accessor chưa được hỗ trợ');
   const start=bin+(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||Ctor.BYTES_PER_ELEMENT*size;
   let result;if(stride===size*Ctor.BYTES_PER_ELEMENT&&start%Ctor.BYTES_PER_ELEMENT===0)result=new Ctor(buffer,start,length);
   else{result=new Ctor(length);const fn={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];for(let k=0;k<a.count;k++)for(let j=0;j<size;j++)result[k*size+j]=dv[fn](start+k*stride+j*Ctor.BYTES_PER_ELEMENT,true);}
   if(a.normalized&&a.componentType!==5126){const m={5120:127,5121:255,5122:32767,5123:65535,5125:4294967295}[a.componentType];result=Float32Array.from(result,x=>Math.max(-1,x/m));}
   acache.set(i,result);return result;
  }
  const nodeIndex=json.nodes.findIndex(n=>n.mesh!=null&&n.skin!=null);if(nodeIndex<0)throw Error('Không tìm thấy mesh có rig');
  const node=json.nodes[nodeIndex],skin=json.skins[node.skin],mesh=json.meshes[node.mesh],joints=skin.joints,ibm=accessor(skin.inverseBindMatrices);
  const materials=json.materials.map(m=>({name:m.name||'',color:(m.pbrMetallicRoughness?.baseColorFactor||[.7,.7,.7,1]).slice(0,3).map(linearToSrgb)}));
  const primitives=mesh.primitives.map(p=>({positions:accessor(p.attributes.POSITION),normals:accessor(p.attributes.NORMAL),joints:accessor(p.attributes.JOINTS_0),weights:accessor(p.attributes.WEIGHTS_0),indices:accessor(p.indices),material:p.material}));
  const count=primitives.reduce((s,p)=>s+p.positions.length/3,0),indexCount=primitives.reduce((s,p)=>s+p.indices.length,0);
  if(count>65535||count<100||!joints.length)throw Error('Asset vượt giới hạn mesh');
  const positions=new Float32Array(count*3),normals=new Float32Array(count*3),jointData=new Uint8Array(count*4),weights=new Float32Array(count*4),materialIDs=new Uint8Array(count),indices=new Uint16Array(indexCount);
  let base=0,ii=0;for(const p of primitives){const n=p.positions.length/3;positions.set(p.positions,base*3);normals.set(p.normals,base*3);jointData.set(p.joints,base*4);weights.set(p.weights,base*4);materialIDs.fill(p.material,base,base+n);for(let j=0;j<p.indices.length;j++)indices[ii++]=base+p.indices[j];base+=n;}
  const parents=new Int16Array(json.nodes.length);parents.fill(-1);json.nodes.forEach((n,i)=>(n.children||[]).forEach(j=>parents[j]=i));
  const defaults=json.nodes.map(n=>({translation:n.translation||[0,0,0],rotation:n.rotation||[0,0,0,1],scale:n.scale||[1,1,1],matrix:n.matrix}));
  const clips=new Map();
  for(const a of json.animations||[]){let duration=0;const tracks=a.channels.map(ch=>{const sm=a.samplers[ch.sampler],times=accessor(sm.input),values=accessor(sm.output);duration=Math.max(duration,times[times.length-1]);return {node:ch.target.node,path:ch.target.path,times,values,step:sm.interpolation==='STEP',size:ch.target.path==='rotation'?4:3};}).filter(t=>['translation','rotation','scale'].includes(t.path));clips.set(a.name,{tracks,duration});}
  const inv=joints.map((_,i)=>ibm.subarray(i*16,i*16+16));
  return {nodeNames:json.nodes.map(n=>n.name),count,positions,normals,joints:jointData,weights,materialIDs,materials,indices,defaults,parents,clipNames:[...clips.keys()],clips,skinJoints:joints,inv};
 }
 function sample(track,time){
  const t=track.times,sz=track.size,n=t.length;let lo=0,hi=n-1;
  if(time<=t[0])hi=0;else if(time>=t[n-1])lo=hi=n-1;
  else while(hi-lo>1){const m=(lo+hi)>>1;if(t[m]<=time)lo=m;else hi=m;}
  const a=track.values.subarray(lo*sz,lo*sz+sz),b=track.values.subarray(hi*sz,hi*sz+sz);
  const u=lo===hi||track.step?0:clamp((time-t[lo])/(t[hi]-t[lo]));
  return track.path==='rotation'?slerp(a,b,u):Array.from(a,(v,j)=>mix(v,b[j],u));
 }
 function clipPose(asset,name,t){
  const x=asset.defaults.map(n=>({...n})),clip=asset.clips.get(name)||asset.clips.get('ready');if(!clip)return x;
  const time=clamp(t)*clip.duration;for(const tr of clip.tracks)x[tr.node][tr.path]=sample(tr,time);return x;
 }
 function blendPose(a,b,t){
  if(t<=0)return a;if(t>=1)return b;
  return a.map((x,i)=>({translation:x.translation.map((v,j)=>mix(v,b[i].translation[j],t)),rotation:slerp(x.rotation,b[i].rotation,t),scale:x.scale.map((v,j)=>mix(v,b[i].scale[j],t)),matrix:x.matrix}));
 }
 function capturedPose(asset,s){
  const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=(v,f=[0,1,0])=>Math.hypot(...v)>1e-7?mul(v,1/Math.hypot(...v)):f;
  const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const qbetween=(a,b)=>{a=norm(a);b=norm(b);const d=dot(a,b);if(d<-.9999){const ax=norm(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,0,1]));return [...ax,0];}const q=[...cross(a,b),1+d];return mul(q,1/(Math.hypot(...q)||1));};
  const qrot=(q,v)=>{const t=mul(cross(q.slice(0,3),v),2);return add(v,add(mul(t,q[3]),cross(q.slice(0,3),t)));};
  const points={pelvis:[s.pelvis,[0,1,0],s.hipYaw],spine:[s.pelvis,sub(s.neck,s.pelvis),s.twist],neck:[s.neck,sub(s.head,s.neck),s.twist*.25],head:[s.head,s.headUp,s.twist*.25]};
  for(let i=0;i<2;i++){const k=i?'R':'L',a=s.arms[i],l=s.legs[i];points['upper_arm.'+k]=[a.shoulder,sub(a.elbow,a.shoulder)];points['forearm.'+k]=[a.elbow,sub(a.hand,a.elbow)];points['hand.'+k]=[a.hand,i?s.racket:a.handDir];points['thigh.'+k]=[l.hip,sub(l.knee,l.hip)];points['shin.'+k]=[l.knee,sub(l.ankle,l.knee)];points['foot.'+k]=[l.ankle,s.feet[i]];}
  return asset.defaults.map((n,i)=>{const goal=points[asset.nodeNames[i]];if(!goal)return {...n};const [position,direction,yaw=0]=goal,turn=[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],old=qmul(turn,n.rotation),d=qbetween(qrot(old,[0,1,0]),direction);return {...n,translation:position,rotation:qmul(d,old)};});
 }
 function dynamicPose(asset,p){
  const rig=typeof ClayRig!=='undefined'?ClayRig:require('./clay-rig.js'),phase=p.phase||0;
  if(phase<1e-7||phase>.999999)return clipPose(asset,'ready',0);
  return blendPose(clipPose(asset,'ready',0),capturedPose(asset,rig.animationSkeleton(p)),smooth(Math.min(phase/.06,(1-phase)/.08)));
 }
 function choosePose(asset,p){
  if(p.capture){const c=capturedPose(asset,p.capture);if(p.capturePreview)return c;const phase=p.phase||0,w=smooth(Math.min(phase/.08,(1-phase)/.10));return blendPose(asset.clips.has(p.shot)&&p.stroke!=='backhand'?clipPose(asset,p.shot,phase):dynamicPose(asset,{...p,capture:null}),c,w);}
  const ready=clipPose(asset,'ready',0),run=p.active?clipPose(asset,'run',p.cycle??((p.travel||0)*2)%1):ready;
  const runWeight=p.active?clamp((p.stepAmount||0)*4.4):0;
  if(!p.actor)return blendPose(ready,run,runWeight);
  const shot=asset.clips.has(p.shot)&&p.stroke!=='backhand'?clipPose(asset,p.shot,p.phase||0):dynamicPose(asset,p),recover=smooth(((p.phase||0)-.56)/.30)*runWeight;
  return blendPose(shot,run,recover);
 }
 function skinMatrices(asset,p){
  const trs=choosePose(asset,p),world=new Array(trs.length);
  function nodeWorld(i){if(world[i])return world[i];const n=trs[i],m=n.matrix?Float32Array.from(n.matrix):matrix(n.translation,n.rotation,n.scale),parent=asset.parents[i];return world[i]=parent>=0?multiply(nodeWorld(parent),m):m;}
  return asset.skinJoints.map((i,j)=>multiply(nodeWorld(i),asset.inv[j]));
 }
 function materialColors(asset,color){
  const v=[1,3,5].map(k=>parseInt(color.slice(k,k+2),16)/255);
  return asset.materials.map(m=>m.name==='shirt'?v.map(x=>x*.79):m.name==='shirt_dark'||m.name==='racket'?v.map(x=>x*.55):m.name==='shirt_light'?v.map(x=>mix(x,1,.36)):m.color);
 }
 function projectAsset(asset,cam,base,color,pose){
  const {positions,normals,joints,weights,materialIDs,count,indices}=asset,matrices=skinMatrices(asset,pose),colors=materialColors(asset,color),verts=new Float32Array(count*9),bounds=[Infinity,Infinity,-Infinity,-Infinity],f=pose.facing||[0,0,1],rx=f[2],rz=-f[0];
  for(let i=0;i<count;i++){
   const q=i*3,wp=i*4,out=i*9,px=positions[q],py=positions[q+1],pz=positions[q+2],nx=normals[q],ny=normals[q+1],nz=normals[q+2];
   let x=0,y=0,z=0,ax=0,ay=0,az=0;
   for(let j=0;j<4;j++){const wt=weights[wp+j];if(wt<1e-6)continue;const m=matrices[joints[wp+j]];
    x+=wt*(m[0]*px+m[4]*py+m[8]*pz+m[12]);y+=wt*(m[1]*px+m[5]*py+m[9]*pz+m[13]);z+=wt*(m[2]*px+m[6]*py+m[10]*pz+m[14]);
    ax+=wt*(m[0]*nx+m[4]*ny+m[8]*nz);ay+=wt*(m[1]*nx+m[5]*ny+m[9]*nz);az+=wt*(m[2]*nx+m[6]*ny+m[10]*nz);
   }
   const s=cam.project([base[0]+rx*x+f[0]*z,base[1]+y,base[2]+rz*x+f[2]*z]),l=Math.hypot(ax,ay,az)||1,c=colors[materialIDs[i]];
   verts[out]=s[0];verts[out+1]=s[1];verts[out+2]=s[2];verts[out+3]=(rx*ax+f[0]*az)/l;verts[out+4]=ay/l;verts[out+5]=(rz*ax+f[2]*az)/l;verts[out+6]=c[0];verts[out+7]=c[1];verts[out+8]=c[2];
   if(s[0]<bounds[0])bounds[0]=s[0];if(s[1]<bounds[1])bounds[1]=s[1];if(s[0]>bounds[2])bounds[2]=s[0];if(s[1]>bounds[3])bounds[3]=s[1];
  }
  return {verts,indices,bounds};
 }
 const key=(style,detail)=>(style==='female'?'female':'male')+'-'+(detail?'studio':'court');
 async function load(style,detail=false){
  const k=key(style,detail);if(assets.has(k))return assets.get(k);if(pending.has(k))return pending.get(k);
  if(failed.has(k))return null;
  const task=(async()=>{try{const res=await fetch('softclay-'+k+'.glb?v=3.5');if(!res.ok)throw Error('Không thể tải model');const a=parse(await res.arrayBuffer());assets.set(k,a);revision++;return a;}catch{failed.add(k);revision++;return null;}finally{pending.delete(k);}})();
  pending.set(k,task);return task;
 }
 function get(style,detail){return assets.get(key(style,detail))|| (detail?assets.get(key(style,false)):null);}
 function state(style,detail){return assets.has(key(style,detail))?'ready':failed.has(key(style,detail))?'unavailable':pending.has(key(style,detail))?'loading':'idle';}
 function renderData(cam,base,color,index,style,pose,detail){const a=get(style,detail);if(!a)return null;return {...projectAsset(a,cam,base,color,pose),assetType:assets.has(key(style,detail))?(detail?'studio':'court'):'court'};}
 return {parse,load,get,state,renderData,projectAsset,skinMatrices,clipPose,choosePose,capturedPose,revision:()=>revision};
})();
if(typeof module!=='undefined')module.exports=ClayAsset;
