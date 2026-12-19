'use strict';
// Perspective camera and simple original 3D court geometry; no external runtime.
const Court3D=(()=>{
 const rad=v=>v*Math.PI/180, dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const world=(p,h=0)=>[(p[0]-.5)*13.4,h,(p[1]-.5)*6.1];
 function camera(w,h,yaw=-18,elevation=40){
  const a=rad(yaw),e=rad(elevation),n=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)],r=[Math.cos(a),0,-Math.sin(a)],u=[-Math.sin(a)*Math.sin(e),Math.cos(e),-Math.cos(a)*Math.sin(e)],d=21;
  const raw=v=>{const depth=d-dot(v,n);return [dot(v,r)/depth,-dot(v,u)/depth,depth];};
  const corners=[[-7.25,0,-3.6],[-7.25,0,3.6],[7.25,0,-3.6],[7.25,0,3.6],[-6.7,2.05,-3.05],[6.7,2.05,3.05],[0,4.7,0]].map(raw);
  const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const scale=Math.min(w*.88/(maxX-minX),h*.83/(maxY-minY)),cx=w/2-(minX+maxX)*scale/2,cy=h/2-(minY+maxY)*scale/2;
  function project(v){const p=raw(v);return [cx+p[0]*scale,cy+p[1]*scale,p[2]];}
  function ground(x,y){
   const dx=(x-cx)/scale,dy=(y-cy)/scale,ray=n.map((v,i)=>-v+dx*r[i]-dy*u[i]),eye=n.map(v=>v*d);
   const t=-eye[1]/ray[1];if(!Number.isFinite(t)||t<0)return null;
   return [(eye[0]+t*ray[0])/13.4+.5,(eye[2]+t*ray[2])/6.1+.5];
  }
  return {project,ground};
 }
 // Illustrative heights in metres, not a physics simulation.
 function height(shot,t){
   const settings={serve:[1.1,.85,1.2],clear:[2.5,1.05,3.2],lift:[.65,1.1,3.5],smash:[2.9,.55,.12],drop:[2.5,.65,.55],drive:[1.3,1.2,.16],net:[.65,.55,.95],block:[1.3,.65,.65]};
   const [a,b,arc]=settings[shot]||settings.drive;return a*(1-t)+b*t+4*arc*t*(1-t);
 }
 function draw(c,w,h,s,palette,labels,{yaw=-18,elevation=40,route=null,shot='drive',preview=null,ballHeight=0,labelsOnCanvas=false}={}){
  const cam=camera(w,h,yaw,elevation),P=cam.project,V=(x,z,y=0)=>P(world([x,z],y)),lw=Math.max(1,w/600);
  const polygon=(pts,fill,stroke=null,width=1)=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}};
  const line=(pts,color,width=1,dash=[])=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.setLineDash(dash);c.stroke();c.setLineDash([]);};
  const floor=(x0,z0,x1,z1,fill)=>polygon([V(x0,z0),V(x1,z0),V(x1,z1),V(x0,z1)],fill);
  const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#0e1919');bg.addColorStop(1,'#243937');c.fillStyle=bg;c.fillRect(0,0,w,h);
  polygon([P([-8.7,-.12,-4.8]),P([8.7,-.12,-4.8]),P([8.7,-.12,4.8]),P([-8.7,-.12,4.8])],'#39443e','#51625a',lw);
  polygon([V(0,0),V(1,0),V(1,1),V(0,1)],'#30694e');
  for(let i=0;i<12;i++)floor(i/12,0,(i+1)/12,1,i%2?'#2e7657':'#2d7053');
  if(s.zones){for(let side=0;side<2;side++){const a=s.p[side*2],b=s.p[side*2+1],along=Math.abs(a[0]-b[0])>Math.abs(a[1]-b[1])*.5,ox=side*.5,mid=along?(a[0]+b[0])/2:(a[1]+b[1])/2,first=(along?a[0]<b[0]:a[1]<b[1])?side*2:side*2+1;const cut=along?Math.max(ox,Math.min(ox+.5,mid)):mid;c.save();c.globalAlpha=.25;if(along){floor(ox,0,cut,1,palette[first]);floor(cut,0,ox+.5,1,palette[first===side*2?side*2+1:side*2]);}else{floor(ox,0,ox+.5,cut,palette[first]);floor(ox,cut,ox+.5,1,palette[first===side*2?side*2+1:side*2]);}c.restore();}}
  const white='#e1f0e1',courtLine=(x0,z0,x1,z1)=>line([V(x0,z0),V(x1,z1)],white,1.55*lw);
  polygon([V(0,0),V(1,0),V(1,1),V(0,1)],null,white,2*lw);
  for(const z of [.0754,.9246])courtLine(0,z,1,z);
  for(const x of [.0567,.3522,.6478,.9433])courtLine(x,0,x,1);
  courtLine(0,.5,.3522,.5);courtLine(.6478,.5,1,.5);
  function arrow(pts,col,dash){line(pts,col,2.4*lw,dash);const b=pts.at(-1),a=pts.at(-2),angle=Math.atan2(b[1]-a[1],b[0]-a[0]),size=8*lw;polygon([b,[b[0]-size*Math.cos(angle-.5),b[1]-size*Math.sin(angle-.5)],[b[0]-size*Math.cos(angle+.5),b[1]-size*Math.sin(angle+.5)]],col);}
  for(const path of [...s.paths,...(preview?[preview]:[])])arrow([V(...path.a,.025),V(...path.b,.025)],path.type==='shot'?'#ffe58a':'#f0fff7',path.type==='shot'?[6*lw,4*lw]:[]);
  function player(p,i){
   const base=V(...p),head=V(...p,1.83),shoulder=V(...p,1.37),hip=V(...p,.78),size=Math.max(3,Math.abs(base[1]-head[1])*.13);
   const left=V(p[0],p[1]-.035,.03),right=V(p[0],p[1]+.035,.03);
   c.fillStyle='rgba(0,0,0,.30)';c.beginPath();c.ellipse(base[0],base[1],size*1.65,size*.58,0,0,Math.PI*2);c.fill();
   line([left,hip,right],'#182827',size*.75);line([hip,shoulder],palette[i],size*1.75);
   const hand=V(p[0]+(i<2?.037:-.037),p[1]+.045,1.16);line([shoulder,hand],palette[i],size*.78);
   const racket=V(p[0]+(i<2?.066:-.066),p[1]+.065,1.47);line([hand,racket],'#dce9d6',Math.max(1,size*.2));c.beginPath();c.ellipse(racket[0],racket[1],size*.62,size*.94,-.35,0,2*Math.PI);c.strokeStyle='#f0f7e3';c.lineWidth=Math.max(1,size*.18);c.stroke();
   c.beginPath();c.arc(head[0],head[1],size*.75,0,Math.PI*2);c.fillStyle=palette[i];c.fill();c.strokeStyle='#e6f3e6';c.lineWidth=lw;c.stroke();
   if(labelsOnCanvas){c.beginPath();c.arc(base[0],base[1],size*1.45,0,Math.PI*2);c.fillStyle=palette[i];c.fill();c.strokeStyle=white;c.stroke();c.fillStyle='#152220';c.font='bold '+Math.max(9,size*1.1)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(labels[i],base[0],base[1]);}
  }
  const order=s.p.map((p,i)=>({p,i,d:V(...p)[2]})).sort((a,b)=>b.d-a.d),netDepth=V(.5,.5)[2];
  order.filter(v=>v.d>=netDepth).forEach(v=>player(v.p,v.i));
  const top=z=>1.524+.026*Math.abs(z-.5)*2,net=[V(.5,0,.76),V(.5,1,.76),V(.5,1,top(1)),V(.5,0,top(0))];polygon(net,'#c6dfd91b','#b6d2c8a9',lw);
  for(let i=1;i<25;i++){const z=i/25;line([V(.5,z,.76),V(.5,z,top(z))],'#c9e1d34d',lw*.65);}
  for(let i=1;i<6;i++){const y=.76+i*.125;line([V(.5,0,y),V(.5,1,y)],'#c9e1d34d',lw*.65);}
  line([V(.5,0,top(0)),V(.5,.5,top(.5)),V(.5,1,top(1))],'#f0f8e8',2.6*lw);
  for(const z of [0,1])line([V(.5,z,0),V(.5,z,1.56)],'#9fbdb5',4*lw);
  order.filter(v=>v.d<netDepth).forEach(v=>player(v.p,v.i));
  if(route){const pts=Array.from({length:33},(_,i)=>{const t=i/32,p=route.a.map((a,j)=>(1-t)**2*a+2*(1-t)*t*route.c[j]+t*t*route.b[j]);return V(...p,height(shot,t));});arrow(pts,'#ffe78e',[5*lw,4*lw]);line([V(...route.a),pts[0]],'#ffe78e77',lw,[3*lw,3*lw]);line([V(...route.b),pts.at(-1)],'#ffe78e77',lw,[3*lw,3*lw]);}
  if(s.ball){const g=V(...s.ball),b=V(...s.ball,ballHeight);if(ballHeight>0)line([g,b],'#f9efaa80',lw,[3*lw,3*lw]);if(labelsOnCanvas){c.beginPath();c.arc(b[0],b[1],Math.max(4,5*lw),0,Math.PI*2);c.fillStyle='#fff2b8';c.fill();}}
  return cam;
 }
 return {camera,world,height,draw};
})();
if(typeof module!=='undefined')module.exports=Court3D;
