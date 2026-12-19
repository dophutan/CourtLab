'use strict';
// Original rounded, shaded clay figures drawn in the court's 3D coordinates.
// No textures, network calls or third-party models; every view is computed from the camera.
const ClayPlayer=(()=>{
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
 const norm=(v,fallback=[1,0,0])=>{const n=Math.hypot(...v);return n>1e-7?mul(v,1/n):fallback;};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const defaultFacing=i=>norm([i<2?1:-1,0,.46]);
 function motion(i,from,to,t=0,shot='drive',striker='',duration=1,route=null){
  const neutral=defaultFacing(i),u=clamp(t),delta=from&&to?[(to[0]-from[0])*13.4,0,(to[1]-from[1])*6.1]:[0,0,0],distance=Math.hypot(...delta);
  const active=distance>.09&&u>0&&u<1,actor=striker!==''&&Number(striker)===i;
  let facing=active?norm(delta,neutral):neutral;
  const swing=actor?Math.sin(Math.PI*clamp(u/.48))*1:0;
  if(actor&&route&&swing>.01&&route.a&&route.b){const aim=norm([(route.b[0]-route.a[0])*13.4,0,(route.b[1]-route.a[1])*6.1],neutral);facing=norm(add(mul(facing,1-swing),mul(aim,swing)),aim);}
  const cycles=clamp(distance/.85,.7,5),envelope=Math.sin(Math.PI*u),gait=active?Math.sin(Math.PI*2*cycles*u)*Math.pow(envelope,.42):0;
  const bob=active?.065*Math.abs(Math.sin(Math.PI*2*cycles*u))*envelope:0;
  const jump=actor&&shot==='smash'?.30*Math.sin(Math.PI*clamp(u/.58)):0;
  return {facing,gait,bob,jump,swing,shot,active};
 }
 function rgb(hex){const value=hex.replace('#','');return [parseInt(value.slice(0,2),16),parseInt(value.slice(2,4),16),parseInt(value.slice(4,6),16)];}
 function tint(hex,f){const v=rgb(hex);return 'rgb('+v.map(x=>Math.round(f>0?x+(255-x)*f:x*(1+f))).join(',')+')';}
 function draw(c,cam,base,color,index,style='male',pose=motion(index)){
  const P=cam.project, f=pose.facing||defaultFacing(index), r=[f[2],0,-f[0]], up=[0,1,0], origin=base;
  const transform=(v)=>add(origin,add(mul(r,v[0]),add(mul(up,v[1]),mul(f,v[2]))));
  const offset=pose.bob+pose.jump;
  const Y=(v)=>[v[0],v[1]+offset,v[2]];
  const items=[],skin='#e6ad89',hair=style==='female'?'#624333':'#593c2c',shorts='#e0e5e7',shoes='#f3f4ee',shirt=color;
  function ell(local,radii,material,opt={}){
   const center=transform(Y(local)),axes=opt.axes||[r,up,f];
   const p=P(center),vs=axes.map((a,i)=>{const v=mul(a,radii[i]),hi=P(add(center,v)),lo=P(sub(center,v));return [(hi[0]-lo[0])/2,(hi[1]-lo[1])/2];});
   const xx=vs.reduce((s,v)=>s+v[0]*v[0],0),yy=vs.reduce((s,v)=>s+v[1]*v[1],0),xy=vs.reduce((s,v)=>s+v[0]*v[1],0);
   const angle=.5*Math.atan2(2*xy,xx-yy),disc=Math.hypot(xx-yy,2*xy),rx=Math.sqrt(Math.max(.06,(xx+yy+disc)/2)),ry=Math.sqrt(Math.max(.06,(xx+yy-disc)/2));
   items.push({depth:p[2]+(opt.bias||0),draw:()=>{c.save();c.beginPath();c.ellipse(p[0],p[1],rx,ry,angle,0,Math.PI*2);
     if(opt.flat||Math.max(rx,ry)<1.4)c.fillStyle=material;
     else{const g=c.createRadialGradient(p[0]-rx*.31,p[1]-ry*.38,0,p[0]+rx*.2,p[1]+ry*.2,Math.max(rx,ry)*1.27);g.addColorStop(0,tint(material,.35));g.addColorStop(.46,material);g.addColorStop(1,tint(material,-.33));c.fillStyle=g;}
     c.fill();c.restore();}});
  }
  function limb(a,b,radius,material,opt={}){
   const mid=a.map((v,i)=>(v+b[i])/2),direction=norm(sub(transform(b),transform(a))),side=norm(cross(direction,f),r),last=norm(cross(side,direction),f);
   const span=Math.hypot(...sub(a,b));ell(mid,[radius,span/2+radius*.63,radius],material,{...opt,axes:[side,direction,last]});
  }
  function curve(points,material,width,depthBias=0,fill=null){
   const projected=points.map(v=>P(transform(Y(v)))),depth=projected.reduce((s,p)=>s+p[2],0)/projected.length+depthBias;
   const px=Math.max(.45,Math.abs(P(transform([0,1,0]))[1]-P(transform([0,0,0]))[1])*width);
   items.push({depth,draw:()=>{c.save();c.beginPath();projected.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));if(fill){c.closePath();c.fillStyle=fill;c.fill();}c.lineCap='round';c.lineJoin='round';c.strokeStyle=material;c.lineWidth=px;c.stroke();c.restore();}});
  }
  // Soft ground contact shadow, independent of jumping height.
  const ground=P(origin),sx=Math.max(2,Math.hypot(...sub(P(add(origin,mul(r,.43))).slice(0,2),ground.slice(0,2)))),sy=Math.max(1,sx*.32);
  c.save();c.fillStyle='rgba(7,20,15,.29)';c.beginPath();c.ellipse(ground[0],ground[1],sx*(1+pose.jump*.4),sy*(1+pose.jump*.35),0,0,Math.PI*2);c.fill();c.restore();
  const stride=pose.gait*.24, swing=pose.swing||0, lean=pose.active?.055:0;
  for(const k of [-1,1]){
   const step=stride*k, lift=Math.max(0,step)*.45, knee=[k*.165,.39+lift*.6,.06+step*.35],foot=[k*.19,.13+lift,.10+step];
   const hip=[k*.145,.79,.008];limb(hip,knee,.112,shorts);limb(knee,[foot[0],foot[1]+.055,foot[2]-.035],.085,skin);
   ell([foot[0],foot[1]+.025,foot[2]-.015],[.096,.11,.10],shoes);
   ell([foot[0],foot[1]-.045,foot[2]+.025],[.118,.052,.185],'#c6d1cc');
   ell([foot[0],foot[1],foot[2]+.04],[.116,.096,.187],shoes);
   ell([foot[0],foot[1]+.045,foot[2]+.06],[.086,.055,.085],tintToHex(shirt,-.12));
  }
  // rounded athletic shorts and knit jersey
  ell([0,.77,.005],[.24,.19,.19],shorts);
  ell([0,1.06,lean],[.285,.337,.202],shirt);
  ell([0,1.33,lean+.005],[.223,.135,.177],shirt);
  ell([0,1.405,lean+.03],[.105,.13,.11],skin);
  const front=P(transform([0,1.11,.32]))[2]<P(transform([0,1.11,0]))[2];
  if(front){curve([[-.115,1.351,.154],[0,1.284,.196],[.115,1.351,.154]],'#f0f4ee',.038,-.025);curve([[-.23,1.225,.12],[-.14,1.15,.191]],'#e8f0ed',.03,-.018);}
  // two sleeves, articulated elbows and hands. Right arm swings racket.
  const arms=[{k:-1,el:[-.35,1.04,.08+pose.gait*.13],hand:[-.31,.94,.29+pose.gait*.15]},
    {k:1,el:[.34,1.11+swing*.31,.11-swing*.14],hand:[.32+swing*.04,1.12+swing*.53,.39+swing*.20]}];
  for(const a of arms){
   const shoulder=[a.k*.226,1.268,lean];limb(shoulder,a.el,.105,shirt);
   limb([a.k*.275,1.19+swing*(a.k===1?.15:0),.055],a.el,.077,skin);
   limb(a.el,a.hand,.065,skin);
   ell(a.hand,[.087,.085,.081],skin);
   ell([a.hand[0],a.hand[1]-.035,a.hand[2]-.02],[.075,.04,.075],'#f0eee7');
  }
  // Oval badminton racket and a sparse string grid, actually positioned in 3D.
  const hand=arms[1].hand,handle=[hand[0]+.04,hand[1]+.15,hand[2]+.04],center=[hand[0]+.105,hand[1]+.48,hand[2]+.06];
  limb(hand,handle,.034,'#3b4945');limb(handle,[center[0],center[1]-.19,center[2]],.017,'#cacfc5');
  const ring=Array.from({length:25},(_,i)=>{const a=i*Math.PI*2/24;return [center[0]+.135*Math.cos(a),center[1]+.205*Math.sin(a),center[2]];});
  curve(ring,'#e7f2e8',.030,-.007);
  for(const k of [-.6,0,.6]){
   const q=Math.sqrt(1-k*k);
   curve([[center[0]+.135*k,center[1]-.205*q,center[2]],[center[0]+.135*k,center[1]+.205*q,center[2]]],'#e1eedc',.009,-.01);
   curve([[center[0]-.135*q,center[1]+.205*k,center[2]],[center[0]+.135*q,center[1]+.205*k,center[2]]],'#e1eedc',.009,-.01);
  }
  // Enlarged softly sculpted head, ears, hair and friendly face.
  const head=[0,1.78,.015+lean*.35];ell(head,[.326,.329,.297],skin);
  for(const k of [-1,1])ell([k*.313,1.77,.01],[.076,.103,.074],skin);
  // The main cap is placed behind and above the head; loose locks hug the forehead.
  ell([0,1.965,-.082],[.333,.22,.293],hair);
  ell([0,1.82,-.178],[.294,.294,.152],hair);
  if(style==='female'){
   ell([0,1.97,-.287],[.148,.148,.129],hair);ell([0,1.72,-.36],[.15,.285,.139],hair);
   ell([0,1.91,-.298],[.12,.055,.117],shirt);
   ell([-.22,1.99,.121],[.14,.138,.177],hair);ell([.19,1.98,.12],[.16,.143,.177],hair);
  }else{
   ell([-.16,2.025,.105],[.183,.137,.182],hair);ell([.065,2.045,.105],[.19,.16,.18],hair);ell([.20,1.987,.096],[.133,.132,.173],hair);
  }
  const look=P(transform([0,1.78,.35]))[2]-P(transform(head))[2];
  if(look<-.018){for(const k of [-1,1]){
   const eye=[k*.116,1.805,.278+lean*.35];
   ell(eye,[.061,.077,.028],'#fff5e8',{bias:-.017});
   ell([eye[0]+.007,eye[1]-.004,eye[2]+.023],[.038,.054,.016],'#52362c',{bias:-.027});
   ell([eye[0]-.007,eye[1]+.018,eye[2]+.035],[.015,.017,.008],'#ffffff',{flat:true,bias:-.035});
   curve([[eye[0]-.047,1.895,eye[2]-.007],[eye[0],1.912,eye[2]],[eye[0]+.048,1.896,eye[2]-.007]],hair,.022,-.025);
   ell([k*.177,1.71,.244+lean*.35],[.048,.027,.014],'#e49b80',{bias:-.017});
  }ell([0,1.747,.301+lean*.35],[.046,.048,.041],skin,{bias:-.022});
   curve([[-.063,1.68,.271],[0,1.657,.292],[.063,1.68,.271]],'#8d5247',.023,-.025);}
  items.sort((a,b)=>b.depth-a.depth).forEach(v=>v.draw());
 }
 function tintToHex(hex,f){return '#'+rgb(hex).map(x=>Math.round(clamp(f>0?x+(255-x)*f:x*(1+f),0,255)).toString(16).padStart(2,'0')).join('');}
 return {motion,draw,defaultFacing};
})();
if(typeof module!=='undefined')module.exports=ClayPlayer;
